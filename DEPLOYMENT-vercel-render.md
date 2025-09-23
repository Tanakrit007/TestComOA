
# DEPLOYMENT — Vercel (Frontend) + Render (Backend) แบบละเอียดตาม 7 ขั้นตอน

เหมาะกับโปรเจกต์ Vite React (frontend) + Express (backend) ในที่เก็บโค้ดเดียว (monorepo)
โฟลเดอร์ตัวอย่าง:
```
node-react-test/
├─ backend/            # Express API
│  ├─ server.js
│  ├─ package.json
│  └─ .env             # ใช้เฉพาะบนเครื่อง/เซิร์ฟเวอร์ (ห้ามคอมมิตจริง)
└─ frontend/           # Vite React
   ├─ src/
   ├─ package.json
   └─ dist/            # ผลลัพธ์ build (ใช้เฉพาะถ้าจะเสิร์ฟด้วย Express)
```

> แนวทางนี้: **Backend** ไป Render.com, **Frontend** ไป Vercel (แยกกันคนละโดเมน)
> ข้อดี: scale และ CDN static ง่าย, ไม่ต้องแก้ proxy dev/production บ่อย

---

## 1) ปรับไฟล์ `.env` สำหรับ production

### Backend (Render)
ไม่ควรพึ่งไฟล์ `.env` ใน repo ให้ใช้ Environment Variables ของ Render แทน โดยตั้งอย่างน้อย:
- `NODE_ENV = production`
- (ไม่ต้องตั้ง `PORT`) — Render จะจัดการให้ผ่าน `process.env.PORT` อัตโนมัติ
- (ทางเลือก) `FRONTEND_ORIGIN = https://<your-vercel-app>.vercel.app` เพื่อใช้เปิด CORS แบบระบุโดเมน

> ตรวจ `server.js` ต้องใช้พอร์ตแบบ: `const PORT = process.env.PORT || 3000`

### Frontend (Vercel)
สร้าง **Environment Variable** ใน Vercel:
- `VITE_API_BASE = https://<your-render-service>.onrender.com`  
  (หรือโดเมนที่ชี้ไป Render) — ใช้เรียก API แบบเต็มโดเมน

> หมายเหตุ: Vite จะ inject เฉพาะตัวแปรที่ขึ้นต้นด้วย `VITE_`

### ตัวอย่าง `.env` (เฉพาะใช้ในเครื่อง dev)
- `backend/.env` (dev):
  ```
  NODE_ENV=development
  PORT=3000
  ```
- `frontend/.env.development` (dev):
  ```
  VITE_API_BASE=http://localhost:3000
  ```

---

## 2) Build frontend สำหรับ production

บนเครื่อง/CI ไม่จำเป็นต้อง build ก่อนถ้าใช้ Vercel (มัน build ให้)  
แต่ถ้าอยากทดสอบ build เอง:
```bash
cd frontend
npm ci
npm run build   # ได้ไฟล์ใน frontend/dist
```

> Vercel Framework Preset = Vite  
> Install Command = `npm ci` / Build Command = `npm run build` / Output Dir = `dist`

---

## 3) ปรับ backend ให้ serve frontend (อธิบายทางเลือก)

**ในโหมด Vercel + Render (แยกโดเมน)**: ไม่จำเป็นต้องให้ Express เสิร์ฟไฟล์ frontend  
Backend ทำหน้าที่ **API อย่างเดียว**—กำหนด CORS ให้รับเฉพาะโดเมน Vercel

**ถ้าต้องการ** รวมเป็นโดเมนเดียวภายหลัง (Express เสิร์ฟไฟล์ build):  
- ให้ build ที่ `frontend/dist` แล้วใน Express ใส่ `express.static(dist)` และ fallback `index.html` (ดูตัวอย่างจากคู่มือก่อนหน้า)  
- แต่สำหรับแผน Vercel + Render ในเอกสารนี้ **ไม่ต้องทำข้อเสิร์ฟไฟล์**

**ตัวอย่าง `backend/server.js` (API only + CORS/Helmet/Compression):**
```js
// backend/server.js
const express = require('express');
const compression = require('compression');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(express.json({ limit: '100kb' }));

// อนุญาตเฉพาะโดเมนหน้าเว็บบน Vercel (ตั้ง ENV FRONTEND_ORIGIN บน Render)
if (process.env.FRONTEND_ORIGIN) {
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN }));
} else {
  // dev ในเครื่อง: ยอมรับจาก localhost:5173
  app.use(cors({ origin: 'http://localhost:5173' }));
}

// API routes
app.get('/api/hello', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ message: 'Hello from backend!' });
});

let comments = [
  { id: 1, text: 'First comment!', createdAt: new Date().toISOString() },
];

app.get('/api/comments', (_req, res) => {
  res.json({ comments });
});

app.post('/api/comments', (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'text is required' });
  const newComment = { id: Date.now(), text, createdAt: new Date().toISOString() };
  comments.push(newComment);
  if (comments.length > 5) comments = comments.slice(-5);
  res.status(201).json(newComment);
});

// no static/fallback here (API only)
app.listen(PORT, () => {
  console.log(`API on :${PORT} (${process.env.NODE_ENV || 'dev'})`);
});
```

---

## 4) รันเซิร์ฟเวอร์แบบ production (พื้นฐาน)

- **ทดสอบบนเครื่อง**:
  ```bash
  cd backend
  npm ci
  NODE_ENV=production node server.js
  # หรือ Windows PowerShell:
  # $env:NODE_ENV="production"; node .\server.js
  ```
- **ตรวจด้วย curl**:
  ```bash
  curl http://localhost:3000/api/hello
  curl http://localhost:3000/api/comments
  curl -X POST http://localhost:3000/api/comments -H "Content-Type: application/json" -d "{"text":"test"}"
  ```

บน Render จะจัดการ `PORT` ให้โดยอัตโนมัติ

---

## 5) Deploy แบบง่าย (เลือก 1 วิธี)

### ตัวเลือก A: Deploy Backend บน Render.com (แนะนำ)

**A1. เตรียม repo**
- โครงสร้าง monorepo: ให้มี `backend/package.json` ที่มี `start` script เช่น:
  ```json
  { "scripts": { "start": "node server.js" } }
  ```
- ตรวจว่า `server.js` ใช้ `process.env.PORT`

**A2. สร้าง Web Service บน Render**
- Connect GitHub → New → **Web Service**
- เลือก repo ที่มีโปรเจกต์นี้
- ตั้ง Root Directory = `backend`
- Runtime = Node
- Build Command = `npm ci`
- Start Command = `npm start`
- Region/Instance ตามแผนที่ต้องการ (Free/paid)
- Environment Variables:
  - `NODE_ENV = production`
  - `FRONTEND_ORIGIN = https://<your-vercel-app>.vercel.app`

> หลังสร้าง Render จะให้ URL เช่น `https://<service>.onrender.com`  
> บันทึก URL นี้ไปตั้งใน Vercel เป็น `VITE_API_BASE`

**A3. Auto-deploy**
- เปิด Auto Deploy from Git (Push แล้ว deploy เอง)
- หากใช้ Free plan อาจมี cold start (รออุ่นเครื่อง)

### ตัวเลือก B: Deploy Frontend บน Vercel (เฉพาะ frontend)

**B1. เตรียม repo/frontend**
- `frontend/package.json` ต้องมี scripts:
  ```json
  { "scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview" } }
  ```
- ใช้ `VITE_API_BASE` ในโค้ดเรียก API:
  ```js
  const API = import.meta.env.VITE_API_BASE;
  fetch(`${API}/api/hello`);
  fetch(`${API}/api/comments`);
  ```

**B2. สร้างโปรเจกต์บน Vercel**
- Import โปรเจกต์จาก GitHub → เลือก Root Directory = `frontend`
- Framework Preset = Vite
- Build: `npm run build`, Output Dir = `dist`
- Environment Variables:
  - `VITE_API_BASE = https://<your-render-service>.onrender.com`

**B3. Deploy & ตรวจ**
- เมื่อ Deploy เสร็จจะได้โดเมนเช่น `https://<your-vercel-app>.vercel.app`
- เปิดหน้าเว็บ → หน้าหลักควรโหลด “Hello from backend!”
- ลองเพิ่มคอมเมนต์ → ดูว่าไปขึ้นในรายการ (จำกัด 5 รายการล่าสุด)

---

## 6) สร้างไฟล์ `DEPLOYMENT.md` รายงานผล (เช็คพอยต์ที่ควรบันทึก)

แนะนำให้บันทึกข้อมูลต่อไปนี้ในไฟล์ `DEPLOYMENT.md`:
- **Platforms**: Vercel (frontend) + Render (backend)
- **URLs**: 
  - Frontend: `https://<your-vercel-app>.vercel.app`
  - Backend: `https://<your-render-service>.onrender.com`
- **Build & Start**
  - Frontend: `npm ci && npm run build` (Vercel handle)
  - Backend: build=`npm ci`, start=`npm start` (Render handle)
- **ENV ใช้จริง**
  - Render: `NODE_ENV=production`, `FRONTEND_ORIGIN=<Vercel URL>`
  - Vercel: `VITE_API_BASE=<Render URL>`
- **Smoke tests**
  ```bash
  curl -i https://<render>.onrender.com/api/hello
  curl -i https://<render>.onrender.com/api/comments
  curl -i -X POST https://<render>.onrender.com/api/comments     -H "Content-Type: application/json"     -d '{"text":"deployed!"}'
  ```
- **ผลลัพธ์/ภาพหน้าจอ** (หน้าเว็บ, คอนโซล, log Render/Vercel)
- **Known limitations**: comments in-memory, no auth
- **Next steps**: database, auth, HTTPS custom domain, rate limit, monitoring

---

## 7) ตรวจสอบความปลอดภัยเบื้องต้น

- [ ] `NODE_ENV=production` บน Render
- [ ] ปิด `x-powered-by`, เปิด `helmet()` และค่อย ๆ บังคับใช้ **CSP** ให้เหมาะกับ CDN/ฟอนต์
- [ ] เปิด `compression()`
- [ ] จำกัด body size: `express.json({ limit: '100kb' })`
- [ ] **CORS แคบ**: ระบุ `FRONTEND_ORIGIN` เป็นโดเมน Vercel ของคุณเท่านั้น
- [ ] ไม่คอมมิต `.env`/secrets ลง repo
- [ ] อัปเดต dependencies สม่ำเสมอ: `npm audit --production`
- [ ] เปิด HTTPS (ทั้ง Vercel และ Render มี TLS ให้; ใช้ custom domain ได้)
- [ ] เพิ่ม rate limit (`express-rate-limit`) สำหรับเส้นทาง `/api/`
- [ ] เพิ่ม health check & monitoring (Render Dashboard, UptimeRobot)
- [ ] พิจารณา log strategy (อย่าเผย stack trace ต่อผู้ใช้)

---

## Checklist สรุป (ทำตามลำดับ)

1. ตรวจ `server.js` ใช้ `process.env.PORT` และใส่ `helmet`, `compression`, `cors`
2. Push โค้ดขึ้น GitHub
3. Render → New Web Service
   - Root: `backend`
   - Build: `npm ci`
   - Start: `npm start`
   - ENV: `NODE_ENV=production`, `FRONTEND_ORIGIN=https://<vercel>.vercel.app`
4. ได้ URL จาก Render → นำไปใส่ใน Vercel เป็น `VITE_API_BASE`
5. Vercel → Import Project (Root: `frontend`) → ENV: `VITE_API_BASE=...` → Deploy
6. เปิดหน้าเว็บ Vercel → ทดสอบฟีเจอร์ hello + comments
7. เขียน `DEPLOYMENT.md` สรุปผล + แนบรูป/ลิงก์ log
8. ทำ Security Checklist ให้ครบก่อนเปิดจริง
