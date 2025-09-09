const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: "http://localhost:5173" })); // ถ้าเรียกด้วย URL เต็มจาก frontend

app.get("/api/hello", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ message: "Hello from backend!" });
});

app.listen(PORT, () => {
  console.log(`API ready at http://localhost:${PORT}/api/hello`);
});
