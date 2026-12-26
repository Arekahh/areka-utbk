"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { buttonVariants } from "@/components/ui/button";

/** Tombol Kuliah/UTBK di header. Di halaman kuliah, tema biru dipasang di <html data-mode>. */
export function ModeToggle() {
  const path = usePathname();
  const kuliah = path.startsWith("/kuliah") || path.startsWith("/elektro");
  useEffect(() => {
    if (kuliah) document.documentElement.dataset.mode = "kuliah";
    else delete document.documentElement.dataset.mode;
  }, [kuliah]);
  return (
    <Link href={kuliah ? "/dashboard" : "/kuliah"} className={buttonVariants({ variant: "outline" })}>
      {kuliah ? "UTBK" : "Kuliah"}
    </Link>
  );
}
