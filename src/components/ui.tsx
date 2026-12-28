"use client";

import React from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Bespoke Kaval emblem: payday anchor pillar, sentinel chevron, and protected EMI core */
export function KavalMark({
  inverted = false,
  className,
}: {
  inverted?: boolean;
  className?: string;
}) {
  const bg = inverted ? "#ffffff" : "#0a0a0a";
  const fg = inverted ? "#0a0a0a" : "#ffffff";

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-9 w-9 shrink-0", className)}
      aria-hidden="true"
    >
      <rect
        width="48"
        height="48"
        rx="13"
        fill={bg}
        stroke={inverted ? "rgba(255,255,255,0.2)" : "#0a0a0a"}
        strokeWidth="1"
      />
      <rect x="11.2" y="11" width="5.6" height="26" rx="2.8" fill={fg} />
      <path
        d="M33.7 13.8L23.4 23.2C22.9 23.6 22.9 24.4 23.4 24.8L33.7 34.2"
        stroke={fg}
        strokeWidth="5.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="33.9" cy="24" r="3.15" fill={fg} />
    </svg>
  );
}

/** Minimalist geometric Kaval brand mark and wordmark in monochrome */
export function BrandMark({
  inverted = false,
  size = "md",
  showSubtitle = false,
}: {
  inverted?: boolean;
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}) {
  const box =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const text =
    size === "sm" ? "text-xl" : size === "lg" ? "text-3xl" : "text-2xl";

  return (
    <div className="inline-flex items-center gap-2.5">
      <KavalMark inverted={inverted} className={box} />
      <div className="leading-none">
        <p
          className={cn(
            "font-display tracking-tight leading-none",
            text,
            inverted ? "text-white" : "text-neutral-950"
          )}
        >
          Kaval
        </p>
        {showSubtitle && (
          <p
            className={cn(
              "mt-0.5 text-[10px] font-medium uppercase tracking-[0.18em]",
              inverted ? "text-neutral-400" : "text-neutral-500"
            )}
          >
            Salary Vault
          </p>
        )}
      </div>
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-neutral-200/90 bg-white transition-colors",
        className
      )}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline" | "inverse";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-neutral-950 text-white hover:bg-neutral-800 border border-neutral-950",
    inverse:
      "bg-white text-neutral-950 hover:bg-neutral-100 border border-white",
    secondary:
      "bg-neutral-100 text-neutral-950 hover:bg-neutral-200 border border-neutral-200",
    outline:
      "border border-neutral-300 bg-white text-neutral-900 hover:border-neutral-950 hover:bg-neutral-50",
    ghost:
      "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 border border-transparent",
    danger:
      "bg-neutral-950 text-white hover:bg-neutral-800 border border-neutral-950 ring-1 ring-inset ring-white/15",
  };

  const sizes = {
    sm: "h-9 px-3 text-xs font-semibold rounded-xl gap-1.5",
    md: "h-11 px-4 text-sm font-semibold rounded-xl gap-2",
    lg: "h-12 px-5 text-sm font-semibold rounded-2xl gap-2",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-neutral-950 placeholder:text-neutral-400 transition-all focus:border-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-950/10 disabled:bg-neutral-100 disabled:text-neutral-500",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-neutral-950 transition-all focus:border-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-950/10 disabled:bg-neutral-100",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500",
        className
      )}
      {...props}
    >
      {children}
    </label>
  );
}

/**
 * Monochrome badge variants: communicate urgency and category via
 * fill polarity, stroke weight, and dashed vs solid outline.
 */
export function Badge({
  children,
  variant = "subtle",
  className,
}: {
  children: React.ReactNode;
  variant?:
    | "solid"
    | "outline"
    | "subtle"
    | "dashed"
    | "inverse"
    // Backward-compatible semantic aliases mapped cleanly into monochrome
    | "slate"
    | "teal"
    | "emerald"
    | "amber"
    | "rose"
    | "pink"
    | "blue";
  className?: string;
}) {
  const styles: Record<string, string> = {
    solid: "bg-neutral-950 text-white border border-neutral-950",
    inverse: "bg-white text-neutral-950 border border-white",
    outline: "bg-white text-neutral-950 border border-neutral-950",
    subtle: "bg-neutral-100 text-neutral-700 border border-neutral-200",
    dashed: "bg-white text-neutral-800 border border-dashed border-neutral-500",

    slate: "bg-neutral-100 text-neutral-700 border border-neutral-200",
    teal: "bg-neutral-900 text-white border border-neutral-900",
    emerald: "bg-white text-neutral-950 border border-neutral-950",
    amber: "bg-neutral-100 text-neutral-950 border border-neutral-400",
    rose: "bg-neutral-950 text-white border border-neutral-950",
    pink: "bg-white text-neutral-800 border border-dashed border-neutral-500",
    blue: "bg-neutral-100 text-neutral-900 border border-neutral-300",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
        styles[variant] ?? styles.subtle,
        className
      )}
    >
      {children}
    </span>
  );
}

/** Mobile-first bottom sheet modal (centered card on sm+ viewports) */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  if (!open) return null;

  const widths = {
    sm: "sm:max-w-md",
    md: "sm:max-w-lg",
    lg: "sm:max-w-2xl",
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={cn(
          "animate-sheet-up safe-area-pb max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] border border-neutral-200 bg-white px-5 pb-6 pt-3 shadow-2xl sm:rounded-2xl sm:p-6",
          widths[size]
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300 sm:hidden" />

        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl leading-tight tracking-tight text-neutral-950">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 transition-colors hover:border-neutral-950 hover:text-neutral-950 active:scale-95 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-200 bg-white text-neutral-950">
        {icon}
      </div>
      <h3 className="font-display text-xl tracking-tight text-neutral-950">
        {title}
      </h3>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-neutral-500">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageLoader({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="animate-rise space-y-4 py-2">
      <div className="h-7 w-48 animate-pulse rounded-lg bg-neutral-200/80" />
      <div className="h-4 w-64 animate-pulse rounded-lg bg-neutral-200/60" />
      <div className="grid gap-4 pt-2 lg:grid-cols-12">
        <div className="h-44 animate-pulse rounded-3xl bg-neutral-900/10 lg:col-span-7" />
        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          <div className="h-20 animate-pulse rounded-2xl bg-neutral-200/70" />
          <div className="h-20 animate-pulse rounded-2xl bg-neutral-200/70" />
          <div className="h-20 animate-pulse rounded-2xl bg-neutral-200/70" />
          <div className="h-20 animate-pulse rounded-2xl bg-neutral-200/70" />
        </div>
      </div>
      <div className="h-48 animate-pulse rounded-2xl bg-neutral-200/50" />
      <p className="text-center text-xs font-medium text-neutral-400">{label}</p>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="animate-rise mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-3xl leading-[1.05] tracking-tight text-neutral-950 sm:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-500 sm:text-sm">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {action}
        </div>
      )}
    </div>
  );
}

export function ProgressBar({
  pct,
  inverted = false,
  className,
}: {
  pct: number;
  color?: string;
  inverted?: boolean;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  const fill = inverted
    ? "bg-white"
    : pct >= 100
    ? "bg-neutral-950"
    : pct >= 75
    ? "bg-neutral-800"
    : "bg-neutral-900";

  return (
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full",
        inverted ? "bg-white/20" : "bg-neutral-200/90",
        className
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500 ease-out",
          fill
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
