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

// อนุญาตเฉพาะโดเมนหน้าเว็บบน Vercel (ตั้ง ENV FRONTEND_ORIGIN บน Render)
if (process.env.FRONTEND_ORIGIN) {
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN }));
} else {
  // dev ในเครื่อง: ยอมรับจาก localhost:5173
  app.use(cors({ origin: "http://localhost:5173" }));
}

// API routes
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

// no static/fallback here (API only)
app.listen(PORT, () => {
  console.log(`API on :${PORT} (${process.env.NODE_ENV || "dev"})`);
});
