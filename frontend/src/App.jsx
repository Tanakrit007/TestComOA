// frontend/src/App.jsx
import { useEffect, useState } from "react";

/** ===== API base detection =====
 * - Prod (Vercel): แนะนำตั้ง VITE_API_BASE ใน Project Settings
 * - ถ้าไม่ได้ตั้ง และอยู่โหมด prod => ใช้ PROD_FALLBACK_API แทน (แก้ค่าให้ตรงกับ Render ของคุณ)
 * - Dev (vite): ไม่ตั้งอะไร -> ใช้ /api/* ผ่าน proxy ได้
 */
const PROD_FALLBACK_API = "https://testcomoa.onrender.com"; // <-- แก้เป็น URL Render ของคุณหากไม่ตรง
const RAW_API_BASE =
  (import.meta.env.VITE_API_BASE && import.meta.env.VITE_API_BASE.trim()) ||
  (import.meta.env.PROD ? PROD_FALLBACK_API : "");
const API_BASE = (RAW_API_BASE || "").replace(/\/+$/, "");

// helper: เรียก API + ตรวจว่าได้ JSON จริง (แก้ no-empty โดยไม่มี catch ว่าง)
async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    cache: "no-store",
    ...options,
  });
  const ct = res.headers.get("content-type") || "";

  // อ่านตัวอย่างข้อความเวลาเกิดข้อผิดพลาด (ป้องกัน no-empty)
  async function safeSnippet() {
    try {
      const txt = await res.text();
      return txt.slice(0, 160);
    } catch {
      return "";
    }
  }

  if (!res.ok) {
    const snippet = await safeSnippet();
    throw new Error(`HTTP ${res.status} from ${path}: ${snippet}`);
  }

  if (!ct.includes("application/json")) {
    const snippet = await safeSnippet();
    throw new Error(
      `Non-JSON response from ${path}. Check VITE_API_BASE/rewrites. Snippet: ${snippet}`
    );
  }

  return res.json();
}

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
        const d = await api("/api/hello", { signal: ac.signal });
        setMsg(d?.message ?? "No message");
      } catch (e) {
        if (e.name !== "AbortError") {
          setMsg(String(e.message || "Error loading message"));
          console.error(e);
        }
      }
    })();
    return () => ac.abort();
  }, []);

  // โหลดคอมเมนต์
  const loadComments = async (signal) => {
    const d = await api("/api/comments", { signal });
    setComments(d?.comments ?? []);
  };

  // โพลคอมเมนต์ทุก 3 วิ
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
      const created = await api("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      setComments((prev) => [...prev, created]);
      setText("");
    } catch (e) {
      console.error(e);
      setError(String(e.message || "Failed to post comment"));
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

      {/* แถบดีบักเล็ก ๆ ช่วยเช็คว่าใช้ API ไหน (ลบได้) */}
      <div style={{ fontSize: 12, color: "#666", marginBottom: 16 }}>
        API: {API_BASE ? API_BASE : "(dev via /api proxy)"}
      </div>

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
