"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Dasbor" },
  { href: "/tryouts", label: "Tryout" },
  { href: "/latihan", label: "Latihan" },
  { href: "/ulang", label: "Ulangi" },
  { href: "/belajar", label: "Belajar" },
  { href: "/cari", label: "Cari" },
  { href: "/chat", label: "Stella" },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigasi utama" className="flex flex-wrap gap-x-9 gap-y-3 text-lg font-semibold">
      {LINKS.map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn("border-b-[3px] pb-1.5 no-underline", active ? "border-ink text-ink" : "border-transparent text-primary hover:text-ink")}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
