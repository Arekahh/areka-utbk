"use client";
import { useState } from "react";
import { useFocus } from "@/lib/focus";
import { COLORS, acPower, currentSplit, dbPower, dbVoltage, divider, impedance, parallel, resistorOhm, resonance, series, tauRC } from "@/lib/elektro/calc";
import { PREFIX, UNITS, format, parseValue } from "@/lib/elektro/units";

const box = "space-y-3 border-2 border-ink bg-card p-4 shadow-card";
const field = (label: string, value: string, set: (v: string) => void) => (
  <label className="flex flex-col text-sm">{label}
    <input className="w-32 bg-card px-2 py-2" value={value} onChange={(e) => set(e.target.value)} />
  </label>
);
const Out = ({ label, value }: { label: string; value: string }) => (
  <p className="m-0"><span className="text-muted">{label}:</span> <span className="font-bold tabular-nums">{value}</span></p>
);
const Sec = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className={box}><h2 className="font-display text-lg">{title}</h2>{children}</section>
);

export function CalcPanel() {
  const [circuit, setCircuit] = useState("");
  const [list, setList] = useState("10k, 4.7k, 1k");
  const [vin, setVin] = useState("12"), [r1, setR1] = useState("1k"), [r2, setR2] = useState("2k");
  const [itot, setItot] = useState("3m");
  const [rr, setRr] = useState("1k"), [cc, setCc] = useState("1µ"), [ll, setLl] = useState("1m");
  const [kind, setKind] = useState<"R" | "L" | "C">("L"), [zv, setZv] = useState("1m"), [freq, setFreq] = useState("50");
  const [pv, setPv] = useState("100"), [pi, setPi] = useState("2"), [pdeg, setPdeg] = useState("60");
  const [ratio, setRatio] = useState("100");
  const [bands, setBands] = useState(["kuning", "ungu", "merah"]);

  // Stella membaca rangkaian yang sedang ditulis di sini.
  useFocus(circuit.trim() ? `Rangkaian yang lagi dibahas user: ${circuit}` : "");

  const v = (s: string) => parseValue(s);
  const ok = (...xs: (number | null)[]) => xs.every((x) => x !== null);
  const nums = list.split(/[,;]/).map(v);
  const listOk = nums.length > 0 && nums.every((x) => x !== null && x > 0);
  const vl = nums.filter((x): x is number => x !== null);
  const [a1, a2, a3] = [v(vin), v(r1), v(r2)];
  const [b1, b2, b3] = [v(itot), v(r1), v(r2)];
  const [rv, cv, lv] = [v(rr), v(cc), v(ll)];
  const zvv = v(zv), fv = v(freq);
  const [pV, pI, pD] = [v(pv), v(pi), v(pdeg)];
  const ratioV = v(ratio);
  const ohm = (() => { try { return resistorOhm(bands); } catch { return null; } })();

  return (
    <div className="space-y-4">
      <section className={box}>
        <h2 className="font-display text-lg">Rangkaian yang lagi dibahas</h2>
        <p className="m-0 text-sm text-muted">Tulis rangkaiannya, lalu tanya Stella lewat kepala di kanan bawah. Contoh: &quot;V1 12V, R1 1k seri R2 2k ke ground&quot;.</p>
        <textarea aria-label="Deskripsi rangkaian" className="block h-20 w-full bg-card px-3 py-2" value={circuit} onChange={(e) => setCircuit(e.target.value)} />
      </section>

      <Sec title="Seri dan paralel">
        {field("Daftar resistor", list, setList)}
        <Out label="Seri" value={listOk ? format(series(vl), "Ω") : "–"} />
        <Out label="Paralel" value={listOk ? format(parallel(vl), "Ω") : "–"} />
        <p className="m-0 text-xs text-muted">Pisah dengan koma. Boleh pakai awalan: 4.7k, 220, 1M.</p>
      </Sec>

      <Sec title="Pembagi tegangan">
        <div className="flex flex-wrap gap-3">{field("Vin (V)", vin, setVin)}{field("R1", r1, setR1)}{field("R2", r2, setR2)}</div>
        <Out label="Tegangan di R2" value={ok(a1, a2, a3) ? format(divider(a1!, a2!, a3!), "V") : "–"} />
      </Sec>

      <Sec title="Pembagi arus (paralel R1 ∥ R2)">
        <div className="flex flex-wrap gap-3">{field("Itot (A)", itot, setItot)}{field("R1", r1, setR1)}{field("R2", r2, setR2)}</div>
        <Out label="Arus lewat R1" value={ok(b1, b2, b3) ? format(currentSplit(b1!, b2!, b3!), "A") : "–"} />
        <Out label="Arus lewat R2" value={ok(b1, b2, b3) ? format(b1! - currentSplit(b1!, b2!, b3!), "A") : "–"} />
      </Sec>

      <Sec title="Konstanta waktu dan resonansi">
        <div className="flex flex-wrap gap-3">{field("R (Ω)", rr, setRr)}{field("C (F)", cc, setCc)}{field("L (H)", ll, setLl)}</div>
        <Out label="τ RC = R·C" value={ok(rv, cv) ? format(tauRC(rv!, cv!), "s") : "–"} />
        <Out label="τ RL = L/R" value={ok(lv, rv) && rv! > 0 ? format(lv! / rv!, "s") : "–"} />
        <Out label="f resonansi LC" value={ok(lv, cv) && lv! > 0 && cv! > 0 ? format(resonance(lv!, cv!), "Hz") : "–"} />
      </Sec>

      <Sec title="Impedansi AC">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col text-sm">Elemen
            <select className="bg-card px-2 py-2" value={kind} onChange={(e) => setKind(e.target.value as "R" | "L" | "C")}>
              <option value="R">Resistor</option><option value="L">Induktor</option><option value="C">Kapasitor</option>
            </select>
          </label>
          {field(kind === "R" ? "R (Ω)" : kind === "L" ? "L (H)" : "C (F)", zv, setZv)}
          {field("f (Hz)", freq, setFreq)}
        </div>
        {zvv !== null && fv !== null && fv > 0 && zvv > 0 && (() => {
          const z = impedance(kind, zvv, fv);
          return <><Out label="|Z|" value={format(z.mag, "Ω")} /><Out label="Sudut fase" value={`${Number(z.phase.toFixed(1))}°`} /></>;
        })()}
      </Sec>

      <Sec title="Daya AC">
        <div className="flex flex-wrap gap-3">{field("V (V)", pv, setPv)}{field("I (A)", pi, setPi)}{field("Sudut fase (°)", pdeg, setPdeg)}</div>
        {ok(pV, pI, pD) && (() => {
          const p = acPower(pV!, pI!, pD!);
          return <><Out label="S (semu)" value={format(p.S, "VA")} /><Out label="P (aktif)" value={format(p.P, "W")} /><Out label="Q (reaktif)" value={format(p.Q, "VAR")} /><Out label="Faktor daya" value={Number(p.pf.toFixed(3)).toString()} /></>;
        })()}
      </Sec>

      <Sec title="Desibel">
        {field("Rasio (P2/P1 atau V2/V1)", ratio, setRatio)}
        {ratioV !== null && ratioV > 0 && <>
          <Out label="Daya" value={`${Number(dbPower(ratioV).toFixed(2))} dB`} />
          <Out label="Tegangan/arus" value={`${Number(dbVoltage(ratioV).toFixed(2))} dB`} />
        </>}
      </Sec>

      <Sec title="Kode warna resistor">
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col text-sm">Gelang
            <select className="bg-card px-2 py-2" value={bands.length} onChange={(e) => setBands(Array.from({ length: Number(e.target.value) }, (_, i) => bands[i] ?? "merah"))}>
              <option value={3}>3 (2 angka + pengali)</option><option value={4}>4 (3 angka + pengali)</option>
            </select>
          </label>
          {bands.map((b, i) => (
            <label key={i} className="flex flex-col text-sm">{i === bands.length - 1 ? "Pengali" : `Angka ${i + 1}`}
              <select className="bg-card px-2 py-2" value={b} onChange={(e) => setBands(bands.map((x, j) => (j === i ? e.target.value : x)))}>
                {COLORS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          ))}
        </div>
        <Out label="Nilai" value={ohm === null ? "–" : format(ohm, "Ω")} />
        <p className="m-0 text-xs text-muted">Gelang toleransi (emas/perak) tidak dihitung.</p>
      </Sec>
    </div>
  );
}

export function UnitPanel() {
  const [val, setVal] = useState("4.7k");
  const [from, setFrom] = useState("Ω");
  const [to, setTo] = useState("Ω");
  const [target, setTarget] = useState("k");
  const x = parseValue(val);
  return (
    <section className={box}>
      <h2 className="font-display text-lg">Konversi awalan</h2>
      <div className="flex flex-wrap items-end gap-3">
        {field("Nilai", val, setVal)}
        <label className="flex flex-col text-sm">Satuan asal
          <select className="bg-card px-2 py-2" value={from} onChange={(e) => setFrom(e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
        </label>
        <label className="flex flex-col text-sm">Satuan tujuan
          <select className="bg-card px-2 py-2" value={to} onChange={(e) => setTo(e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
        </label>
        <label className="flex flex-col text-sm">Awalan tujuan
          <select className="bg-card px-2 py-2" value={target} onChange={(e) => setTarget(e.target.value)}>
            {Object.keys(PREFIX).map((p) => <option key={p} value={p}>{p || "(tanpa)"}</option>)}
          </select>
        </label>
      </div>
      {x === null && <p role="alert" className="m-0 text-danger">Tulis angka, boleh pakai awalan: 4.7k, 10m, 220µ.</p>}
      {x !== null && from !== to && <p role="alert" className="m-0 font-bold text-danger">Satuan tidak cocok: {from} tidak bisa diubah jadi {to}. Samakan satuan asal dan tujuan.</p>}
      {x !== null && from === to && (
        <>
          <Out label="Dalam awalan tujuan" value={`${Number((x / PREFIX[target]).toPrecision(6))} ${target}${to}`} />
          <Out label="Notasi teknik" value={format(x, to)} />
        </>
      )}
    </section>
  );
}
