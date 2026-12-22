import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "border-2 border-primary bg-primary text-white hover:bg-ink hover:border-ink",
        outline: "border-2 border-ink bg-transparent text-ink hover:bg-ink hover:text-white",
        white: "border-0 bg-white text-ink shadow-card hover:bg-soft",
        danger: "border-2 border-danger bg-transparent text-danger hover:bg-danger hover:text-white",
      },
      size: {
        sm: "h-10 rounded-full px-4 text-sm",
        md: "h-12 rounded-full px-6 text-[15px]",
        block: "h-14 rounded-btn px-6 text-lg w-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: Props) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
