import { cn } from "@/lib/utils";

const inputClass =
  "h-12 w-full rounded-btn border-2 border-line bg-white px-4 text-[15px] text-text placeholder:text-muted/70 focus:border-primary";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputClass, "h-auto min-h-24 py-3", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  flag,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  /** Peringatan dari ekstraksi AI: nilai ini kurang pasti dan perlu dicek pengguna. Selalu berupa teks, bukan hanya warna. */
  flag?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {flag && !error && (
        <p className="m-0 flex items-start gap-1.5 text-xs text-ink">
          <span className="mt-px shrink-0 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">PERIKSA</span>
          <span>{flag}</span>
        </p>
      )}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Alert({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-danger bg-white text-danger",
    success: "border-mid bg-soft text-ink",
    info: "border-line bg-white text-text",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-pill border-2 px-5 py-3 text-sm font-semibold", styles)}>
      {children}
    </div>
  );
}
