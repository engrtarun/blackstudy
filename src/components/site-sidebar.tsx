"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  CalendarDays,
  Check,
  Compass,
  FileText,
  GraduationCap,
  Home,
  LibraryBig,
  LogIn,
  LogOut,
  Menu,
  SquarePen,
} from "lucide-react";
import { useAuthUser } from "@/components/user-account-menu";
import { Wordmark } from "@/components/wordmark";
import { logoutUser } from "@/lib/actions/user-auth";
import { courses, resolveCourseLabel, type CourseId } from "@/lib/courses";
import { setCourse, useCourseSelection } from "@/lib/course-selection";
import {
  getBookmarksSnapshot,
  getServerShelfSnapshot,
  subscribeToShelf,
} from "@/lib/shelf";
import { cn, initials } from "@/lib/utils";

function BlackStudyMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-6 shrink-0 text-paper"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 5.5h6.5a3.5 3.5 0 0 1 3.5 3.5v11a2.75 2.75 0 0 0-2.75-2.75H2V5.5Z" />
      <path d="M22 5.5h-6.5A3.5 3.5 0 0 0 12 9v11a2.75 2.75 0 0 1 2.75-2.75H22V5.5Z" />
    </svg>
  );
}

const moreCatalog = [
  { href: "/notes", label: "Notes" },
  { href: "/papers", label: "Papers" },
  { href: "/videos", label: "Videos" },
  { href: "/resources", label: "Books" },
];

const moreCommunity = [
  { href: "/reviews", label: "Reviews" },
  { href: "/contribute", label: "Share a link" },
];

const moreProject = [
  { href: "/developer", label: "Developer" },
  { href: "/docs", label: "Docs" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export function SiteSidebar({ visible = true }: { visible?: boolean }) {
  const pathname = usePathname();
  const user = useAuthUser();
  const selectedCourse = useCourseSelection();
  const savedItems = useSyncExternalStore(
    subscribeToShelf,
    getBookmarksSnapshot,
    getServerShelfSnapshot,
  );
  const savedCount = savedItems.length;

  const [hovered, setHovered] = useState(false);
  const [focusedWithin, setFocusedWithin] = useState(false);
  const [courseOpen, setCourseOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const railRef = useRef<HTMLElement>(null);
  const pointerInteractedRef = useRef(false);
  const expanded = hovered || focusedWithin || courseOpen || moreOpen;
  const activeCourseLabel = resolveCourseLabel(selectedCourse);
  const activeCourse = selectedCourse
    ? { id: selectedCourse, label: activeCourseLabel ?? selectedCourse }
    : undefined;

  // Collapse floating overlay automatically after route changes so links never leave
  // the drawer covering the page heading.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setHovered(false);
      setFocusedWithin(false);
      setCourseOpen(false);
      setMoreOpen(false);
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  useEffect(() => {
    if (!courseOpen && !moreOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!railRef.current?.contains(event.target as Node)) {
        setCourseOpen(false);
        setMoreOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCourseOpen(false);
        setMoreOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [courseOpen, moreOpen]);

  if (!visible) return null;

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const closeMenus = () => {
    setCourseOpen(false);
    setMoreOpen(false);
  };

  const pickCourse = (id: CourseId | null) => {
    setCourse(id !== null && id === selectedCourse ? null : id);
    setCourseOpen(false);
  };

  const navItems = [
    { href: "/", label: "Home", icon: Home, exact: true },
    { href: "/articles", label: "Articles", icon: FileText },
    { href: "/library", label: "Library", icon: LibraryBig },
    { href: "/exams", label: "Exams", icon: CalendarDays },
    { href: "/subjects", label: "Subjects", icon: Compass },
  ];

  const savedActive = isActive("/bookmarks");
  const writeActive = isActive("/write");
  const profileActive = user ? isActive(`/u/${user.username}`) : isActive("/login");
  const unreadCount = user?.unreadNotifications ?? 0;

  return (
    <div className="hidden lg:block lg:w-[72px] lg:shrink-0">
      <aside
        ref={railRef}
        aria-label="Desktop navigation"
        onPointerDownCapture={() => {
          pointerInteractedRef.current = true;
        }}
        onKeyDownCapture={() => {
          pointerInteractedRef.current = false;
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={() => {
          if (!hovered) setHovered(true);
        }}
        onMouseLeave={() => {
          setHovered(false);
          if (!courseOpen && !moreOpen) setFocusedWithin(false);
        }}
        onFocusCapture={() => {
          if (!pointerInteractedRef.current) setFocusedWithin(true);
        }}
        onBlurCapture={(event) => {
          if (!railRef.current?.contains(event.relatedTarget as Node | null)) {
            setFocusedWithin(false);
          }
        }}
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-line transition-[width,background-color,box-shadow] duration-200 ease-out",
          expanded
            ? "w-[236px] bg-ink/95 backdrop-blur-md shadow-[18px_0_44px_-12px_rgba(0,0,0,0.8)]"
            : "w-[72px] bg-ink/95",
        )}
      >
        {/* Top brand mark */}
        <div className="flex h-14 shrink-0 items-center border-b border-line px-3">
          <Link
            href="/"
            onClick={closeMenus}
            aria-label="BlackStudy home"
            className="flex h-10 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-2 transition-colors hover:bg-card/70"
          >
            <BlackStudyMark />
            <span
              className={cn(
                "whitespace-nowrap text-paper transition-opacity duration-150",
                expanded ? "opacity-100" : "opacity-0",
              )}
            >
              <Wordmark className="block h-[20px] w-auto" decorative />
            </span>
          </Link>
        </div>

        {/* Core icon rail */}
        <nav aria-label="Desktop primary" className="flex flex-1 flex-col gap-1 px-3 py-4">
          {navItems.map((item) => {
            const active = isActive(item.href, item.exact);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMenus}
                aria-current={active ? "page" : undefined}
                title={!expanded ? item.label : undefined}
                className={cn(
                  "flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-3 text-sm transition-colors duration-150",
                  active
                    ? "bg-card font-semibold text-paper"
                    : "font-medium text-muted hover:bg-card/75 hover:text-paper",
                )}
              >
                <span className="relative flex size-6 shrink-0 items-center justify-center">
                  <Icon
                    className={cn("size-[21px]", active ? "text-lime" : "text-paper/85")}
                    strokeWidth={active ? 2.2 : 1.75}
                    aria-hidden
                  />
                </span>
                <span
                  className={cn(
                    "flex-1 whitespace-nowrap transition-opacity duration-150",
                    expanded ? "opacity-100" : "opacity-0",
                  )}
                >
                  {item.label}
                </span>
                {active && expanded ? (
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-lime" />
                ) : null}
              </Link>
            );
          })}

          {/* Course picker */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={courseOpen}
              onClick={() => {
                setMoreOpen(false);
                setCourseOpen((v) => !v);
              }}
              title={!expanded ? (activeCourse ? `Course: ${activeCourse.label}` : "Course") : undefined}
              className={cn(
                "flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-3 text-left text-sm transition-colors duration-150",
                courseOpen
                  ? "bg-card font-semibold text-paper"
                  : "font-medium text-muted hover:bg-card/75 hover:text-paper",
              )}
            >
              <span className="relative flex size-6 shrink-0 items-center justify-center">
                <GraduationCap
                  className={cn(
                    "size-[21px]",
                    activeCourse || courseOpen ? "text-lime" : "text-paper/85",
                  )}
                  strokeWidth={activeCourse ? 2.1 : 1.75}
                  aria-hidden
                />
                {activeCourse ? (
                  <span
                    aria-hidden
                    className="absolute -right-0.5 -top-0.5 size-2 rounded-full border border-ink bg-lime"
                  />
                ) : null}
              </span>
              <span
                className={cn(
                  "flex-1 truncate whitespace-nowrap transition-opacity duration-150",
                  expanded ? "opacity-100" : "opacity-0",
                )}
              >
                Course
              </span>
              {activeCourse && expanded ? (
                <span className="label shrink-0 rounded-sm border border-line bg-forest px-1.5 py-0.5 text-[0.65rem] text-lime">
                  {activeCourse.id === "cbse-12"
                    ? "12th"
                    : activeCourse.id === "cbse-10"
                      ? "10th"
                      : activeCourse.label}
                </span>
              ) : null}
            </button>

            {courseOpen ? (
              <div
                role="listbox"
                aria-label="Course"
                className="absolute left-[calc(100%+10px)] top-0 z-50 w-56 rounded-xl border border-line bg-forest/95 p-1.5 shadow-2xl backdrop-blur-md"
              >
                <p className="eyebrow px-3 py-1.5">Course focus</p>
                <button
                  type="button"
                  role="option"
                  aria-selected={selectedCourse === null}
                  onClick={() => pickCourse(null)}
                  className={cn(
                    "flex min-h-10 w-full items-center justify-between rounded-md px-3 text-left text-sm transition-colors hover:bg-card",
                    selectedCourse === null ? "text-lime" : "text-paper",
                  )}
                >
                  <span>All subjects</span>
                  {selectedCourse === null ? <Check className="size-4" aria-hidden /> : null}
                </button>
                {courses.map((course) => {
                  const soon = course.status === "soon";
                  const selected = selectedCourse === course.id;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      role="option"
                      disabled={soon}
                      aria-selected={selected}
                      onClick={() => pickCourse(course.id)}
                      className={cn(
                        "flex min-h-10 w-full items-center justify-between rounded-md px-3 text-left text-sm transition-colors",
                        soon
                          ? "cursor-not-allowed text-muted"
                          : cn("hover:bg-card", selected ? "text-lime" : "text-paper"),
                      )}
                    >
                      <span>{course.label}</span>
                      {selected ? <Check className="size-4" aria-hidden /> : null}
                      {soon ? <span className="label text-[0.65rem]">Soon</span> : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Saved */}
          <Link
            href="/bookmarks"
            onClick={closeMenus}
            aria-current={savedActive ? "page" : undefined}
            title={!expanded ? "Saved" : undefined}
            className={cn(
              "flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-3 text-sm transition-colors duration-150",
              savedActive
                ? "bg-card font-semibold text-paper"
                : "font-medium text-muted hover:bg-card/75 hover:text-paper",
            )}
          >
            <span className="relative flex size-6 shrink-0 items-center justify-center">
              <Bookmark
                className={cn("size-[21px]", savedActive ? "text-lime" : "text-paper/85")}
                strokeWidth={savedActive ? 2.2 : 1.75}
                aria-hidden
              />
              {savedCount > 0 ? (
                <span
                  aria-hidden
                  className="absolute -right-0.5 -top-0.5 size-2 rounded-full border border-ink bg-lime"
                />
              ) : null}
            </span>
            <span
              className={cn(
                "flex-1 whitespace-nowrap transition-opacity duration-150",
                expanded ? "opacity-100" : "opacity-0",
              )}
            >
              Saved
            </span>
            {savedCount > 0 && expanded ? (
              <span className="label shrink-0 text-lime">{savedCount}</span>
            ) : null}
          </Link>

          {/* Write / Create */}
          <Link
            href="/write"
            onClick={closeMenus}
            aria-current={writeActive ? "page" : undefined}
            title={!expanded ? "Write article" : undefined}
            className={cn(
              "flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-3 text-sm transition-colors duration-150",
              writeActive
                ? "bg-card font-semibold text-paper"
                : "font-medium text-muted hover:bg-card/75 hover:text-paper",
            )}
          >
            <span className="relative flex size-6 shrink-0 items-center justify-center">
              <SquarePen
                className={cn("size-[21px]", writeActive ? "text-lime" : "text-paper/85")}
                strokeWidth={writeActive ? 2.2 : 1.75}
                aria-hidden
              />
            </span>
            <span
              className={cn(
                "flex-1 whitespace-nowrap transition-opacity duration-150",
                expanded ? "opacity-100" : "opacity-0",
              )}
            >
              Write
            </span>
          </Link>

          {/* Bottom account + More menu */}
          <div className="mt-auto space-y-1 pt-2">
            {user ? (
              <Link
                href={`/u/${user.username}`}
                onClick={closeMenus}
                aria-current={profileActive ? "page" : undefined}
                title={!expanded ? `Profile (@${user.username})` : undefined}
                className={cn(
                  "flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-3 text-sm transition-colors duration-150",
                  profileActive
                    ? "bg-card font-semibold text-paper"
                    : "font-medium text-muted hover:bg-card/75 hover:text-paper",
                )}
              >
                <span className="relative flex size-6 shrink-0 items-center justify-center">
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className={cn(
                        "size-6 rounded-full object-cover border",
                        profileActive ? "border-lime" : "border-line",
                      )}
                    />
                  ) : (
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border bg-forest font-mono text-[0.65rem] text-lime",
                        profileActive ? "border-lime" : "border-line",
                      )}
                    >
                      {initials(user.name)}
                    </span>
                  )}
                  {unreadCount > 0 ? (
                    <span
                      aria-label={`${unreadCount} unread notifications`}
                      className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-ink bg-lime"
                    />
                  ) : null}
                </span>
                <span
                  className={cn(
                    "flex-1 truncate whitespace-nowrap transition-opacity duration-150",
                    expanded ? "opacity-100" : "opacity-0",
                  )}
                >
                  @{user.username}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={closeMenus}
                aria-current={profileActive ? "page" : undefined}
                title={!expanded ? "Sign in" : undefined}
                className={cn(
                  "flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-3 text-sm transition-colors duration-150",
                  profileActive
                    ? "bg-card font-semibold text-paper"
                    : "font-medium text-muted hover:bg-card/75 hover:text-paper",
                )}
              >
                <span className="relative flex size-6 shrink-0 items-center justify-center">
                  <LogIn
                    className={cn("size-[21px]", profileActive ? "text-lime" : "text-paper/85")}
                    strokeWidth={profileActive ? 2.2 : 1.75}
                    aria-hidden
                  />
                </span>
                <span
                  className={cn(
                    "flex-1 whitespace-nowrap transition-opacity duration-150",
                    expanded ? "opacity-100" : "opacity-0",
                  )}
                >
                  Sign in
                </span>
              </Link>
            )}

            {/* More popover button */}
            <div className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => {
                  setCourseOpen(false);
                  setMoreOpen((v) => !v);
                }}
                title={!expanded ? "More" : undefined}
                className={cn(
                  "flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg pl-3 pr-3 text-left text-sm transition-colors duration-150",
                  moreOpen
                    ? "bg-card font-semibold text-paper"
                    : "font-medium text-muted hover:bg-card/75 hover:text-paper",
                )}
              >
                <span className="relative flex size-6 shrink-0 items-center justify-center">
                  <Menu className="size-[21px] text-paper/85" strokeWidth={1.75} aria-hidden />
                </span>
                <span
                  className={cn(
                    "flex-1 whitespace-nowrap transition-opacity duration-150",
                    expanded ? "opacity-100" : "opacity-0",
                  )}
                >
                  More
                </span>
              </button>

              {moreOpen ? (
                <div
                  role="menu"
                  aria-label="More options"
                  className="absolute bottom-0 left-[calc(100%+10px)] z-50 w-60 rounded-xl border border-line bg-forest/95 p-2 shadow-2xl backdrop-blur-md"
                >
                  <p className="eyebrow px-2.5 py-1">Formats</p>
                  <div className="grid grid-cols-2 gap-1 pb-2">
                    {moreCatalog.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={closeMenus}
                        className={cn(
                          "rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-card",
                          isActive(item.href) ? "bg-card text-lime" : "text-paper",
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>

                  <div className="border-t border-line pt-2 pb-1">
                    {moreCommunity.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={closeMenus}
                        className={cn(
                          "block rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-card",
                          isActive(item.href) ? "bg-card text-lime" : "text-paper",
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>

                  {user ? (
                    <div className="border-t border-line pt-2 pb-1">
                      <Link
                        href={`/u/${user.username}?tab=alerts`}
                        role="menuitem"
                        onClick={closeMenus}
                        className="flex items-center justify-between rounded-md px-2.5 py-2 text-sm text-paper transition-colors hover:bg-card"
                      >
                        <span>Alerts</span>
                        {unreadCount > 0 ? (
                          <span className="label text-lime">{unreadCount}</span>
                        ) : null}
                      </Link>
                      <form action={logoutUser}>
                        <input
                          type="hidden"
                          name="next"
                          value={pathname === "/write" ? "/articles" : pathname}
                        />
                        <button
                          type="submit"
                          role="menuitem"
                          onClick={closeMenus}
                          className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm text-muted transition-colors hover:bg-card hover:text-paper"
                        >
                          <span>Sign out</span>
                          <LogOut className="size-3.5" aria-hidden />
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="border-t border-line pt-2 pb-1">
                      <Link
                        href="/signup"
                        role="menuitem"
                        onClick={closeMenus}
                        className="block rounded-md px-2.5 py-2 text-sm font-medium text-lime transition-colors hover:bg-card"
                      >
                        Create account
                      </Link>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-line px-2.5 pt-2 text-xs text-muted">
                    {moreProject.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={closeMenus}
                        className="py-1 transition-colors hover:text-paper"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </nav>
      </aside>
    </div>
  );
}
