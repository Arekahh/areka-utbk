import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { ModeToggle } from "@/components/mode-toggle";
import { NavLinks } from "@/components/nav-links";
import { Button, buttonVariants } from "@/components/ui/button";

export function AppHeader({ user }: { user: { email: string; name: string } | null }) {
  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        {user ? (
          <details className="group relative">
            <summary
              aria-label="Menu profil"
              className="grid size-14 cursor-pointer list-none place-items-center rounded-btn bg-muted text-xl font-bold text-white [&::-webkit-details-marker]:hidden"
            >
              {initial}
            </summary>
            <div className="absolute top-16 left-0 z-20 flex w-64 flex-col gap-3 rounded-pill bg-card p-4 shadow-hero">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-ink">{user.name}</div>
                <div className="truncate text-xs text-muted">{user.email}</div>
              </div>
              <form action={signOut}>
                <Button type="submit" variant="outline" size="sm" className="w-full">
                  Keluar
                </Button>
              </form>
            </div>
          </details>
        ) : null}
      </div>

      {user ? <NavLinks /> : <span className="text-lg font-semibold text-ink">Pratinjau</span>}

      <div className="flex flex-wrap gap-3">
        {user ? (
          <>
            <ModeToggle />
            <Link href="/settings" className={buttonVariants({ variant: "outline" })}>
              Pengaturan AI
            </Link>
            <Link href="/tryouts/upload" className={buttonVariants({ variant: "primary" })}>
              Unggah tryout
            </Link>
          </>
        ) : (
          <Link href="/login" className={buttonVariants({ variant: "primary" })}>
            Masuk
          </Link>
        )}
      </div>
    </header>
  );
}
