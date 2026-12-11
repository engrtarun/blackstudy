// Cover art for subjects that have one. The rest get a typographic cover, so a
// row keeps the same rhythm without borrowing an unrelated photo.
export const subjectCovers: Record<string, string> = {
  "probability-statistics": "/subjects/probability-and-statistics.jpg",
  dbms: "/subjects/dbms.jpg",
  "python-programming": "/subjects/python-programming.jpg",
  "data-analytics-using-spreadsheet": "/subjects/data-analytics-using-spreadsheet.jpg",
  "software-engineering": "/subjects/software-engineering.jpg",
  "class-10-cbse-maths": "/subjects/class-10-maths.jpg",
  "class-10-cbse-hindi": "/subjects/class-10-hindi.jpg",
  "class-10-cbse-english": "/subjects/class-10-english.jpg",
};

export function subjectCoverFor(slug: string | null | undefined): string | undefined {
  return slug ? subjectCovers[slug] : undefined;
}
