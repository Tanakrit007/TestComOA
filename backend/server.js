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

// ---- CORS allowlist ----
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
    if (!origin) return cb(null, true); // curl/Postman/health checks
    if (allowList.includes(origin)) return cb(null, true);
    return cb(new Error("Not allowed by CORS: " + origin));
  },
  // credentials: true, // ถ้าจะส่งคุกกี้/Authorization
};

app.use(cors(corsOptions));
// ✅ Express 5: ห้ามใช้ "*" ให้ใช้ RegExp แทน
app.options(/.*/, cors(corsOptions)); // หรือใช้ /^\/api\/.*$/

// Landing & health (optional)
app.get("/", (_req, res) => {
  res.type("html").send(`
    <h1>TestComOA API</h1>
    <ul>
      <li><a href="/api/hello">/api/hello</a></li>
      <li><a href="/api/comments">/api/comments</a></li>
    </ul>
  `);
});
app.get("/healthz", (_req, res) => res.json({ ok: true }));

// API routes
app.get("/api/hello", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ message: "Hello from backend!" });
});

let comments = [
  { id: 1, text: "First comment!", createdAt: new Date().toISOString() },
];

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

app.listen(PORT, () => {
  console.log(`API on :${PORT} (${process.env.NODE_ENV || "dev"})`);
  console.log("CORS allow:", allowList.join(", ") || "(none)");
});
