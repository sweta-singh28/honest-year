import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Strength } from "@/lib/types";

const BUTTON_STYLES = {
  primary: "bg-accent text-on-accent hover:opacity-90",
  secondary: "border border-muted bg-surface text-ink hover:bg-sunken",
  quiet: "text-accent underline underline-offset-4 hover:no-underline",
} as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON_STYLES;
  isBusy?: boolean;
}

export function Button({ variant = "primary", isBusy = false, disabled, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || isBusy}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_STYLES[variant]}`}
    >
      {isBusy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function SectionIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-6 max-w-2xl">
      <h2 id="step-title" tabIndex={-1} className="text-3xl font-bold tracking-tight outline-none sm:text-4xl">
        {title}
      </h2>
      <p className="mt-3 text-lg text-muted">{children}</p>
    </div>
  );
}

export function ErrorMessage({ children }: { children: string | null }) {
  return (
    <div role="alert">
      {children && <p className="mt-3 rounded-md border border-danger px-3 py-2 text-danger">{children}</p>}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="rounded-md bg-warn-soft px-4 py-3 text-warn">{children}</div>;
}

/** Announces long waits to everyone, including people using a screen reader. */
export function Progress({ isActive, children }: { isActive: boolean; children: string }) {
  return (
    <p role="status" className="mt-3 text-muted">
      {isActive ? children : ""}
    </p>
  );
}

const STRENGTH_LABELS: Record<Strength, { dots: string; label: string }> = {
  strong: { dots: "●●●", label: "Strong evidence" },
  moderate: { dots: "●●○", label: "Moderate evidence" },
  thin: { dots: "●○○", label: "Thin evidence" },
};

export function StrengthBadge({ strength, reason }: { strength: Strength; reason: string }) {
  const { dots, label } = STRENGTH_LABELS[strength];
  return (
    <p className={`text-sm ${strength === "thin" ? "text-warn" : "text-muted"}`}>
      <span aria-hidden className="mr-2 tracking-widest">
        {dots}
      </span>
      <span className="font-semibold">{label}</span>: {reason}
    </p>
  );
}
