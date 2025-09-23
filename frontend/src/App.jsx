// frontend/src/App.jsx
import { useEffect, useState } from "react";

// ถ้าเซ็ต VITE_API_BASE (prod) จะเรียกโดเมนเต็ม
// ถ้าไม่เซ็ต (dev) จะ fallback เป็น path สั้นๆ เพื่อให้วิ่งผ่าน Vite proxy
const API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/+$/, "");
const api = (path, options = {}) =>
  fetch(`${API_BASE}${path}`, { cache: "no-store", ...options });

export default function App() {
  const [msg, setMsg] = useState("Loading...");
  const [comments, setComments] = useState([]);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");

  // โหลดข้อความหลัก
  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        const r = await api("/api/hello", { signal: ac.signal });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d = await r.json();
        setMsg(d?.message ?? "No message");
      } catch (e) {
        if (e.name !== "AbortError") {
          setMsg("Error loading message");
          console.error(e);
        }
      }
    })();
    return () => ac.abort();
  }, []);

  // โหลดคอมเมนต์
  const loadComments = async (signal) => {
    const r = await api("/api/comments", { signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    setComments(d?.comments ?? []);
  };

  useEffect(() => {
    let alive = true;
    const ac = new AbortController();

    (async () => {
      try {
        await loadComments(ac.signal);
      } catch (e) {
        if (e.name !== "AbortError") console.error(e);
      }
    })();

    // โพลทุก 3 วิ
    const id = setInterval(async () => {
      if (!alive) return;
      const pollAC = new AbortController();
      try {
        await loadComments(pollAC.signal);
      } catch (e) {
        if (e.name !== "AbortError") console.error(e);
      }
    }, 3000);

    return () => {
      alive = false;
      ac.abort();
      clearInterval(id);
    };
  }, []);

  // ส่งคอมเมนต์ใหม่
  const submitComment = async (e) => {
    e.preventDefault();
    setError("");
    const body = text.trim();
    if (!body) return setError("Please type a comment");
    setPosting(true);
    try {
      const r = await api("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const created = await r.json();
      setComments((prev) => [...prev, created]); // แทรกท้ายทันที
      setText("");
    } catch (e) {
      console.error(e);
      setError("Failed to post comment");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: 640,
        margin: "40px auto",
        fontFamily: "system-ui, Arial",
      }}
    >
      <h1 style={{ marginBottom: 8 }}>{msg}</h1>

      <section style={{ marginTop: 16 }}>
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Comments</h2>

        <form
          onSubmit={submitComment}
          style={{ display: "flex", gap: 8, marginBottom: 16 }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a comment…"
            style={{
              flex: 1,
              padding: 8,
              border: "1px solid #ccc",
              borderRadius: 8,
            }}
          />
          <button
            disabled={posting}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              border: "1px solid #333",
              background: posting ? "#eee" : "#fff",
              cursor: posting ? "not-allowed" : "pointer",
            }}
          >
            {posting ? "Posting…" : "Post"}
          </button>
        </form>

        {error && <div style={{ color: "red", marginBottom: 12 }}>{error}</div>}

        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "grid",
            gap: 8,
          }}
        >
          {comments.map((c) => (
            <li
              key={c.id}
              style={{
                padding: 10,
                border: "1px solid #eee",
                borderRadius: 10,
              }}
            >
              <div style={{ fontSize: 14 }}>{c.text}</div>
              <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
                {new Date(c.createdAt).toLocaleString()}
              </div>
            </li>
          ))}
          {comments.length === 0 && <div>No comments yet.</div>}
        </ul>
      </section>
    </div>
  );
}
