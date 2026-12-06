export type CodeTokenKind =
  | "plain"
  | "comment"
  | "string"
  | "keyword"
  | "number"
  | "type";

export type CodeToken = {
  kind: CodeTokenKind;
  text: string;
};

const KEYWORDS = new Set([
  "abstract",
  "and",
  "as",
  "async",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "create",
  "default",
  "def",
  "delete",
  "distinct",
  "do",
  "elif",
  "else",
  "enum",
  "except",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "from",
  "function",
  "group",
  "having",
  "if",
  "implements",
  "import",
  "in",
  "include",
  "inner",
  "insert",
  "interface",
  "into",
  "is",
  "join",
  "left",
  "let",
  "limit",
  "main",
  "new",
  "none",
  "not",
  "null",
  "nullptr",
  "or",
  "order",
  "pass",
  "private",
  "public",
  "raise",
  "return",
  "right",
  "select",
  "set",
  "sizeof",
  "static",
  "struct",
  "switch",
  "table",
  "true",
  "try",
  "type",
  "typeof",
  "union",
  "update",
  "values",
  "var",
  "void",
  "where",
  "while",
  "with",
  "yield",
]);

const TYPES = new Set([
  "Array",
  "Boolean",
  "COUNT",
  "MAX",
  "MIN",
  "Number",
  "Object",
  "Promise",
  "Record",
  "SUM",
  "String",
  "VARCHAR",
  "bool",
  "char",
  "double",
  "float",
  "int",
  "long",
  "printf",
  "scanf",
  "console",
  "len",
  "print",
  "str",
  "unsigned",
]);

const TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b0x[\da-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

/**
 * Pure React token stream for code snippets; avoids HTML string sinks and external runtimes.
 */
export function tokenizeCode(code: string, language?: string): CodeToken[] {
  const lang = (language ?? "").trim().toLowerCase();
  const isSql = lang === "sql" || lang === "sqlite" || lang === "postgres";
  const tokens: CodeToken[] = [];
  let cursor = 0;

  for (const match of code.matchAll(TOKEN_RE)) {
    const start = match.index ?? 0;
    const raw = match[0];

    if (start > cursor) {
      tokens.push({ kind: "plain", text: code.slice(cursor, start) });
    }

    let kind: CodeTokenKind = "plain";
    if (
      raw.startsWith("//") ||
      raw.startsWith("/*") ||
      (raw.startsWith("--") && (isSql || raw.length > 2)) ||
      (raw.startsWith("#") && !raw.startsWith("#include") && !raw.startsWith("#define"))
    ) {
      kind = "comment";
    } else if (raw.startsWith("#include") || raw.startsWith("#define")) {
      kind = "keyword";
    } else if (raw.startsWith('"') || raw.startsWith("'") || raw.startsWith("`")) {
      kind = "string";
    } else if (/^(?:0x[\da-fA-F]+|\d+(?:\.\d+)?)$/.test(raw)) {
      kind = "number";
    } else if (KEYWORDS.has(raw) || KEYWORDS.has(raw.toLowerCase())) {
      kind = "keyword";
    } else if (TYPES.has(raw)) {
      kind = "type";
    }

    tokens.push({ kind, text: raw });
    cursor = start + raw.length;
  }

  if (cursor < code.length) {
    tokens.push({ kind: "plain", text: code.slice(cursor) });
  }

  return tokens;
}
