export type NavItem = {
  href: string;
  label: string;
  exact?: boolean;
  hint?: string;
};

export const catalogNav: NavItem[] = [
  { href: "/", label: "Home", exact: true },
  { href: "/feed", label: "Feed" },
  { href: "/exams", label: "Exam dates" },
  { href: "/calendar", label: "Calendar" },
  { href: "/library", label: "Library" },
  { href: "/articles", label: "Articles" },
  { href: "/notes", label: "Notes" },
  { href: "/papers", label: "Papers" },
  { href: "/videos", label: "Videos" },
  { href: "/resources", label: "Books" },
];

export const communityNav: NavItem[] = [
  { href: "/courses", label: "Courses" },
  { href: "/subjects", label: "Subjects" },
  { href: "/reviews", label: "Reviews" },
  { href: "/bookmarks", label: "Saved" },
  { href: "/contribute", label: "Share a link" },
];

export const projectNav: NavItem[] = [
  { href: "/about", label: "About" },
  { href: "/developer", label: "Developer" },
  { href: "/docs", label: "Docs" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export const semesterLinks = [1, 2, 3, 4, 5, 6] as const;

export function sectionLabel(pathname: string) {
  const match = [...catalogNav, ...communityNav, ...projectNav]
    .filter((item) => (item.exact ? pathname === item.href : pathname.startsWith(item.href)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (pathname.startsWith("/admin")) return "Admin";
  if (pathname.startsWith("/developer") || pathname.startsWith("/devloper")) return "Developer";
  if (pathname.startsWith("/docs")) return "Docs";
  if (pathname.startsWith("/api-docs")) return "API Docs";
  if (pathname.startsWith("/dashboard")) return "Dashboard";
  if (pathname.startsWith("/u/")) return "Profile";
  if (pathname.startsWith("/write")) return "Write";
  if (pathname.startsWith("/login")) return "Sign in";
  if (pathname.startsWith("/signup")) return "Sign up";
  if (pathname.startsWith("/articles")) return "Articles";
  if (pathname.startsWith("/cbse")) return "Class 12";
  if (pathname.startsWith("/library/")) return "Resource";
  if (pathname.startsWith("/subjects/")) return "Subject";
  return match?.label ?? "Library";
}
