"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Alert, Field, Input, Textarea } from "@/components/ui/field";
import type { FormInitial } from "@/lib/extraction-form";
import { createTryout, type TryoutFormState } from "../actions";

type Subject = { id: string; name: string };

export function TryoutForm({
  subjects,
  sources,
  today,
  initial,
}: {
  subjects: Subject[];
  sources: string[];
  today: string;
  /** Nilai awal dari ekstraksi AI (alur unggah). Tanpa ini, form kosong untuk isian manual. */
  initial?: FormInitial;
}) {
  const [state, action, pending] = useActionState<TryoutFormState, FormData>(createTryout, {});
  const v = state.values ?? initial?.values ?? {};
  const flags = initial?.flags ?? {};
  const err = state.errors ?? {};

  return (
    <form action={action} className="flex flex-col gap-8" noValidate>
      {initial && <input type="hidden" name="file_ids" value={JSON.stringify(initial.fileIds)} />}
      {initial &&
        Object.entries(initial.confidence).map(([id, c]) => <input key={id} type="hidden" name={`conf_${id}`} value={c} />)}
      {state.formError && <Alert tone="error">{state.formError}</Alert>}
      {Object.keys(err).length > 0 && <Alert tone="error">Ada isian yang perlu diperbaiki. Lihat pesan di bawah kolom yang bertanda.</Alert>}

      <section className="flex flex-col gap-5 rounded-card bg-card p-6 shadow-card sm:p-8" aria-labelledby="info-title">
        <h2 id="info-title" className="m-0 font-display text-xl font-bold text-ink">
          Informasi tryout
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Judul" htmlFor="title" error={err.title} flag={flags.title}>
            <Input id="title" name="title" required maxLength={120} placeholder="Contoh: TO 7" defaultValue={v.title} aria-invalid={!!err.title} />
          </Field>
          <Field label="Tanggal" htmlFor="taken_on" error={err.taken_on} flag={flags.taken_on}>
            <Input id="taken_on" name="taken_on" type="date" required max={today} defaultValue={v.taken_on ?? today} aria-invalid={!!err.taken_on} />
          </Field>
          <Field label="Sumber tryout" htmlFor="source" hint="Pilih yang sudah ada atau ketik nama baru; sumber baru otomatis tersimpan." error={err.source} flag={flags.source}>
            <Input id="source" name="source" list="sources" maxLength={80} placeholder="Contoh: nama platform" defaultValue={v.source} autoComplete="off" />
            <datalist id="sources">
              {sources.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field label="Skor total" htmlFor="total_score" hint="Kosongkan bila tidak diketahui." error={err.total_score} flag={flags.total_score}>
            <Input id="total_score" name="total_score" inputMode="decimal" placeholder="0 sampai 1000" defaultValue={v.total_score} aria-invalid={!!err.total_score} />
          </Field>
        </div>
        <Field label="Catatan" htmlFor="notes" error={err.notes}>
          <Textarea id="notes" name="notes" maxLength={1000} defaultValue={v.notes} />
        </Field>
      </section>

      <section className="flex flex-col gap-5 rounded-card bg-card p-6 shadow-card sm:p-8" aria-labelledby="subtes-title">
        <div className="flex flex-col gap-1">
          <h2 id="subtes-title" className="m-0 font-display text-xl font-bold text-ink">
            Hasil per subtes <span className="text-base font-normal text-muted">(opsional)</span>
          </h2>
          <p className="m-0 text-sm text-muted">
            Subtes yang tidak diisi dilewati. Jumlah benar, salah, dan kosong harus diisi bertiga (isi 0 bila tidak ada); angka itu yang dipakai untuk akurasi di dasbor.
          </p>
        </div>

        {initial && initial.unmatched.length > 0 && (
          <Alert tone="info">
            <p className="m-0 mb-1 font-bold">AI membaca subtes yang tidak cocok dengan daftarmu. Tidak diisikan otomatis; ketik ke subtes yang benar di bawah bila perlu:</p>
            <ul className="m-0 list-disc pl-5 font-normal">
              {initial.unmatched.map((u) => (
                <li key={u.rawName}>
                  <b>{u.rawName}</b>: {u.summary}
                </li>
              ))}
            </ul>
          </Alert>
        )}

        <div className="flex flex-col gap-5">
          {subjects.map((s) => (
            <fieldset key={s.id} className="m-0 flex flex-col gap-3 rounded-pill border-2 border-line p-4">
              <legend className="px-2 text-sm font-bold text-ink">{s.name}</legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ["score", "Skor"],
                    ["correct", "Benar"],
                    ["incorrect", "Salah"],
                    ["unanswered", "Kosong"],
                  ] as const
                ).map(([key, label]) => (
                  <Field key={key} label={label} htmlFor={`${key}_${s.id}`} flag={flags[`${key}_${s.id}`]}>
                    <Input id={`${key}_${s.id}`} name={`${key}_${s.id}`} inputMode="decimal" defaultValue={v[`${key}_${s.id}`]} aria-invalid={!!err[`subject_${s.id}`]} />
                  </Field>
                ))}
              </div>
              {err[`subject_${s.id}`] && (
                <p role="alert" className="m-0 text-xs font-semibold text-danger">
                  {err[`subject_${s.id}`]}
                </p>
              )}
            </fieldset>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan tryout"}
        </Button>
        <Link href="/tryouts" className={buttonVariants({ variant: "outline" })}>
          Batal
        </Link>
      </div>
    </form>
  );
}
