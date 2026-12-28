import type { MemoKind } from "./types";

const H1_LINE = /^#\s+(.*)$/;

export function firstLine(body: string): string {
  return body.split(/\r?\n/, 1)[0] ?? "";
}

export function bodyStartsWithH1(body: string): boolean {
  return H1_LINE.test(firstLine(body));
}

export function headingFromBody(body: string): string {
  const match = firstLine(body).match(H1_LINE);
  return match?.[1]?.trim() ?? "";
}

export function stripLeadingH1(body: string): string {
  if (!bodyStartsWithH1(body)) {
    return body;
  }
  const lines = body.split(/\r?\n/);
  lines.shift();
  if (lines[0] === "") {
    lines.shift();
  }
  return lines.join("\n");
}

export function prependHeading(title: string, body: string): string {
  const heading = title.trim();
  if (!heading || bodyStartsWithH1(body)) {
    return body;
  }
  return body.trim() === "" ? `# ${heading}` : `# ${heading}\n\n${body}`;
}

export function normalizeMemoText(
  title: string,
  body: string,
  kind: MemoKind,
): { title: string; body: string } {
  if (kind === "note") {
    const nextBody = prependHeading(title, body);
    return {
      title: headingFromBody(nextBody),
      body: nextBody,
    };
  }
  const nextTitle = title.trim() || headingFromBody(body);
  return {
    title: nextTitle,
    body: nextTitle ? `# ${nextTitle}` : "",
  };
}

export function memoHeading(memo: { title: string; body: string }): string {
  return headingFromBody(memo.body) || memo.title.trim();
}
