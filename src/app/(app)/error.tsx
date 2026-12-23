"use client";

import { StellaHead } from "@/components/mascot/stella";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 rounded-card bg-card p-8 shadow-card">
      <StellaHead mood="sad" className="w-20" />
      <h1 className="m-0 font-display text-2xl font-bold text-ink">Halaman ini gagal dimuat</h1>
      <p className="m-0 text-text">{error.message || "Terjadi kesalahan yang tidak terduga."}</p>
      {error.digest && <p className="m-0 text-xs text-muted">Kode: {error.digest}</p>}
      <Button onClick={reset}>Coba lagi</Button>
    </div>
  );
}
