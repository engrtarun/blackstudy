import Link from "next/link";
import { cn } from "@/lib/utils";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-line pb-6">
      <div className="min-w-0 max-w-2xl">
        <p className="label text-muted">{eyebrow}</p>
        <h1 className="mt-2 font-serif text-3xl tracking-[-0.02em] text-paper md:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">{description}</p>
        ) : null}
        {meta ? <div className="mt-3">{meta}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

const noticeTones = {
  success: "border-lime/30 bg-lime/5 text-paper",
  warning: "border-[#6d4a25] bg-[#2b1f12] text-[#e7b37a]",
  danger: "border-[#6d3a30] bg-[#2a1714] text-[#f0c5ba]",
  info: "border-line bg-forest/40 text-paper",
} as const;

export function AdminNotice({
  tone = "info",
  title,
  children,
}: {
  tone?: keyof typeof noticeTones;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-sm border px-4 py-3 text-sm leading-6", noticeTones[tone])}>
      {title ? <p className="font-medium">{title}</p> : null}
      <div className={title ? "mt-1 text-muted" : undefined}>{children}</div>
    </div>
  );
}

export function AdminPanel({
  title,
  description,
  action,
  children,
  className,
  tone = "plain",
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  tone?: "plain" | "raised";
}) {
  return (
    <section
      className={cn(
        "rounded-sm border border-line",
        tone === "raised" ? "bg-forest/40" : "bg-transparent",
        className,
      )}
    >
      {title || description || action ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title ? <h2 className="text-sm font-medium text-paper">{title}</h2> : null}
            {description ? (
              <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">{description}</p>
            ) : null}
          </div>
          {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
        </div>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function AdminEmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="border-t border-line py-10">
      <p className="font-serif text-xl text-paper">{title}</p>
      {children ? <p className="mt-1 max-w-md text-sm leading-6 text-muted">{children}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function AdminFactGrid({
  items,
  className,
}: {
  items: { label: string; value: React.ReactNode; hint?: string }[];
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4", className)}>
      {items.map((item) => (
        <div key={item.label} className="bg-ink px-4 py-3.5">
          <dt className="label text-muted">{item.label}</dt>
          <dd className="mt-1.5 text-sm leading-5 text-paper">{item.value}</dd>
          {item.hint ? <dd className="mt-0.5 text-[0.7rem] leading-4 text-muted">{item.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** Title case for role enums; the database value is not a UI label. */
export function roleLabel(role: "member" | "trusted" | "banned"): string {
  if (role === "trusted") return "Trusted";
  if (role === "banned") return "Banned";
  return "Member";
}

/**
 * Underline tabs. One shape for every filtered admin list, so switching pages
 * never means relearning where the filters live.
 */
export function AdminTabs({
  items,
  className,
}: {
  items: { href: string; label: string; active: boolean; count?: number }[];
  className?: string;
}) {
  return (
    <nav
      aria-label="Filter"
      className={cn("-mx-1 flex max-w-full gap-1 overflow-x-auto px-1", className)}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "shrink-0 border-b-2 px-2.5 py-2 text-xs transition-colors",
            item.active
              ? "border-lime text-lime"
              : "border-transparent text-muted hover:text-paper",
          )}
        >
          {item.label}
          {typeof item.count === "number" ? (
            <span className="ml-1.5 font-mono text-[0.7rem] text-muted">{item.count}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
