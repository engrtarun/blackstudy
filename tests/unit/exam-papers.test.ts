import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { examDocuments } from "../../src/data/exams";
import { EXAM_PAPER_TEXT } from "../../src/data/exam-paper-text";
import {
  examDownloadPath,
  examPreviewPages,
  examPreviewPath,
} from "../../src/lib/exam-previews";

const dbmsExamDocuments = examDocuments.filter(
  (document) => document.paperCode === "0322302",
);

describe("DBMS exam documents", () => {
  test("paper and answer key are published as separate documents", () => {
    expect(dbmsExamDocuments.map((document) => document.kind)).toEqual([
      "question-paper",
      "answer-key",
    ]);

    for (const document of dbmsExamDocuments) {
      expect(document.paperCode).toBe("0322302");
      expect(document.href.startsWith("/exams/")).toBe(true);
      expect(EXAM_PAPER_TEXT[document.id]?.length).toBeGreaterThan(500);
    }

    expect(EXAM_PAPER_TEXT["bca-iii-dbms-2026"]).toContain("Course Code: 0322302");
    expect(EXAM_PAPER_TEXT["bca-iii-dbms-2026-answer-key"]).toContain("MODEL ANSWER KEY");
  });

  test("no PDF lives in public/ — the archive is the single copy", () => {
    // The site is a gateway, not a second storage: every pinned document is
    // served from blackstudy-pdfs through readArchivedExamPdf(). A PDF back
    // in public/ would silently recreate the duplication this replaced.
    for (const document of examDocuments) {
      expect(document.archivePath).toMatch(/^[a-z0-9][a-z0-9/_-]*\.pdf$/);
      expect(document.archivePath.startsWith("exams/") || document.archivePath.startsWith("subjects/")).toBe(true);
      expect(document.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(document.bytes).toBeGreaterThan(0);
      const onDisk = new URL(`../../public${document.href}`, import.meta.url);
      expect(() => readFileSync(onDisk)).toThrow();
    }
  });

  test("archive copies on disk match the recorded size and sha256", () => {
    // Verifies the blackstudy-pdfs clone when it sits beside this repo (the
    // local layout). CI has no clone, so the byte check there happens in the
    // e2e suite against the live gateway instead of against a file path.
    const clone = new URL("../../blackstudy-cdn/blackstudy-pdfs/", import.meta.url);
    let checked = 0;
    for (const document of examDocuments) {
      let file: Buffer;
      try {
        file = readFileSync(new URL(document.archivePath, clone));
      } catch {
        continue;
      }
      expect(file.byteLength).toBe(document.bytes);
      expect(createHash("sha256").update(file).digest("hex")).toBe(document.sha256);
      checked += 1;
    }
    if (existsSync(clone)) expect(checked).toBe(examDocuments.length);
  });

  test("every page has a PNG and JPG preview, plus an attachment route", () => {
    for (const document of dbmsExamDocuments) {
      expect(document.previews).toBe(true);
      const previews = examPreviewPages(document);
      expect(previews.length).toBe(document.pages);

      for (const preview of previews) {
        expect(preview.png).toBe(`/exams/previews/${document.id}/page-${String(preview.page).padStart(2, "0")}.png`);
        expect(preview.jpg).toBe(`/exams/previews/${document.id}/page-${String(preview.page).padStart(2, "0")}.jpg`);

        const png = readFileSync(new URL(`../../public${preview.png}`, import.meta.url));
        const jpg = readFileSync(new URL(`../../public${preview.jpg}`, import.meta.url));
        expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
        expect(Array.from(jpg.subarray(0, 3))).toEqual([0xff, 0xd8, 0xff]);
      }

      expect(examDownloadPath(document)).toBe(`/api/download/${document.href.split("/").pop()}`);
      expect(examPreviewPath(document, 0, "png")).toBeNull();
      expect(examPreviewPath(document, document.pages + 1, "png")).toBeNull();
    }
  });
});
