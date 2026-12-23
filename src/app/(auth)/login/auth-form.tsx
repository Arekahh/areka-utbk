"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Alert, Field, Input } from "@/components/ui/field";
import { signIn, signUp, type AuthState } from "../actions";

export function AuthForm({ mode }: { mode: "masuk" | "daftar" }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "masuk" ? signIn : signUp, {});

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.info && <Alert tone="success">{state.info}</Alert>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </Field>
      <Field label="Kata sandi" htmlFor="password" hint={mode === "daftar" ? "Minimal 8 karakter." : undefined}>
        <Input id="password" name="password" type="password" autoComplete={mode === "masuk" ? "current-password" : "new-password"} required />
      </Field>
      <Button type="submit" disabled={pending} className="mt-2">
        {pending ? "Memproses…" : mode === "masuk" ? "Masuk" : "Daftar"}
      </Button>
    </form>
  );
}
