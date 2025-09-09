import { useEffect, useState } from "react";

function App() {
  const [msg, setMsg] = useState("Loading...");

  useEffect(() => {
    let alive = true;
    const pull = async () => {
      try {
        const r = await fetch("/api/hello", { cache: "no-store" });
        const d = await r.json();
        if (alive) setMsg(d.message);
      } catch (e) {
        if (alive) setMsg("Error: " + e.message);
      }
    };
    pull(); // ดึงครั้งแรก
    const id = setInterval(pull, 2000); // ดึงซ้ำทุก 2 วิ
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return <h1>{msg}</h1>;
}

export default App;
