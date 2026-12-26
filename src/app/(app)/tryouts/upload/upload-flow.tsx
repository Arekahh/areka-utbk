"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Alert } from "@/components/ui/field";
import { EXT, MAX_IMAGE_BYTES, MAX_IMAGES_PER_EXTRACTION, sniffImageMime } from "@/lib/ai/image";
import type { ExtractOutcome } from "@/lib/ai/extract-service";
import { toFormInitial } from "@/lib/extraction-form";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { TryoutForm } from "../new/tryout-form";

type Props = {
  userId: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  subjects: { id: string; name: string }[];
  sources: string[];
  today: string;
  model: string | null;
};

type Picked = { file: File; url: string };
type Step =
  | { kind: "pilih" }
  | { kind: "proses"; label: string }
  | { kind: "galat"; message: string }
  | { kind: "konfirmasi"; outcome: ExtractOutcome; fileIds: string[] };

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function UploadFlow({ userId, supabaseUrl, supabaseAnonKey, subjects, sources, today, model }: Props) {
  const [picked, setPicked] = useState<Picked[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [step, setStep] = useState<Step>({ kind: "pilih" });
  const urlsRef = useRef<string[]>([]);

  useEffect(() => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function onPick(list: FileList | null) {
    if (!list) return;
    const next = [...picked];
    const msgs: string[] = [];
    for (const file of Array.from(list)) {
      if (next.length >= MAX_IMAGES_PER_EXTRACTION) {
        msgs.push(`Maksimal ${MAX_IMAGES_PER_EXTRACTION} gambar sekaligus. "${file.name}" dilewati.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        msgs.push(`"${file.name}" berukuran ${mb(file.size)}; maksimal 15 MB.`);
        continue;
      }
      const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (!sniffImageMime(head)) {
        msgs.push(`"${file.name}" bukan gambar PNG, JPEG, atau WebP yang valid.`);
        continue;
      }
      const url = URL.createObjectURL(file);
      urlsRef.current.push(url);
      next.push({ file, url });
    }
    setPicked(next);
    setProblems(msgs);
  }

  async function uploadOne(file: File, supabase: ReturnType<typeof createBrowserSupabase>) {
    const bytes = await file.arrayBuffer();
    const mime = sniffImageMime(new Uint8Array(bytes.slice(0, 16)));
    if (!mime) throw new Error(`"${file.name}" bukan gambar yang valid.`);
    const sha = await sha256Hex(bytes);

    const existing = await supabase.from("uploaded_files").select("id").eq("sha256", sha).maybeSingle();
    if (existing.error) throw new Error("Gagal memeriksa unggahan sebelumnya.");
    if (existing.data) return { id: existing.data.id as string, sha };

    const path = `${userId}/${sha}.${EXT[mime]}`;
    const up = await supabase.storage.from("uploads").upload(path, file, { contentType: mime, upsert: false });
    // Objek bisa sudah ada bila unggahan sebelumnya terputus sebelum barisnya dicatat.
    if (up.error && !/already exists|duplicate/i.test(up.error.message)) throw new Error(`Gagal mengunggah "${file.name}": ${up.error.message}`);

    const ins = await supabase
      .from("uploaded_files")
      .insert({ kind: "tryout_screenshot", storage_path: path, original_name: file.name.slice(0, 200), mime_type: mime, size_bytes: file.size, sha256: sha })
      .select("id")
      .single();
    if (ins.error) {
      if (ins.error.code === "23505") {
        const again = await supabase.from("uploaded_files").select("id").eq("sha256", sha).maybeSingle();
        if (again.data) return { id: again.data.id as string, sha };
      }
      throw new Error(`Gagal mencatat "${file.name}".`);
    }
    return { id: ins.data.id as string, sha };
  }

  async function run() {
    try {
      const supabase = createBrowserSupabase(supabaseUrl, supabaseAnonKey);
      const ids: string[] = [];
      const seen = new Set<string>();
      for (let i = 0; i < picked.length; i++) {
        setStep({ kind: "proses", label: `Mengunggah gambar ${i + 1} dari ${picked.length}…` });
        const { id, sha } = await uploadOne(picked[i].file, supabase);
        if (!seen.has(sha)) {
          seen.add(sha);
          ids.push(id);
        }
      }

      setStep({ kind: "proses", label: "AI sedang membaca screenshot. Ini bisa memakan waktu sampai satu menit…" });
      const res = await fetch("/api/ai/extract-result", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileIds: ids }),
      });
      const data = (await res.json().catch(() => null)) as (ExtractOutcome & { error?: string }) | { error?: string } | null;
      if (!res.ok || !data || !("extraction" in data)) {
        setStep({ kind: "galat", message: (data && "error" in data && data.error) || `Ekstraksi gagal (HTTP ${res.status}). ${res.status === 504 ? "Waktu server habis, coba dengan 1 gambar." : "Coba lagi."}` });
        return;
      }
      setStep({ kind: "konfirmasi", outcome: data, fileIds: ids });
    } catch (e) {
      setStep({ kind: "galat", message: e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi." });
    }
  }

  function reset() {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
    setPicked([]);
    setProblems([]);
    setStep({ kind: "pilih" });
  }

  if (step.kind === "konfirmasi") {
    const { outcome } = step;
    const e = outcome.extraction;
    return (
      <div className="flex max-w-5xl flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-3xl font-bold text-ink">Periksa hasil ekstraksi</h1>
          <p className="m-0 text-muted">AI bisa salah baca walau tampak yakin. Cocokkan setiap isian dengan screenshot di samping sebelum menyimpan.</p>
        </div>

        {outcome.cached && <Alert tone="info">Hasil diambil dari cache untuk file yang sama dan model yang sama. Tidak ada panggilan AI baru dan tidak ada biaya.</Alert>}
        {outcome.usage && (
          <p className="m-0 text-xs text-muted">
            {outcome.provider} · {outcome.model} · {outcome.usage.inputTokens ?? "?"} token masuk, {outcome.usage.outputTokens ?? "?"} token keluar
            {outcome.usage.estCostUsd != null ? ` · estimasi $${outcome.usage.estCostUsd.toFixed(4)}` : " · biaya tidak dihitung (harga model belum dikonfigurasi)"}
          </p>
        )}
        {outcome.alreadyLinkedTo.length > 0 && (
          <Alert tone="error">Screenshot ini sudah dipakai pada tryout: {outcome.alreadyLinkedTo.join(", ")}. Pastikan ini bukan unggahan ganda.</Alert>
        )}
        {outcome.possibleDuplicates.length > 0 && (
          <Alert tone="error">
            Tryout dengan tanggal dan skor yang sama sudah ada: {outcome.possibleDuplicates.map((d) => `${d.title} (${d.takenOn})`).join(", ")}. Lanjutkan hanya bila ini tryout yang berbeda.
          </Alert>
        )}
        {e.warnings.length > 0 && (
          <Alert tone="info">
            <p className="m-0 mb-1 font-bold">Catatan dari AI:</p>
            <ul className="m-0 list-disc pl-5 font-normal">
              {e.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Alert>
        )}

        <div className="flex flex-wrap items-start gap-6">
          <aside aria-label="Screenshot yang diunggah" className="flex w-full flex-[1_1_260px] flex-col gap-3 lg:sticky lg:top-4">
            {picked.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob URL), bukan aset yang dioptimasi
              <img key={p.url} src={p.url} alt={`Screenshot ${p.file.name}`} className="w-full rounded-pill border-2 border-line bg-white" />
            ))}
          </aside>
          <div className="min-w-0 flex-[2_1_420px]">
            <TryoutForm subjects={subjects} sources={sources} today={today} initial={toFormInitial(e, step.fileIds)} />
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={reset} className="self-start">
          Mulai ulang dengan gambar lain
        </Button>
      </div>
    );
  }

  const busy = step.kind === "proses";
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-3xl font-bold text-ink">Unggah screenshot hasil tryout</h1>
        <p className="m-0 text-muted">
          AI membaca skor dari screenshot, lalu kamu memeriksa dan memperbaikinya sebelum disimpan. Tidak ada yang tersimpan sebelum kamu menekan Simpan.
        </p>
      </div>

      {!model && (
        <Alert tone="error">
          Model AI belum dipilih. <Link href="/settings" className="underline">Buka Pengaturan AI</Link> lebih dulu, atau{" "}
          <Link href="/tryouts/new" className="underline">isi manual</Link>.
        </Alert>
      )}
      {step.kind === "galat" && (
        <Alert tone="error">
          {step.message} Gambarmu sudah tersimpan, jadi mencoba lagi tidak mengunggah ulang. Kamu juga bisa{" "}
          <Link href="/tryouts/new" className="underline">mengisi manual</Link>.
        </Alert>
      )}
      {problems.map((m) => (
        <Alert key={m} tone="error">
          {m}
        </Alert>
      ))}

      <section className="flex flex-col gap-5 rounded-card bg-card p-6 shadow-card sm:p-8" aria-labelledby="pilih">
        <h2 id="pilih" className="m-0 font-display text-xl font-bold text-ink">
          Gambar
        </h2>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-pill border-2 border-dashed border-[#C58DA3] px-6 py-8 text-center has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-primary">
          <span className="font-bold text-ink">Pilih gambar</span>
          <span className="text-sm text-muted">PNG, JPEG, atau WebP. Maksimal {MAX_IMAGES_PER_EXTRACTION} gambar, masing-masing 15 MB. Semua gambar harus dari satu tryout.</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            disabled={busy}
            className="sr-only"
            onChange={(e) => {
              void onPick(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        {picked.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {picked.map((p, i) => (
              <li key={p.url} className="flex items-center gap-4 rounded-pill border-2 border-line p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob URL) */}
                <img src={p.url} alt="" className="size-14 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-ink">{p.file.name}</div>
                  <div className="text-xs text-muted">{mb(p.file.size)}</div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  aria-label={`Buang ${p.file.name}`}
                  onClick={() => {
                    URL.revokeObjectURL(p.url);
                    setPicked(picked.filter((_, j) => j !== i));
                  }}
                >
                  Buang
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={busy || picked.length === 0 || !model} onClick={() => void run()}>
            {busy ? "Memproses…" : "Unggah dan ekstrak"}
          </Button>
          <Link href="/tryouts/new" className={buttonVariants({ variant: "outline" })}>
            Isi manual
          </Link>
        </div>
        {step.kind === "proses" && (
          <p role="status" aria-live="polite" className="m-0 text-sm font-semibold text-ink">
            {step.label}
          </p>
        )}
      </section>
    </div>
  );
}
