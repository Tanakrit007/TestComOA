const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: "http://localhost:5173" })); // ถ้าเรียกด้วย URL เต็มจาก frontend

app.use(express.json());

// กันแคชตอน dev
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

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
  // ป้องกันโตเกิน: เก็บล่าสุด 100 อัน
  if (comments.length > 5) comments = comments.slice(-5);

  res.status(201).json(newComment);
});

app.listen(PORT, () => {
  console.log(`API ready at http://localhost:${PORT}/api/hello`);
});
