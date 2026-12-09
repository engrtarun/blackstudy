import examPaperText from "./exam-paper-text.json";

/**
 * Text extracted from the published exam PDFs, one key per document id.
 *
 * The PDFs stay the source of truth; this copy exists so an MCP client can
 * read a paper or answer key even when it cannot render an embedded PDF.
 * Regenerate it from the PDFs if they are ever replaced.
 */
export const EXAM_PAPER_TEXT = examPaperText as Record<string, string>;
