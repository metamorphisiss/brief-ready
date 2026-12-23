import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "dark" | "outline" | "outline-dark" | "ghost";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  // watermelon fill with INK text (white on watermelon fails contrast)
  primary: "bg-watermelon text-ink hover:brightness-105 active:brightness-95",
  dark: "bg-ink text-on-dark hover:bg-ink-2",
  outline: "border border-ink/30 text-ink hover:bg-ink/5",
  "outline-dark": "border-[1.5px] border-on-dark/40 text-on-dark hover:bg-on-dark/10",
  ghost: "text-ink hover:bg-ink/5",
};

const sizes: Record<Size, string> = {
  sm: "min-h-9 px-4 text-[0.9375rem]",
  md: "min-h-11 px-6 text-base",
  lg: "min-h-[3.25rem] px-7 text-[1.0625rem]",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2.5 rounded-btn font-semibold whitespace-nowrap",
    "transition-[filter,background-color,transform] duration-150 ease-out active:translate-y-px",
    "disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    extra,
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

type LinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function ButtonLink({ variant, size, className, ...props }: LinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
