import type { ReactNode } from "react";

const KEYWORDS = new Set([
  "class",
  "struct",
  "public",
  "private",
  "if",
  "else",
  "for",
  "while",
  "return",
  "const",
  "virtual",
  "override",
  "void",
  "true",
  "false",
  "nullptr",
  "using",
  "namespace",
]);

const TYPES = new Set([
  "int",
  "double",
  "bool",
  "std",
  "string",
  "vector",
  "Reservasi",
  "HasilCari",
  "StrategiCari",
  "MesinCari",
  "LinearSearch",
  "BinarySearch",
  "chrono",
  "steady_clock",
  "duration",
  "nano",
  "volatile",
]);

const TOKEN_RE =
  /(\/\/.*$|#[^\r\n]*|"(?:\\.|[^"\\])*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/;

export function highlightCppLine(line: string): ReactNode {
  if (!line) return " ";
  const parts: ReactNode[] = [];
  let rest = line;
  let key = 0;

  while (rest.length > 0) {
    const match = TOKEN_RE.exec(rest);
    if (!match) {
      parts.push(rest);
      break;
    }

    if (match.index > 0) {
      parts.push(rest.slice(0, match.index));
    }

    const token = match[0];
    if (token.startsWith("//")) {
      parts.push(
        <span key={key++} className="text-slate-400 dark:text-slate-500 italic">
          {token}
        </span>
      );
    } else if (token.startsWith("#")) {
      parts.push(
        <span key={key++} className="text-amber-600 dark:text-amber-400 font-medium">
          {token}
        </span>
      );
    } else if (token.startsWith('"')) {
      parts.push(
        <span key={key++} className="text-emerald-600 dark:text-emerald-400">
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      parts.push(
        <span key={key++} className="text-orange-600 dark:text-orange-400">
          {token}
        </span>
      );
    } else if (KEYWORDS.has(token)) {
      parts.push(
        <span key={key++} className="text-rose-600 dark:text-rose-400 font-medium">
          {token}
        </span>
      );
    } else if (TYPES.has(token)) {
      parts.push(
        <span key={key++} className="text-teal-700 dark:text-teal-300 font-medium">
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }

    rest = rest.slice(match.index + token.length);
  }

  return parts;
}
