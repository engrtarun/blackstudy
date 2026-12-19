"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  ClipboardCheck,
  Command,
  FileText,
  FolderPlus,
  Globe,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Plug,
  Plus,
  ScrollText,
  Search,
  Settings,
  Shield,
  Star,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { logoutAdmin } from "@/lib/actions/admin";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/utils";

type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  hint?: string;
};

type NavGroup = {
  label: string;
  items: NavLink[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Core",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true, hint: "Queues & health" },
      { href: "/admin/ops", label: "Ops console", icon: Activity, hint: "Runtime & tokens" },
      { href: "/admin/audit", label: "Audit ledger", icon: ScrollText, hint: "Privileged actions" },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/articles", label: "Articles", icon: FileText, hint: "Review & manage posts" },
      { href: "/admin/contributions", label: "Contributions", icon: Inbox, hint: "Reader submissions" },
      { href: "/admin/resources", label: "Resources", icon: FolderPlus, hint: "Notes, papers & videos" },
      { href: "/admin/subjects", label: "Subjects", icon: BookOpen, hint: "Syllabi & codes" },
      { href: "/admin/exams", label: "Exams", icon: ClipboardCheck, hint: "Sessions & papers" },
      { href: "/admin/feed", label: "Feed hero", icon: LayoutGrid, hint: "OTT hero & rows" },
    ],
  },
  {
    label: "Community",
    items: [
      { href: "/admin/users", label: "Users", icon: Users, hint: "Accounts & badges" },
      { href: "/admin/reviews", label: "Reviews", icon: Star, hint: "Moderation queue" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/access", label: "Access", icon: Shield, hint: "Operator switches" },
      { href: "/admin/integrations", label: "Integrations", icon: Plug, hint: "API & MCP hooks" },
      { href: "/admin/seo", label: "Search & SEO", icon: Globe, hint: "Sitemap & indexing" },
      { href: "/admin/settings", label: "Settings", icon: Settings, hint: "Site defaults" },
    ],
  },
];

const QUICK_ACTIONS: NavLink[] = [
  { href: "/admin/resources/new", label: "New resource", icon: Plus, hint: "Add note, paper or video" },
  { href: "/admin/subjects/new", label: "New subject", icon: Plus, hint: "Create syllabus subject" },
  { href: "/admin/exams/sessions/new", label: "New exam session", icon: Plus, hint: "Schedule date sheet" },
  { href: "/admin/exams/papers/new", label: "New exam paper", icon: Plus, hint: "Add paper slot" },
  { href: "/", label: "View live site", icon: ArrowUpRight, hint: "Open BlackStudy home" },
];

const ALL_COMMAND_ITEMS = [
  ...NAV_GROUPS.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.label })),
  ),
  ...QUICK_ACTIONS.map((item) => ({ ...item, group: "Quick actions" })),
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const currentTitle = useMemo(() => {
    for (const group of NAV_GROUPS) {
      const match = group.items.find((item) => isActive(item.href, item.exact));
      if (match) return match.label;
    }
    return "Admin";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const filteredCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_COMMAND_ITEMS;
    return ALL_COMMAND_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint ?? "").toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        setQuery("");
        setSelectedIndex(0);
      } else if (event.key === "Escape") {
        setPaletteOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (paletteOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [paletteOpen]);

  const runCommand = (href: string) => {
    setPaletteOpen(false);
    setDrawerOpen(false);
    setQuery("");
    router.push(href);
  };

  const renderNavGroups = (mobile = false) => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted/70">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(item.href, item.exact);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
                      mobile ? "min-h-11" : "h-8 text-[13px]",
                      active
                        ? "bg-white/10 font-medium text-paper"
                        : "text-muted hover:bg-white/[0.05] hover:text-paper",
                    )}
                  >
                    <Icon
                      className={cn("size-4 shrink-0", active ? "text-lime" : "text-muted")}
                      aria-hidden
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div data-theme-lock="dark" className="min-h-dvh bg-[#09090b] text-[#f1f0e8] lg:flex">
      {/* Desktop Fixed Sidebar */}
      <aside
        aria-label="Admin sidebar"
        className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[236px] lg:shrink-0 lg:flex-col lg:border-r lg:border-white/10 lg:bg-[#0c0d10]"
      >
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-white/10 px-4">
          <Link href="/admin" className="flex items-baseline gap-2">
            <Wordmark className="h-[18px] w-auto text-paper" decorative />
            <span className="sr-only">BlackStudy</span>
            <span className="rounded bg-lime/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-lime">
              1.5
            </span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 [scrollbar-color:rgba(255,255,255,0.14)_transparent] [scrollbar-width:thin]">{renderNavGroups(false)}</nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          <Link
            href="/"
            className="flex h-8 items-center justify-between rounded-lg px-2.5 text-xs text-muted hover:bg-white/[0.05] hover:text-paper"
          >
            <span>View site</span>
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
          <form action={logoutAdmin}>
            <button
              type="submit"
              className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-muted hover:bg-[#2a1714] hover:text-[#f0c5ba]"
            >
              <LogOut className="size-3.5" aria-hidden />
              <span>Log out</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Main Column */}
      <div className="min-w-0 flex-1">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-white/10 bg-[#09090b]/90 px-4 backdrop-blur-md md:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-paper hover:bg-white/10 lg:hidden"
            >
              <Menu className="size-4" aria-hidden />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="hidden font-mono text-muted sm:inline">Admin</span>
              <span className="hidden text-white/25 sm:inline">/</span>
              <span className="truncate text-sm font-medium text-paper">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedIndex(0);
                setPaletteOpen(true);
              }}
              aria-label="Search admin commands"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs text-muted transition-colors hover:border-white/25 hover:text-paper sm:w-56 sm:justify-between sm:px-3"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Jump to…</span>
              </span>
              <kbd className="hidden items-center gap-0.5 rounded border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-muted sm:inline-flex">
                <Command className="size-2.5" aria-hidden />K
              </kbd>
            </button>

            <Link
              href="/admin/resources/new"
              className="hidden h-9 items-center gap-1.5 rounded-lg bg-lime px-3 text-xs font-semibold text-ink transition-opacity hover:opacity-90 sm:inline-flex"
            >
              <Plus className="size-3.5" aria-hidden />
              Add
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-8 lg:px-8">
          {children}
        </main>
      </div>

      {/* Mobile Slide-over Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div className="relative flex h-full w-[min(84vw,290px)] flex-col border-r border-white/10 bg-[#0c0d10]">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-baseline gap-2">
                <Wordmark className="h-[18px] w-auto text-paper" decorative />
                <span className="rounded bg-lime/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-lime">
                  1.5
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-white/10 hover:text-paper"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">{renderNavGroups(true)}</nav>
            <div className="space-y-1 border-t border-white/10 p-3">
              <Link
                href="/"
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-10 items-center justify-between rounded-lg px-2.5 text-sm text-muted hover:bg-white/[0.05] hover:text-paper"
              >
                <span>View site</span>
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
              <form action={logoutAdmin}>
                <button
                  type="submit"
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-muted hover:bg-[#2a1714] hover:text-[#f0c5ba]"
                >
                  <LogOut className="size-4" aria-hidden />
                  <span>Log out</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {/* Global Cmd/Ctrl+K Command Palette */}
      {paletteOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Admin command palette"
        >
          <button
            type="button"
            aria-label="Close search"
            onClick={() => setPaletteOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div className="relative w-full max-w-lg overflow-hidden rounded-xl border border-white/15 bg-[#121316] shadow-2xl">
            <div className="flex items-center gap-2.5 border-b border-white/10 px-4">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelectedIndex((i) => Math.min(i + 1, Math.max(0, filteredCommands.length - 1)));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelectedIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter" && filteredCommands[selectedIndex]) {
                    e.preventDefault();
                    runCommand(filteredCommands[selectedIndex].href);
                  }
                }}
                placeholder="Jump to page or action…"
                className="h-12 w-full bg-transparent text-sm text-paper outline-none placeholder:text-muted"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] text-muted"
              >
                ESC
              </button>
            </div>

            <ul className="max-h-80 overflow-y-auto p-2">
              {filteredCommands.length === 0 ? (
                <li className="px-3 py-8 text-center text-xs text-muted">
                  No matching admin page.
                </li>
              ) : (
                filteredCommands.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <li key={`${item.group}-${item.href}`}>
                      <button
                        type="button"
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={() => runCommand(item.href)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                          active ? "bg-white/10 text-paper" : "text-muted hover:text-paper",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={cn("size-4 shrink-0", active ? "text-lime" : "text-muted")}
                            aria-hidden
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{item.label}</span>
                            {item.hint ? (
                              <span className="block truncate text-[11px] text-muted">
                                {item.hint}
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-muted/70">
                          {item.group}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
