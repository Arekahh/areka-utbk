"use client";
import { useState } from "react";
import { parseKey, sameAnswer } from "@/lib/answer-key";

type Saved = { count: number; answers: Record<number, string>; key: string; done: boolean };
const empty: Saved = { count: 20, answers: {}, key: "", done: false };
const box = "rounded-btn border border-line bg-card px-3 py-2";

export default function LatihanPage() {
  const [file, setFile] = useState<{ name: string; url: string } | null>(null);
  const [s, setS] = useState<Saved>(empty);

  const storeKey = (name: string) => `areka-latihan:${name}`;
  function update(next: Saved) {
    setS(next);
    try { if (file) localStorage.setItem(storeKey(file.name), JSON.stringify(next)); } catch {}
  }
  function open(f?: File) {
    if (!f) return;
    if (file) URL.revokeObjectURL(file.url);
    let saved = empty;
    try { saved = { ...empty, ...JSON.parse(localStorage.getItem(storeKey(f.name)) ?? "{}") }; } catch {}
    setS(saved);
    setFile({ name: f.name, url: URL.createObjectURL(f) });
  }

  const key = parseKey(s.key);
  const numbers = Array.from({ length: s.count }, (_, i) => i + 1);
  const graded = numbers.filter((n) => key.has(n) && !key.get(n)!.unsure);
  const right = graded.filter((n) => sameAnswer(s.answers[n] ?? "", key.get(n)!.answer)).length;

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold text-ink">Latihan dari PDF</h1>
      <p className="text-muted">PDF tidak diunggah. Jawaban dan kunci hanya tersimpan di browser ini.</p>
      <input type="file" accept="application/pdf" aria-label="Pilih PDF" onChange={(e) => open(e.target.files?.[0])} />
      {file && (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <div>
            <a className="underline" href={file.url} target="_blank" rel="noreferrer">Buka PDF di tab baru</a>
            <iframe src={file.url} title={file.name} className="mt-2 h-[80vh] w-full rounded-card border border-line" />
          </div>
          <div className="space-y-3 lg:max-h-[80vh] lg:overflow-y-auto">
            <label className="block">Jumlah soal{" "}
              <input type="number" min={1} max={200} value={s.count} className={`${box} w-24`}
                onChange={(e) => update({ ...s, count: Math.min(200, Math.max(1, Number(e.target.value) || 1)) })} />
            </label>
            {numbers.map((n) => {
              const k = key.get(n);
              return (
                <div key={n}>
                  <label className="flex items-center gap-2">
                    <span className="w-8">{n}.</span>
                    <input className={`${box} w-full`} value={s.answers[n] ?? ""} disabled={s.done}
                      onChange={(e) => update({ ...s, answers: { ...s.answers, [n]: e.target.value } })} />
                  </label>
                  {s.done && (
                    <p className="ml-10 text-sm text-muted">
                      {!k ? "Tidak ada kunci" : k.unsure ? `Ragu (${k.answer}), tidak dinilai`
                        : sameAnswer(s.answers[n] ?? "", k.answer) ? "Benar"
                        : `${s.answers[n]?.trim() ? "Salah" : "Kosong"}, kunci: ${k.answer}`}
                      {k?.note && `. ${k.note}`}
                    </p>
                  )}
                </div>
              );
            })}
            {s.done ? (
              <>
                <p className="font-display text-xl text-ink">Perkiraan: {right} benar dari {graded.length} soal yang dinilai</p>
                <p className="text-sm text-muted">Kunci dari luar, belum diverifikasi. Bukan skor IRT.</p>
                <button className={box} onClick={() => update({ ...s, done: false })}>Ubah jawaban atau kunci</button>
              </>
            ) : (
              <>
                <textarea className={`${box} h-32 w-full`} aria-label="Kunci jawaban" value={s.key}
                  placeholder="Tempel kunci setelah selesai: 1 | C | yakin | pembahasan"
                  onChange={(e) => update({ ...s, key: e.target.value })} />
                <button className="rounded-btn bg-primary px-4 py-2 text-white disabled:opacity-50"
                  disabled={key.size === 0} onClick={() => update({ ...s, done: true })}>
                  Nilai ({key.size} kunci terbaca)
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
