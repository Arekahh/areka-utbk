"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ScorePoint = { label: string; date: string; score: number };

export function ScoreChart({ points, average }: { points: ScorePoint[]; average: number }) {
  const scores = points.map((p) => p.score);
  const min = Math.floor((Math.min(...scores, average) - 20) / 10) * 10;
  const max = Math.ceil((Math.max(...scores, average) + 20) / 10) * 10;

  return (
    <div>
      <div className="h-64 w-full" role="img" aria-label={`Grafik garis skor total ${points.length} tryout. Rata-rata ${Math.round(average)}.`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 16, right: 24, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="#E3E9F2" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#283344", fontWeight: 600 }} axisLine={false} tickLine={false} />
            <YAxis domain={[min, max]} tick={{ fontSize: 12, fill: "#52627A" }} axisLine={false} tickLine={false} width={44} />
            <Tooltip
              cursor={{ stroke: "#9CB8D8" }}
              contentStyle={{ borderRadius: 16, border: "1px solid #E3E9F2", fontSize: 13 }}
              formatter={(v) => [String(v), "Skor"]}
              labelFormatter={(_, payload) => (payload?.[0]?.payload as ScorePoint | undefined)?.date ?? ""}
            />
            <Area type="monotone" dataKey="score" stroke="none" fill="#9CB8D8" fillOpacity={0.35} isAnimationActive={false} />
            <ReferenceLine
              y={average}
              stroke="#4F6A90"
              strokeDasharray="5 5"
              label={{ value: `Rata-rata ${Math.round(average)}`, position: "insideBottomRight", fill: "#4F6A90", fontSize: 12, fontWeight: 600 }}
            />
            <Line
              type="monotone"
              dataKey="score"
              stroke="#34445C"
              strokeWidth={3}
              dot={{ r: 5, fill: "#FFFFFF", stroke: "#34445C", strokeWidth: 2.5 }}
              activeDot={{ r: 7, fill: "#34445C" }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Skor total per tryout</caption>
        <thead>
          <tr>
            <th>Tryout</th>
            <th>Tanggal</th>
            <th>Skor</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={`${p.date}-${p.label}`}>
              <td>{p.label}</td>
              <td>{p.date}</td>
              <td>{p.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
