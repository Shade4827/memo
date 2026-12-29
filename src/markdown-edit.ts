export type TextEdit = {
  value: string;
  start: number;
  end: number;
};

type ListLine = {
  indent: string;
  marker: string;
  task: boolean;
  content: string;
  prefixLength: number;
};

const FENCE = /^[ \t]{0,3}(`{3,}|~{3,})/;
const URL = /^(https?:\/\/|mailto:)\S+$/i;
const LINK = /\[([^\]]*)]\(([^)]*)\)/g;

export function isInsideFencedCode(value: string, index: number): boolean {
  const lines = value.slice(0, index).split("\n");
  let open: { char: string; size: number } | null = null;
  for (const line of lines) {
    const match = line.match(FENCE);
    if (!match?.[1]) {
      continue;
    }
    const marker = match[1];
    if (!open) {
      open = { char: marker[0] ?? "`", size: marker.length };
      continue;
    }
    if (marker[0] === open.char && marker.length >= open.size) {
      open = null;
    }
  }
  return open !== null;
}

export function applyMarkdownEnter(value: string, start: number, end: number): TextEdit | null {
  if (isInsideFencedCode(value, start)) {
    return null;
  }

  let text = value;
  let caret = start;
  if (start !== end) {
    text = value.slice(0, start) + value.slice(end);
    caret = start;
  }

  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const nextBreak = text.indexOf("\n", caret);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  const line = text.slice(lineStart, lineEnd);
  const list = parseListLine(line);
  if (!list) {
    return null;
  }

  const column = caret - lineStart;
  const empty = list.content.trim() === "";
  if (!empty && column < list.prefixLength) {
    return null;
  }

  if (empty) {
    if (list.indent !== "") {
      const nextLine = listPrefix({ ...list, indent: outdent(list.indent) }, false);
      return {
        value: text.slice(0, lineStart) + nextLine + text.slice(lineEnd),
        start: lineStart + nextLine.length,
        end: lineStart + nextLine.length,
      };
    }
    return {
      value: text.slice(0, lineStart) + text.slice(lineEnd),
      start: lineStart,
      end: lineStart,
    };
  }

  const insertion = `\n${listPrefix(list, true)}`;
  return {
    value: text.slice(0, caret) + insertion + text.slice(caret),
    start: caret + insertion.length,
    end: caret + insertion.length,
  };
}

export function applyMarkdownLink(
  value: string,
  start: number,
  end: number,
  clipboardUrl = "",
): TextEdit {
  const existing = findLinkAt(value, start, end);
  if (existing) {
    return { value, start: existing.urlStart, end: existing.urlEnd };
  }

  const selected = value.slice(start, end);
  const selectedUrl = selected.trim();
  const pastedUrl = clipboardUrl.trim();
  const text = URL.test(selectedUrl) ? selectedUrl : selected;
  const url = URL.test(selectedUrl) ? selectedUrl : URL.test(pastedUrl) ? pastedUrl : "";
  const insert = `[${text}](${url})`;
  const next = value.slice(0, start) + insert + value.slice(end);

  if (text === "") {
    return { value: next, start: start + 1, end: start + 1 };
  }
  const urlStart = start + text.length + 3;
  return { value: next, start: urlStart, end: urlStart + url.length };
}

function parseListLine(line: string): ListLine | null {
  const bullet = line.match(/^([ \t]*)([-*+])([ \t]+)(?:\[([ xX])\]([ \t]+))?(.*)$/);
  if (bullet) {
    const content = bullet[6] ?? "";
    return {
      indent: bullet[1] ?? "",
      marker: bullet[2] ?? "-",
      task: bullet[4] !== undefined,
      content,
      prefixLength: line.length - content.length,
    };
  }
  const numbered = line.match(/^([ \t]*)(\d+)([.)])([ \t]+)(.*)$/);
  if (!numbered) {
    return null;
  }
  const content = numbered[5] ?? "";
  return {
    indent: numbered[1] ?? "",
    marker: `${numbered[2] ?? "1"}${numbered[3] ?? "."}`,
    task: false,
    content,
    prefixLength: line.length - content.length,
  };
}

function listPrefix(list: ListLine, increment: boolean): string {
  if (/^\d/.test(list.marker)) {
    const amount = Number.parseInt(list.marker, 10) + (increment ? 1 : 0);
    const delimiter = list.marker.endsWith(")") ? ")" : ".";
    return `${list.indent}${amount}${delimiter} `;
  }
  if (list.task) {
    return `${list.indent}${list.marker} [ ] `;
  }
  return `${list.indent}${list.marker} `;
}

function outdent(indent: string): string {
  if (indent.endsWith("\t")) {
    return indent.slice(0, -1);
  }
  if (indent.endsWith("  ")) {
    return indent.slice(0, -2);
  }
  if (indent.endsWith(" ")) {
    return indent.slice(0, -1);
  }
  return "";
}

function findLinkAt(
  value: string,
  start: number,
  end: number,
): { urlStart: number; urlEnd: number } | null {
  LINK.lastIndex = 0;
  let match = LINK.exec(value);
  while (match) {
    const from = match.index;
    const to = from + match[0].length;
    if (start >= from && end <= to) {
      const label = match[1] ?? "";
      const url = match[2] ?? "";
      const urlStart = from + label.length + 3;
      return { urlStart, urlEnd: urlStart + url.length };
    }
    match = LINK.exec(value);
  }
  return null;
}
