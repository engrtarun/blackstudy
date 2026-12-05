export type NavItem = {
  href: string;
  label: string;
  exact?: boolean;
  hint?: string;
};

export const catalogNav: NavItem[] = [
  { href: "/", label: "Home", exact: true },
  { href: "/exams", label: "Exam dates" },
  { href: "/library", label: "Library" },
  { href: "/notes", label: "Notes" },
  { href: "/papers", label: "Papers" },
  { href: "/videos", label: "Videos" },
  { href: "/resources", label: "Books" },
];

export const communityNav: NavItem[] = [
  { href: "/subjects", label: "Subjects" },
  { href: "/reviews", label: "Reviews" },
  { href: "/bookmarks", label: "Saved" },
  { href: "/contribute", label: "Share a link" },
];

export const projectNav: NavItem[] = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export const semesterLinks = [1, 2, 3, 4, 5, 6] as const;

export function sectionLabel(pathname: string) {
  const match = [...catalogNav, ...communityNav, ...projectNav]
    .filter((item) => (item.exact ? pathname === item.href : pathname.startsWith(item.href)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (pathname.startsWith("/admin")) return "Admin";
  if (pathname.startsWith("/cbse")) return "Class 12";
  if (pathname.startsWith("/library/")) return "Resource";
  if (pathname.startsWith("/subjects/")) return "Subject";
  return match?.label ?? "Library";
}
