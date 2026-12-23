"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { deleteTryout, type DeleteState } from "./actions";

export function DeleteTryoutButton({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteTryout, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`Hapus tryout "${title}"? Skor subtesnya ikut terhapus dan tidak bisa dikembalikan.`)) e.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="danger" size="sm" disabled={pending} aria-label={`Hapus ${title}`}>
        {pending ? "Menghapus…" : "Hapus"}
      </Button>
      {state.error && (
        <span role="alert" className="text-xs font-semibold text-danger">
          {state.error}
        </span>
      )}
    </form>
  );
}
