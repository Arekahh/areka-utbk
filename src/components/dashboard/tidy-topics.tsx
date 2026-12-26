"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function TidyTopics() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setMsg("Merapikan...");
    try {
      const res = await fetch("/api/ai/topic-names", { method: "POST" });
      setMsg((await res.json()).message);
      if (res.ok) router.refresh();
    } catch {
      setMsg("Gagal menghubungi server. Coba lagi.");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button className="bg-card px-3 py-2 text-sm font-bold disabled:opacity-50" disabled={busy} onClick={run}>✨ Rapikan nama materi (AI)</button>
      <span role="status" className="text-sm text-muted">{msg}</span>
    </div>
  );
}
