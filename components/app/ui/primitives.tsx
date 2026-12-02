import type { ComponentType, ReactNode, SVGProps } from "react";
import Link from "next/link";
import { Info, Lock } from "lucide-react";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

// The three button looks of /app. Classes rather than a component, so a Link and a button can share them.
const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cielo disabled:cursor-not-allowed disabled:opacity-55";
export const buttonClass = {
  primary: `${BASE} bg-oro text-marino hover:bg-oro-oscuro`,
  secondary: `${BASE} border border-marino/15 bg-white text-marino hover:border-marino/30 hover:bg-marino/[0.03]`,
  danger: `${BASE} border border-rojo/40 bg-white text-rojo hover:bg-rojo/5`,
  ghost: `${BASE} text-marino/75 hover:bg-marino/[0.05] hover:text-marino`,
} as const;

export function PageHeader({
  title, description, actions, eyebrow,
}: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-sm font-medium text-marino/65">{eyebrow}</p>}
        <h1 className="font-heading text-[28px] font-medium leading-tight tracking-[-0.01em] sm:text-[34px]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-marino/75">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({
  title, description, actions, sample, children, className = "", as: Tag = "section",
}: {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Marks the card as fed by sample data: every such block says so (spec 2026-10-29 §3). */
  sample?: boolean | "illustrative";
  children?: ReactNode;
  className?: string;
  as?: "section" | "article" | "div";
}) {
  return (
    <Tag className={`rounded-3xl border border-marino/[0.08] bg-white p-5 sm:p-6 ${className}`}>
      {(title || actions || sample) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {title && <h2 className="font-heading text-lg font-medium leading-snug">{title}</h2>}
            {description && <p className="mt-1 max-w-2xl text-sm text-marino/70">{description}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {sample && <SampleBadge illustrative={sample === "illustrative"} />}
            {actions}
          </div>
        </div>
      )}
      {children}
    </Tag>
  );
}

/**
 * The figures of a page as one panel: each StatCard is a cell, and the hairlines between them are the grid's gap showing
 * the panel's tint. `className` carries the grid's columns.
 */
export function StatGrid({ label, className = "", children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className={`grid gap-px overflow-hidden rounded-3xl border border-marino/[0.08] bg-marino/[0.08] ${className}`}
    >
      {children}
    </section>
  );
}

/** One figure of a StatGrid: a label, the number and what it compares to. */
export function StatCard({
  label, value, hint, icon: IconCmp, sample = true, href,
}: { label: string; value: ReactNode; hint?: ReactNode; icon: Icon; sample?: boolean; href?: string }) {
  const body = (
    <>
      {/* The label is the cell's own child and the sample mark sits apart: in the corner, or under the hint on a phone, so
          the figures of a row stay level. */}
      {sample && (
        <span className="order-last mt-3 block sm:absolute sm:right-6 sm:top-6 sm:mt-0">
          <SampleBadge />
        </span>
      )}
      <p className={`flex items-center gap-2 text-sm text-marino/75 ${sample ? "sm:pr-24" : ""}`}>
        <IconCmp aria-hidden className="h-4 w-4 shrink-0 text-marino/65" />
        {label}
      </p>
      <p className="mt-4 font-heading text-2xl font-medium leading-none tabular-nums sm:text-[32px]">{value}</p>
      {hint && <p className="mt-2.5 text-xs text-marino/65">{hint}</p>}
    </>
  );
  const cls = "relative flex flex-col bg-white p-5 sm:p-6";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cielo`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "gold";
const TONE: Record<Tone, string> = {
  neutral: "bg-marino/[0.06] text-marino/80",
  info: "bg-cielo/20 text-marino",
  success: "bg-bruma text-marino",
  warning: "bg-oro/25 text-marino",
  danger: "bg-rojo/10 text-rojo",
  gold: "bg-oro text-marino",
};

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[tone]}`}>
      {children}
    </span>
  );
}

/** The label every block of sample data carries. */
export function SampleBadge({ illustrative = false }: { illustrative?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-marino/65">
      {/* A hollow ring: the figure next to it is drawn, not measured. */}
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full border-[1.5px] border-marino/45" />
      {illustrative ? "Sample data · Illustrative" : "Sample data"}
    </span>
  );
}

export function EmptyState({
  icon: IconCmp, title, description, action,
}: { icon: Icon; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-marino/[0.08] bg-white px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-bruma">
        <IconCmp aria-hidden className="h-5 w-5" />
      </span>
      <h2 className="mt-4 font-heading text-lg font-medium">{title}</h2>
      {description && <p className="mt-1 max-w-md text-sm text-marino/70">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/**
 * What a sample-data page shows to an organization that has not paid. The API stays the authority over real data;
 * this only keeps the preview from contradicting the paywall (spec 2026-10-29 §4). A role that cannot pay is told who
 * can instead (DN-11 §6.1); billing opens for every role, read-only but for the owner (D10).
 */
export function LockedState({ feature, canChoosePlan = true }: { feature: string; canChoosePlan?: boolean }) {
  return canChoosePlan ? (
    <EmptyState
      icon={Lock}
      title={`Choose a plan to unlock ${feature}`}
      description="Your organization's workspace opens once a plan is active."
      action={
        <Link href="/app/billing" className={buttonClass.primary}>
          See plans
        </Link>
      }
    />
  ) : (
    <EmptyState
      icon={Lock}
      title={`Only the owner can unlock ${feature}`}
      description="Your organization's workspace opens once the owner chooses a plan."
      action={
        <Link href="/app/billing" className={buttonClass.secondary}>
          See billing status
        </Link>
      }
    />
  );
}

/** The one line a read-only page shows at the top to say who can make the change (DN-11 §6.1). */
export function ReadOnlyNotice({ children }: { children: ReactNode }) {
  return (
    <p className="mb-6 flex items-start gap-3 rounded-2xl bg-bruma/70 px-4 py-3 text-sm leading-relaxed">
      <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-marino/75" />
      {children}
    </p>
  );
}

/** A labelled value in a definition grid. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-marino/65">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

export const inputClass =
  "mt-1.5 block w-full rounded-xl border border-marino/15 bg-white px-3 py-2 text-sm transition-colors hover:border-marino/30 focus-visible:outline-2 " +
  "focus-visible:outline-cielo disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed " +
  "aria-disabled:opacity-60";

export function initials(text: string): string {
  const words = text.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "")).toUpperCase();
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const dims = size === "sm" ? "h-7 w-7 text-[11px]" : "h-9 w-9 text-xs";
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-bruma font-semibold text-marino ${dims}`}>
      {initials(name)}
    </span>
  );
}

const DATE: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" };
export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", DATE);
