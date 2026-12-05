# BlackStudy copy rules

This is the voice sheet for every word on the site. If a sentence breaks a rule
here, the sentence is wrong, not the rule.

## Who reads this

BCA students in India, mostly on a phone, mostly between classes or the night
before a paper. English is often their second or third language. They give a new
page about three seconds before they scroll or leave.

They are not looking for a brand. They are looking for one thing: **the notes
for tomorrow's unit, without a login**.

## The three-second test

Before a visitor scrolls, the first screen must answer:

1. **What is this?** Notes, papers, videos and books.
2. **Who is it for?** BCA students, semester 1 to 6.
3. **What do I do?** Search, or pick a subject.
4. **What does it cost?** Nothing. No login.

If any of those needs a second read, the hero has failed.

## Rules

1. **One idea per sentence. 12 words or fewer on the first screen.**
   Long sentences are where weak readers leave.
2. **Put the noun first.** "Open the 2024 paper", not "The 2024 paper can be
   opened from here".
3. **Use the words students use.** notes, paper, unit, chapter, semester,
   syllabus, practical, viva. Not "resource", "entry", "artifact", "material".
4. **Name the constraint in four to six words.** "No login." "Links only."
   "Checked before it goes live."
5. **Explain the why in one line.** A student will not read a paragraph to find
   out whether a link is safe.
6. **No idioms, no wordplay, no literary headlines.** "The shelf your syllabus
   assumes you already have" fails. So does "kept honestly".
7. **No em dashes, no semicolons in UI copy.** Full stop. Start a new sentence.
8. **No marketing words.** seamless, effortless, unlock, elevate, empower,
   curated, robust, next-level. `skills/no-ai-slop` has the full list.
9. **Digits, not words.** 3 papers, not three papers.
10. **Indian English.** programme, organisation, normalisation, licence (noun).
11. **Every empty, error and success state says what happened and what to do
    next.** "No reviews yet. Be the first." beats "Nothing to display".
12. **Read it aloud.** If you run out of breath, cut it in two.

## Voice

Quiet, direct, honest. A senior student explaining where the good notes are, not
a startup selling a product. Short sentences. Concrete nouns. No hype.

## Before and after

| Before | After |
| --- | --- |
| The shelf your syllabus assumes you already have. | All your BCA study material, in one place. |
| A small library, kept honestly. | A study library, run by students. |
| What landed this week | New this week |
| Send something worth keeping. | Send a link that helped you. |
| What students actually said | What students say |
| The syllabus, mapped | All subjects, semester by semester. |
| Lectures worth the watch | Lectures that explain a unit in one sitting. |
| The problem is rarely scarcity; it is finding the one PDF. | The hard part is finding the PDF that matches your syllabus. |

## Words we use

| Use | Not |
| --- | --- |
| notes, papers, videos, books | resources, entries, material, artifacts |
| question paper | exam paper, past paper |
| unit, chapter | module, section |
| checked | curated, vetted, moderated (in public copy) |
| login | account, sign-in, profile |
| free | open, accessible |
| add a link | contribute, submit a resource |

## Where the copy lives

- Page titles, headings, intros: `src/app/(site)/**/page.tsx`
- Reusable section text: `src/components/ui/section.tsx`
- Navigation labels: `src/lib/nav.ts`
- Forms, hints and errors: `src/components/forms/*`
- Long-form pages (about, privacy, terms, security): `src/app/(site)/*`
- Database entries (titles, descriptions): `seed/seed.sql`. These are
  contributor content; do not rewrite a real title, do rewrite demo copy.

## Type, colour and motion

Copy is only half of readability. These are part of the same rule set.

- **Headings**: Source Serif 4, weight 400 or 500, tracking no tighter than
  `-0.02em`, line-height 1.05 or looser. Never `leading-[0.98]`.
- **Body**: IBM Plex Sans, 16px minimum on mobile, line-height 1.6 or more.
  List titles are sans, not serif. Serif is for page titles and quotes only.
- **Labels**: IBM Plex Mono only for real data: paper codes, dates, timers,
  counts, page numbers. Navigation, buttons and form labels use Plex Sans.
- **Colour**: `muted` is the lightest text allowed for anything readable. No
  `text-muted/50` or `/60`. Those fail contrast on a phone in daylight.
- **Motion**: no rotating text, no marquees, no auto-advancing copy faster than
  a person can read. One entrance animation per section. Respect
  `prefers-reduced-motion`.
