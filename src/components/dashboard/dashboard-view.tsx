import { Mascot } from "@/components/mascot/mascot";
import Link from "next/link";
import { ScoreChart } from "@/components/charts/score-chart";
import { Stella } from "@/components/mascot/stella";
import { buttonVariants } from "@/components/ui/button";
import type { DashboardData, Recommendation } from "@/lib/dashboard-data";
import { daysUntil, formatDate, formatDateShort, greeting, num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SubjectBars } from "./subject-bars";

const HEADING = "m-0 font-display text-2xl font-bold text-ink";
const CARD = "rounded-card bg-card shadow-card";

const PILL_STYLES = [
  "bg-primary text-white [--sub:#DCE6F3]",
  "bg-mid text-white [--sub:#FFF1F5]",
  "bg-accent text-ink [--sub:#44303D]",
  "bg-soft text-ink [--sub:#44303D]",
];

const TREND: Record<NonNullable<Recommendation["trend"]>, string> = { naik: "↑ naik", turun: "↓ turun", stabil: "↔ stabil" };

function heroSentence(data: DashboardData, targetDate: string | undefined): string {
  const parts: string[] = [];
  const days = daysUntil(targetDate);
  if (days !== null && days >= 0) parts.push(`UTBK-SNBT tinggal ${days} hari lagi.`);

  const s = data.scores;
  if (!s) {
    parts.push("Belum ada tryout tersimpan. Tambahkan tryout pertamamu untuk mulai melihat perkembangan.");
  } else if (s.delta === null) {
    parts.push("Baru satu tryout tercatat, jadi belum ada pembanding.");
  } else if (s.delta > 0) {
    parts.push(`Skor tryout terakhirmu naik ${num(s.delta)} poin.`);
  } else if (s.delta < 0) {
    parts.push(`Skor tryout terakhirmu turun ${num(Math.abs(s.delta))} poin.`);
  } else {
    parts.push("Skor tryout terakhirmu sama dengan sebelumnya.");
  }

  if (data.recommendations?.length) parts.push(`Ada ${data.recommendations.length} materi yang paling layak dibahas hari ini.`);
  return parts.join(" ");
}

export function DashboardView({
  data,
  name,
  sample = false,
  targetDate,
  tools,
}: {
  tools?: React.ReactNode;
  data: DashboardData;
  name: string;
  sample?: boolean;
  targetDate?: string;
}) {
  const s = data.scores;
  const latestTwo = data.tryouts.slice(0, 2);
  const hasRecs = !!data.recommendations?.length;

  return (
    <div className="flex flex-col gap-8">
      {/* HERO */}
      <section
        aria-labelledby="hero-title"
        className="relative flex min-h-80 flex-wrap items-center justify-between gap-6 overflow-hidden rounded-hero bg-linear-to-br from-soft to-accent px-6 pt-8 pb-8 shadow-hero sm:px-12 sm:pt-12 sm:pb-12"
      >
        <div aria-hidden="true" className="absolute -bottom-75 -left-35 size-175 rounded-full bg-white/30" />
        <div aria-hidden="true" className="absolute inset-0">
          {[
            [14, 14, 6], [31, 9, 4], [47, 21, 8], [58, 60, 5], [66, 12, 5], [8, 52, 5], [39, 78, 7], [74, 38, 4], [22, 88, 4],
          ].map(([x, y, d]) => (
            <span key={`${x}-${y}`} className="absolute rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%`, width: d, height: d }} />
          ))}
        </div>

        <div className="relative flex max-w-xl min-w-0 flex-col gap-4">
          <div className="flex items-center gap-2.5 text-[13px] font-bold tracking-[0.14em] text-primary uppercase">
            <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
              <rect width="30" height="30" rx="9" fill="#6B2F55" />
              <rect x="7" y="16" width="4" height="7" rx="1.5" fill="#F4A9BE" />
              <rect x="13" y="12" width="4" height="11" rx="1.5" fill="#FFFFFF" />
              <rect x="19" y="7" width="4" height="16" rx="1.5" fill="#FFFFFF" />
            </svg>
            <span>Areka UTBK Intelligence</span>
          </div>
          <h1 id="hero-title" className="m-0 font-display text-[clamp(36px,5vw,56px)] leading-[1.08] font-bold text-ink">
            {greeting()}, {name}
          </h1>
          <p className="m-0 text-lg leading-relaxed text-ink">{heroSentence(data, targetDate)}</p>
          {hasRecs ? (
            <a href="#rekomendasi" className="self-start border-b-[3px] border-ink pb-1 text-[17px] font-bold text-ink no-underline">
              Lihat rekomendasi
            </a>
          ) : (
            !sample && (
              <Link href="/tryouts/new" className="self-start border-b-[3px] border-ink pb-1 text-[17px] font-bold text-ink no-underline">
                Tambah tryout
              </Link>
            )
          )}
        </div>

        <div className="relative -mb-8 mr-4 max-w-full flex-[0_1_280px] self-end sm:-mb-12">
          <Stella className="block h-auto w-full max-w-70" />
        </div>

        {sample && (
          <span className="relative order-first self-start rounded-full bg-white px-3.5 py-1.5 text-xs font-bold tracking-widest text-primary uppercase sm:absolute sm:top-5 sm:right-6 sm:order-none">
            Data contoh
          </span>
        )}
      </section>

      {/* BARIS KARTU */}
      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="tryout-title" className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <h2 id="tryout-title" className={HEADING}>
            Tryout terbaru
          </h2>
          {latestTwo.length === 0 ? (
            <div className={cn(CARD, "flex flex-col items-start gap-3 p-6")}>
              <Mascot mood="open" className="w-16" />
              <p className="m-0 text-sm leading-relaxed text-text">Belum ada tryout. Catat tryout pertamamu, lalu skor dan grafik akan muncul di sini.</p>
              {!sample && (
                <Link href="/tryouts/new" className={buttonVariants({ size: "sm" })}>
                  Tambah tryout
                </Link>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-4">
              {latestTwo.map((t, i) => (
                <article
                  key={t.id}
                  className={cn(
                    "flex min-h-70 min-w-0 flex-[1_1_140px] flex-col justify-between rounded-card p-4.5 text-white shadow-[0_14px_30px_rgba(52,68,92,0.18)]",
                    i === 0 ? "bg-linear-to-b from-accent to-primary to-80%" : "bg-linear-to-b from-soft to-mid to-80%",
                  )}
                >
                  <span className="max-w-full self-start truncate rounded-full bg-white px-2.5 py-1 text-xs font-bold text-primary">{t.title}</span>
                  <div>
                    <div className="font-display text-[40px] leading-none font-bold">{t.score == null ? "–" : num(t.score)}</div>
                    {t.source && <div className="mt-2 text-[13px] font-semibold">{t.source}</div>}
                    <div className="text-[13px]">{formatDate(t.takenOn)}</div>
                  </div>
                </article>
              ))}
            </div>
          )}
          {!sample && data.tryouts.length > 0 && (
            <Link href="/tryouts" className={buttonVariants({ variant: "white", size: "block" })}>
              Lihat semua tryout
            </Link>
          )}
        </section>

        <section id="rekomendasi" aria-labelledby="rek-title" className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <h2 id="rek-title" className={HEADING}>
              Hari ini belajar apa?
            </h2>
            <p className="m-0 text-sm leading-normal text-muted">Disusun per materi dari akurasi dan jumlah soal.</p>
          </div>

          {hasRecs && (
            <>
              {data.recommendations!.slice(0, 4).map((r, i) => (
                <div key={`${r.subject}|${r.topic}`} className={cn("flex min-h-16 items-center gap-3.5 rounded-pill px-5 py-2 shadow-card", PILL_STYLES[i])}>
                  <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full border-2 border-current text-[13px] font-bold">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold">{r.topic}</div>
                    <div className="text-xs text-(--sub)">{r.subject}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold">{pct(r.accuracy)}</div>
                    <div className="text-xs text-(--sub)">
                      {r.questions} soal{r.trend && ` · ${TREND[r.trend]}`}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
          {data.insufficient.length > 0 && (
            <>
              <p className="m-0 text-sm font-bold text-muted">Ada yang salah, tapi soalnya masih sedikit</p>
              {data.insufficient.slice(0, 5).map((r) => (
                <div key={`${r.subject}|${r.topic}`} className="flex items-center gap-3.5 rounded-pill border-2 border-dashed border-[#C58DA3] px-5 py-2 text-muted">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold">{r.topic}</div>
                    <div className="text-xs">{r.subject}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-bold">{pct(r.accuracy)}</div>
                    <div className="text-xs">{r.questions} soal</div>
                  </div>
                </div>
              ))}
            </>
          )}
          {!hasRecs && !data.insufficient.length && (
            <div className="flex flex-col gap-1 rounded-pill border-2 border-dashed border-[#C58DA3] px-5 py-4 text-muted">
              <div className="text-[15px] font-bold">Belum ada rekomendasi</div>
              <div className="text-sm leading-snug">
                Materi muncul dari soal yang punya nama materi: impor Pahamify di tryout, atau kunci modul yang memuat materi. Materi dengan akurasi 80% ke atas tidak ditampilkan.
              </div>
            </div>
          )}
          {tools}
        </section>

        {data.notes && (
          <section aria-label="Catatan dari Stella" className="flex min-w-50 flex-[0_1_240px] flex-col gap-5">
            {data.notes.map((n, i) => (
              <article key={n} className={cn(CARD, "flex flex-col items-center gap-3 px-5 py-5.5 text-center")}>
                <Mascot mood={i % 2 === 0 ? "open" : "happy"} className="w-24" />
                <div className="text-xs font-bold tracking-widest text-muted uppercase">Catatan Stella</div>
                <p className="m-0 text-sm leading-relaxed text-text">{n}</p>
              </article>
            ))}
          </section>
        )}

        <section aria-label="Ringkasan skor" className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
          <StatCard
            value={s ? num(s.latest.score) : "–"}
            title="Skor terakhir"
            detail={latestDetail(s)}
          />
          <StatCard
            value={s ? num(s.average) : "–"}
            title="Rata-rata skor"
            detail={s ? `${s.count} tryout. Tertinggi ${num(s.highest)}, terendah ${num(s.lowest)}.` : "Muncul setelah ada skor tersimpan."}
          />
          <StatCard
            value={data.overall ? pct(data.overall.accuracy) : "–"}
            title="Akurasi"
            detail={
              data.overall
                ? `${num(data.overall.total)} soal sudah dijawab dari semua tryout.`
                : "Muncul setelah kamu mengisi jumlah benar, salah, dan kosong per subtes."
            }
          />
        </section>
      </div>

      {/* GRAFIK */}
      <div className="flex flex-wrap items-stretch gap-6">
        <section aria-labelledby="chart-title" className={cn(CARD, "flex min-w-0 flex-[2_1_520px] flex-col gap-4 rounded-[32px] p-7")}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="chart-title" className="m-0 font-display text-[22px] font-bold text-ink">
              Perkembangan skor total
            </h2>
            {s && <span className="text-[13px] text-muted">{s.count} tryout</span>}
          </div>
          {s ? (
            <ScoreChart
              points={s.series.map((p) => ({ label: p.title, date: formatDateShort(p.takenOn), score: p.score }))}
              average={s.average}
            />
          ) : (
            <p className="m-0 py-10 text-center text-sm text-muted">Grafik muncul setelah ada tryout dengan skor total.</p>
          )}
        </section>

        <section aria-labelledby="subtes-title" className={cn(CARD, "flex min-w-0 flex-[1_1_360px] flex-col gap-4.5 rounded-[32px] p-7")}>
          <div className="flex flex-col gap-1">
            <h2 id="subtes-title" className="m-0 font-display text-[22px] font-bold text-ink">
              Subtes dari lemah ke kuat
            </h2>
            <span className="text-[13px] text-muted">Akurasi per subtes, semua tryout</span>
          </div>
          {data.subjects.length > 0 ? (
            <SubjectBars stats={data.subjects} />
          ) : (
            <p className="m-0 py-10 text-center text-sm text-muted">
              Belum ada data. Isi jumlah benar, salah, dan kosong per subtes saat menambah tryout.
            </p>
          )}
        </section>
      </div>

      <footer className="flex flex-wrap justify-between gap-x-6 gap-y-2 text-[13px] leading-normal text-muted">
        {sample ? (
          <span>Semua angka di halaman ini adalah data contoh untuk pratinjau. Angka asli dihitung dari tryout yang kamu simpan.</span>
        ) : (
          <span>Semua angka dihitung dari tryout yang kamu simpan. Tidak ada data contoh di halaman ini.</span>
        )}
        <span>Stella, maskot Areka.</span>
      </footer>
    </div>
  );
}

function latestDetail(s: DashboardData["scores"]): string {
  if (!s) return "Belum ada tryout dengan skor total.";
  if (!s.previous || s.delta === null) return `${s.latest.title}, ${formatDate(s.latest.takenOn)}.`;
  const prev = `tryout sebelumnya (${num(s.previous.score)})`;
  if (s.delta === 0) return `Sama dengan ${prev}.`;
  return `${s.delta > 0 ? "Naik" : "Turun"} ${num(Math.abs(s.delta))} poin dari ${prev}.`;
}

function StatCard({ value, title, detail }: { value: string; title: string; detail: string }) {
  return (
    <article className={cn(CARD, "flex items-center gap-5 px-6 py-5.5")}>
      <div className="min-w-23 flex-none font-display text-[44px] leading-none font-bold text-mid">{value}</div>
      <div className="min-w-0">
        <div className="text-lg font-bold text-ink">{title}</div>
        <div className="text-[13px] leading-normal text-muted">{detail}</div>
      </div>
    </article>
  );
}
