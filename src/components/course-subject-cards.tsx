"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/reveal";
import { useCourseSelection } from "@/lib/course-selection";

export type HomeSubjectCard = {
  id: string;
  href: string;
  label: string;
  name: string;
  description: string;
  footer: string;
  /** Typographic cover fallback when there is no image. */
  initials: string;
  cover?: string;
  badge?: { tone: "neutral" | "lime"; text: string };
};

/**
 * The home subject cards: one set per course, BCA by default. The set follows
 * the stored choice, and a change remounts the list so it steps in with one
 * rise — one animation for the section, not one per card.
 */
export function CourseSubjectCards({
  cardsByCourse,
  defaultCourse = "bca",
}: {
  cardsByCourse: Record<string, HomeSubjectCard[]>;
  defaultCourse?: string;
}) {
  const selected = useCourseSelection();
  const active = selected ?? defaultCourse;
  const fallbackCards =
    cardsByCourse[defaultCourse] ?? cardsByCourse.bca ?? Object.values(cardsByCourse)[0] ?? [];
  const cards =
    cardsByCourse[active] && cardsByCourse[active].length > 0
      ? cardsByCourse[active]
      : fallbackCards;

  return (
    <>
      <ul
        key={active}
        className="course-list mt-10 grid gap-6 md:grid-cols-3 lg:grid-cols-5"
      >
        {cards.map((card, index) => (
          <Reveal
            as="li"
            key={card.id}
            delay={index * 70}
            className="group relative overflow-hidden rounded-lg border border-line bg-ink transition-colors duration-200 hover:border-lime/50"
          >
            <Link href={card.href} className="flex h-full flex-col">
              <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-line bg-forest">
                {card.cover ? (
                  <Image
                    src={card.cover}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 220px, (min-width: 768px) 33vw, 90vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                ) : (
                  <div className="dot-grid flex size-full items-end p-4">
                    <span
                      aria-hidden
                      className="font-serif text-4xl leading-none tracking-[-0.02em] text-paper"
                    >
                      {card.initials}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="label text-muted">{card.label}</span>
                  {card.badge ? <Badge tone={card.badge.tone}>{card.badge.text}</Badge> : null}
                </div>
                <h3 className="mt-2 font-serif text-xl leading-snug text-paper transition-colors group-hover:text-lime">
                  {card.name}
                </h3>
                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">
                  {card.description}
                </p>
                <div className="mt-auto flex items-center justify-between pt-6 text-sm text-muted">
                  <span>{card.footer}</span>
                  <ArrowRight
                    className="size-3.5 text-line transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </div>
              </div>
            </Link>
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-lime transition-transform duration-300 group-hover:scale-x-100"
            />
          </Reveal>
        ))}
      </ul>

      {cards.length === 0 ? (
        <p className="mt-8 border-t border-line pt-6 text-base text-muted">
          No subjects here yet. Check back after the next update.
        </p>
      ) : null}
    </>
  );
}
