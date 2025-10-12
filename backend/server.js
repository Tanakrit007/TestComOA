const express = require("express");
const compression = require("compression");
const helmet = require("helmet");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(express.json({ limit: "100kb" }));

// ✅ ---- CORS allowlist ----
// เพิ่ม origin ของ Vercel ที่จะอนุญาต
const allowList = [
  "https://test-com-oa.vercel.app", // ← โปรดแก้ให้ตรงกับโดเมนของ frontend
  "http://localhost:5173",          // สำหรับ dev mode (Vite)
];

const corsOptions = {
  origin(origin, cb) {
    // อนุญาตการเรียกจาก Postman หรือ health check ที่ไม่มี origin
    if (!origin) return cb(null, true);
    if (allowList.includes(origin)) {
      return cb(null, true);
    }
    console.warn("❌ CORS blocked request from:", origin);
    return cb(new Error("Not allowed by CORS"));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions)); // ✅ รองรับ preflight

// ---- Routes ----
app.get("/", (_req, res) => {
  res.type("html").send(`
    <h1>✅ TestComOA API</h1>
    <ul>
      <li><a href="/api/hello">/api/hello</a></li>
      <li><a href="/api/comments">/api/comments</a></li>
    </ul>
  `);
});

app.get("/healthz", (_req, res) => res.json({ ok: true }));

// ---- API ----
app.get("/api/hello", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ message: "Hello from backend!" });
});

let comments = [{ id: 1, text: "First comment!", createdAt: new Date().toISOString() }];

app.get("/api/comments", (_req, res) => res.json({ comments }));

app.post("/api/comments", (req, res) => {
  const text = String(req.body?.text || "").trim();
  if (!text) return res.status(400).json({ error: "text is required" });

  const newComment = {
    id: Date.now(),
    text,
    createdAt: new Date().toISOString(),
  };

  comments.push(newComment);
  if (comments.length > 5) comments = comments.slice(-5);
  res.status(201).json(newComment);
});

// ---- Start server ----
app.listen(PORT, () => {
  console.log(`🚀 API running on port ${PORT} (${process.env.NODE_ENV || "dev"})`);
  console.log("🌐 CORS allowlist:", allowList.join(", "));
});
