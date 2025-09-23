// backend/server.js
const express = require("express");
const compression = require("compression");
const helmet = require("helmet");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// --- Security & basics ---
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(express.json({ limit: "100kb" }));

// --- CORS allowlist (ต้องมาก่อน routes ทั้งหมด) ---
const allowList = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// อนุญาต dev vite เสมอ
if (!allowList.includes("http://localhost:5173")) {
  allowList.push("http://localhost:5173");
}

const corsOptions = {
  origin(origin, cb) {
    // อนุญาตกรณีไม่มี Origin header (curl/Postman/health check)
    if (!origin) return cb(null, true);
    if (allowList.includes(origin)) return cb(null, true);
    return cb(new Error("Not allowed by CORS: " + origin));
  },
  // ถ้าต้องส่งคุกกี้/Authorization ข้ามโดเมน ให้เปิดบรรทัดนี้:
  // credentials: true,
};

app.use(cors(corsOptions));
// ให้ preflight OPTIONS ผ่าน
app.options("*", cors(corsOptions));

// --- Landing & health ---
app.get("/", (_req, res) => {
  res.type("html").send(`
    <html>
      <head><meta charset="utf-8"><title>TestComOA API</title></head>
      <body style="font-family: system-ui, sans-serif; line-height:1.6; padding:20px">
        <h1>TestComOA API</h1>
        <p>Service is running.</p>
        <ul>
          <li><a href="/api/hello">/api/hello</a></li>
          <li><a href="/api/comments">/api/comments</a></li>
        </ul>
        <p>POST /api/comments with JSON: <code>{"text":"your comment"}</code></p>
      </body>
    </html>
  `);
});

app.get("/healthz", (_req, res) => res.json({ ok: true }));

// --- API routes ---
app.get("/api/hello", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ message: "Hello from backend!" });
});

let comments = [
  { id: 1, text: "First comment!", createdAt: new Date().toISOString() },
];

app.get("/api/comments", (_req, res) => {
  res.json({ comments });
});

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

// --- Start server ---
app.listen(PORT, () => {
  console.log(`API on :${PORT} (${process.env.NODE_ENV || "dev"})`);
  console.log("CORS allow:", allowList.join(", ") || "(none)");
});
