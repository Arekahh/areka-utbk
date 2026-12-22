"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Alert, Field, Input } from "@/components/ui/field";
import { saveAiSettings, type AiSettingsState } from "./actions";

const LABEL = { gemini: "Google Gemini", openai: "OpenAI" } as const;
/** Contoh saja. Nama model berganti cepat, jadi bukan default tersembunyi: pengguna memilih sendiri dan mengecek dokumentasi penyedia. */
const EXAMPLES = { gemini: ["gemini-3.6-flash", "gemini-3.5-flash-lite"], openai: ["gpt-6.1-terra", "gpt-6-luna"] } as const;

export function AiSettingsForm({
  provider,
  model,
  keys,
}: {
  provider: "gemini" | "openai";
  model: string;
  keys: Record<"gemini" | "openai", boolean>;
}) {
  const [state, action, pending] = useActionState<AiSettingsState, FormData>(saveAiSettings, {});
  const v = state.values ?? { provider, model };

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.saved && <Alert tone="success">Pengaturan tersimpan.</Alert>}

      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="mb-1 text-sm font-semibold text-ink">Penyedia AI</legend>
        {(["gemini", "openai"] as const).map((p) => (
          <label key={p} className="flex cursor-pointer items-center justify-between gap-4 rounded-pill border-2 border-line bg-white px-5 py-4 has-checked:border-primary">
            <span className="flex items-center gap-3">
              <input type="radio" name="provider" value={p} defaultChecked={v.provider === p} className="size-4 accent-primary" />
              <span className="font-semibold text-ink">{LABEL[p]}</span>
            </span>
            <span className={keys[p] ? "text-sm font-semibold text-ink" : "text-sm text-muted"}>
              {keys[p] ? "Kunci API terpasang" : "Kunci API belum diisi"}
            </span>
          </label>
        ))}
      </fieldset>

      <Field
        label="Nama model"
        htmlFor="model"
        hint={`Salin persis dari dokumentasi penyedia, karena nama model sering berganti. Contoh saat ini: ${EXAMPLES.gemini.join(", ")} (Gemini); ${EXAMPLES.openai.join(", ")} (OpenAI). Model harus menerima gambar.`}
      >
        <Input id="model" name="model" required maxLength={100} defaultValue={v.model} autoComplete="off" spellCheck={false} />
      </Field>

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Menyimpan…" : "Simpan pengaturan"}
      </Button>
    </form>
  );
}
