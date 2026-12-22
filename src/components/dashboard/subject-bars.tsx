import type { SubjectStat, SubjectStatus } from "@/lib/analytics/accuracy";
import { MIN_QUESTIONS_FOR_STATUS } from "@/lib/analytics/accuracy";
import { pct } from "@/lib/format";

const LABEL: Record<SubjectStatus, string> = {
  lemah: "LEMAH",
  berkembang: "BERKEMBANG",
  kuat: "KUAT",
  "belum-cukup": "DATA KURANG",
};

const BADGE: Record<SubjectStatus, string> = {
  lemah: "bg-primary text-white",
  berkembang: "bg-soft text-ink",
  kuat: "bg-accent text-ink",
  "belum-cukup": "border border-dashed border-muted text-muted",
};

const BAR: Record<SubjectStatus, string> = {
  lemah: "bg-primary",
  berkembang: "bg-mid",
  kuat: "bg-accent",
  "belum-cukup": "bg-muted/40",
};

/** Status selalu ditulis sebagai teks, tidak hanya warna. */
export function SubjectBars({ stats }: { stats: SubjectStat[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {stats.map((s) => (
        <li key={s.subject} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="font-semibold text-ink">{s.subject}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide ${BADGE[s.status]}`}>{LABEL[s.status]}</span>
            </span>
            <span className="text-text">
              <b>{pct(s.accuracy)}</b> · {s.total} soal
            </span>
          </div>
          <div
            className="h-2.5 rounded-md bg-line"
            role="meter"
            aria-label={`Akurasi ${s.subject}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(s.accuracy * 100)}
          >
            <div className={`h-2.5 rounded-md ${BAR[s.status]}`} style={{ width: `${Math.round(s.accuracy * 100)}%` }} />
          </div>
          {s.status === "belum-cukup" && (
            <p className="text-xs text-muted">Baru {s.total} soal; status ditampilkan setelah minimal {MIN_QUESTIONS_FOR_STATUS} soal.</p>
          )}
        </li>
      ))}
    </ul>
  );
}
