import { Backup } from "./backup";
import { AiSettingsForm } from "./ai-settings-form";
import { keyStatus, isProviderId } from "@/lib/ai/provider";
import { parsePricing } from "@/lib/ai/cost";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pengaturan AI · Areka UTBK Intelligence" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [profile, today, records] = await Promise.all([
    supabase.from("profiles").select("ai_provider, ai_model").eq("id", user!.id).maybeSingle(),
    supabase.rpc("ai_requests_today"),
    supabase.from("ai_analysis_records").select("input_tokens, output_tokens, est_cost_usd").limit(1000),
  ]);
  if (profile.error) throw new Error(`Gagal memuat pengaturan: ${profile.error.message}`);

  const provider = isProviderId(profile.data?.ai_provider) ? profile.data.ai_provider : "gemini";
  const limit = Number(process.env.AI_DAILY_REQUEST_LIMIT);
  const dailyLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;

  const rows = records.data ?? [];
  const inTok = rows.reduce((s, r) => s + (r.input_tokens ?? 0), 0);
  const outTok = rows.reduce((s, r) => s + (r.output_tokens ?? 0), 0);
  const priced = rows.filter((r) => r.est_cost_usd != null);
  const cost = priced.reduce((s, r) => s + Number(r.est_cost_usd), 0);
  const pricingConfigured = Object.keys(parsePricing(process.env.AI_PRICING_JSON)).length > 0;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-3xl font-bold text-ink">Pengaturan AI</h1>
        <p className="m-0 text-muted">Semua panggilan AI berjalan di server. Kunci API hanya dibaca dari environment variable dan tidak pernah dikirim ke browser.</p>
      </div>

      <section className="rounded-card bg-card p-6 shadow-card sm:p-8" aria-labelledby="prov">
        <h2 id="prov" className="mb-5 mt-0 font-display text-xl font-bold text-ink">Penyedia dan model</h2>
        <AiSettingsForm provider={provider} model={profile.data?.ai_model ?? ""} keys={keyStatus()} />
      </section>

      <section className="flex flex-col gap-4 rounded-card bg-card p-6 shadow-card sm:p-8" aria-labelledby="pakai">
        <h2 id="pakai" className="m-0 font-display text-xl font-bold text-ink">Pemakaian</h2>
        <dl className="m-0 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-bold tracking-widest text-muted uppercase">Permintaan hari ini</dt>
            <dd className="m-0 font-display text-3xl font-bold text-mid">
              {typeof today.data === "number" ? today.data : "–"} <span className="text-base font-normal text-muted">/ {dailyLimit}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-widest text-muted uppercase">Token tercatat</dt>
            <dd className="m-0 font-display text-3xl font-bold text-mid">{(inTok + outTok).toLocaleString("id-ID")}</dd>
            <dd className="m-0 text-xs text-muted">{inTok.toLocaleString("id-ID")} masuk · {outTok.toLocaleString("id-ID")} keluar</dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-widest text-muted uppercase">Estimasi biaya</dt>
            <dd className="m-0 font-display text-3xl font-bold text-mid">{priced.length ? `$${cost.toFixed(4)}` : "–"}</dd>
          </div>
        </dl>
        <p className="m-0 text-sm text-muted">
          {pricingConfigured
            ? "Biaya dihitung dari harga di AI_PRICING_JSON; model tanpa harga tidak ikut dihitung. Ini estimasi, bukan tagihan."
            : "Biaya belum dihitung karena harga per model tidak ditanam di aplikasi. Isi AI_PRICING_JSON (lihat .env.example) bila ingin estimasi; jumlah token tetap tercatat."}{" "}
          Hasil untuk file yang sama dan model yang sama diambil dari cache dan tidak dihitung ulang.
        </p>
      </section>
      <Backup />
    </div>
  );
}
