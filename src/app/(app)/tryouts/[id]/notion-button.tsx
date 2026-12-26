"use client";
import { useState } from "react";

export function NotionButton({ tryoutId }: { tryoutId: string }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    setMsg("Mengirim...");
    try {
      const res = await fetch("/api/notion/export", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tryoutId }) });
      const body = await res.json();
      setMsg(res.ok ? (body.filled.length ? `Sudah masuk Notion: ${body.filled.join(", ")}.` : "Masuk Notion, tapi belum ada skor subtes yang terisi. Isi skor di tryout ini, lalu kirim lagi.") : body.error);
    } catch {
      setMsg("Gagal terhubung. Cek Notion sebelum mengirim ulang.");
    }
    setBusy(false);
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button className="bg-soft px-4 py-3 font-bold" disabled={busy} onClick={send}>Kirim ke Notion</button>
      <span role="status">{msg}</span>
    </div>
  );
}
