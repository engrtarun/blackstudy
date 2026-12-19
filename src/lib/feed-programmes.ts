import { CBSE_CLASS10_SUBJECT_ROUTES, CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { CBSE_PROGRAMME, CLASS10_PROGRAMME } from "@/lib/courses";
import { programmeCoverFor } from "@/lib/programme-covers";
import type { ProgrammeSummary } from "@/db/catalog-queries";

export type MergedProgrammeCard = {
  slug: string;
  name: string;
  subjectCount: number;
  resourceCount: number;
  universities: string[];
  coverImage?: string;
};

/**
 * Merges curated CBSE Class 12 & 10 with every live D1 programme so any new
 * programme added in the database automatically appears on /feed and
 * /feed/programmes with its editorial cover when available.
 */
export function mergeAllProgrammes(dbProgrammes: ProgrammeSummary[]): MergedProgrammeCard[] {
  const class10Db = dbProgrammes.find((item) => item.slug === CLASS10_PROGRAMME.slug);
  const class12Db = dbProgrammes.find((item) => item.slug === CBSE_PROGRAMME.slug);

  const cards: MergedProgrammeCard[] = [];

  for (const dbItem of dbProgrammes) {
    if (dbItem.slug === CBSE_PROGRAMME.slug || dbItem.slug === CLASS10_PROGRAMME.slug) continue;
    cards.push({
      slug: dbItem.slug,
      name: dbItem.name,
      subjectCount: dbItem.subjectCount,
      resourceCount: dbItem.resourceCount,
      universities: dbItem.universities,
      coverImage: programmeCoverFor(dbItem.slug),
    });
  }

  cards.push({
    slug: CBSE_PROGRAMME.slug,
    name: CBSE_PROGRAMME.shortName,
    subjectCount: Math.max(CBSE_SUBJECT_ROUTES.length, class12Db?.subjectCount ?? 0),
    resourceCount: class12Db?.resourceCount ?? 0,
    universities: class12Db?.universities.length ? class12Db.universities : ["CBSE"],
    coverImage: programmeCoverFor(CBSE_PROGRAMME.slug),
  });

  cards.push({
    slug: CLASS10_PROGRAMME.slug,
    name: CLASS10_PROGRAMME.shortName,
    subjectCount: Math.max(CBSE_CLASS10_SUBJECT_ROUTES.length, class10Db?.subjectCount ?? 0),
    resourceCount: class10Db?.resourceCount ?? 0,
    universities: class10Db?.universities.length ? class10Db.universities : ["CBSE"],
    coverImage: programmeCoverFor(CLASS10_PROGRAMME.slug),
  });

  return cards;
}
