"use client";
import { useToshi } from "@/components/mascot/mascot";
import { getFocus, moodOf, type Mood } from "@/lib/focus";
import { useEffect, useRef, useState } from "react";
import { Mascot } from "@/components/mascot/mascot";
import type { ChatProvider, Turn } from "@/lib/ai/chat";

const LABEL: Record<ChatProvider, string> = { cloudflare: "Cloudflare", gemini: "Gemini" };
const STARTERS = ["progres aku gimana?", "hari ini belajar apa?", "modul mana yg belum tamat?"];

export function Chat({ userId, providers, compact, onMood }: { userId: string; providers: ChatProvider[]; compact?: boolean; onMood?: (m: Mood) => void }) {
  const toshi = useToshi();
  const store = `stella-chat-${userId}`;
  const [turns, setTurns] = useState<Turn[] | null>(null);
  const [hidden, setHidden] = useState(0); // bubble balasan yang belum dimunculkan
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [provider, setProvider] = useState<ChatProvider | undefined>(providers[0]);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        setTurns(JSON.parse(localStorage.getItem(store) ?? "[]"));
      } catch {
        setTurns([]);
      }
    });
  }, [store]);

  useEffect(() => {
    if (!turns) return;
    try {
      localStorage.setItem(store, JSON.stringify(turns.slice(-100)));
    } catch {}
  }, [turns, store]);

  useEffect(() => {
    if (!hidden) return;
    const t = setTimeout(() => setHidden((n) => n - 1), 700);
    return () => clearTimeout(t);
  }, [hidden]);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [turns, hidden, busy]);

  async function send(message: string) {
    const clean = message.trim();
    if (!clean || busy || !provider || !turns) return;
    const next: Turn[] = [...turns, { role: "user", text: clean }];
    setTurns(next);
    setText("");
    setError("");
    setHidden(0);
    setBusy(true);
    try {
      // Bubble Stella yang berurutan digabung jadi satu giliran.
      const merged = next.reduce<Turn[]>((out, t) => {
        const last = out.at(-1);
        if (last?.role === t.role) last.text = `${last.text}\n${t.text}`.slice(-3000);
        else out.push({ ...t });
        return out;
      }, []);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider, turns: merged.slice(-12), focus: getFocus() || undefined, persona: toshi ? "toshi" : "stella" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setHidden(data.bubbles.length - 1);
      setTurns([...next, ...(data.bubbles as string[]).map((b): Turn => ({ role: "stella", text: b }))]);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Gagal mengirim. Coba lagi.");
      setTurns(turns);
      setText(clean);
    }
    setBusy(false);
  }

  const shown = turns?.slice(0, turns.length - hidden) ?? [];

  const last = shown.findLast((t) => t.role === "stella")?.text;
  const mood: Mood = busy ? "calm" : error ? "sad" : last ? moodOf(last) : "happy";
  useEffect(() => { onMood?.(mood); }, [mood, onMood]);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-3">
      <div className="flex items-center gap-3">
        <Mascot mood={mood} className="w-14" />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 font-display text-2xl text-ink">Chat Stella</h1>
          <p className="m-0 text-sm text-muted">{busy || hidden ? "lagi ngetik..." : "online"}</p>
        </div>
        {providers.length > 1 && (
          <select aria-label="Penyedia AI" className="bg-card px-2 py-1 text-sm" value={provider} onChange={(e) => setProvider(e.target.value as ChatProvider)}>
            {providers.map((p) => <option key={p} value={p}>{LABEL[p]}</option>)}
          </select>
        )}
        {!!turns?.length && (
          <button className="bg-card px-2 py-1 text-sm" disabled={busy} onClick={() => confirm("Hapus semua chat?") && (setTurns([]), setHidden(0))}>Hapus</button>
        )}
      </div>

      {!providers.length && (
        <p role="alert" className="border-2 border-ink bg-card p-3 text-sm">
          Belum ada kunci AI. Isi CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN, atau GEMINI_API_KEY, di environment variable server.
        </p>
      )}

      <div ref={list} role="log" aria-live="polite" className={`flex ${compact ? "h-[38dvh]" : "h-[calc(100dvh-25rem)] sm:h-[60dvh]"} min-h-48 flex-col gap-1.5 overflow-y-auto border-2 border-ink bg-card p-3 shadow-card`}>
        {turns && !turns.length && (
          <div className="m-auto flex flex-col items-center gap-2">
            {STARTERS.map((s) => (
              <button key={s} className="bg-soft px-3 py-2 text-sm" disabled={!provider} onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}
        {shown.map((t, i) => (
          <p key={i} className={`m-0 max-w-[80%] border-2 border-ink px-3 py-1.5 whitespace-pre-wrap break-words text-ink ${
            t.role === "user" ? "self-end bg-[#F4C3D2]" : "self-start bg-white"} ${i && shown[i - 1].role !== t.role ? "mt-2" : ""}`}>
            {t.text}
          </p>
        ))}
        {(busy || hidden > 0) && <p className="m-0 animate-pulse self-start border-2 border-ink bg-white px-3 py-1.5 text-muted">•••</p>}
      </div>

      {error && <p role="alert" className="m-0 text-sm font-bold text-ink">{error}</p>}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input aria-label="Pesan untuk Stella" className="min-w-0 flex-1 bg-card px-3 py-2 text-base" maxLength={1000}
          placeholder="ketik pesan..." value={text} onChange={(e) => setText(e.target.value)} />
        <button className="bg-primary px-4 py-2 font-bold text-white disabled:opacity-50" disabled={busy || !text.trim() || !provider}>Kirim</button>
      </form>
    </section>
  );
}
