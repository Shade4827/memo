import type { ChecklistItem, MemoKind } from "./types";
import { MEMO_KINDS } from "./types";

export const MAX_QUANTITY = 9999;

export function normalizeKind(value: unknown): MemoKind {
  return MEMO_KINDS.includes(value as MemoKind) ? (value as MemoKind) : "note";
}

export function inferKind(kind: unknown, checklist: ChecklistItem[]): MemoKind {
  const normalized = normalizeKind(kind);
  if (normalized !== "note") {
    return normalized;
  }
  if (checklist.some((item) => item.text.trim() !== "")) {
    return "checklist";
  }
  return "note";
}

export function sanitizeQuantity(value: unknown): number {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(numeric)) {
    return 1;
  }
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(numeric)));
}

export function normalizeChecklistItem(
  item: Partial<ChecklistItem>,
  fallbackId: string,
): ChecklistItem {
  return {
    id: typeof item.id === "string" && item.id ? item.id : fallbackId,
    text: typeof item.text === "string" ? item.text : "",
    done: Boolean(item.done),
    quantity: sanitizeQuantity(item.quantity),
  };
}

export function parseChecklist(raw: unknown): ChecklistItem[] {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed
    .filter((item): item is Partial<ChecklistItem> => typeof item === "object" && item !== null)
    .map((item, index) =>
      normalizeChecklistItem(
        item,
        typeof item.id === "string" && item.id ? item.id : `item-${index}`,
      ),
    )
    .filter((item) => item.id !== "");
}

export function emptyChecklistItem(id: string): ChecklistItem {
  return { id, text: "", done: false, quantity: 1 };
}

export function filledChecklist(items: ChecklistItem[]): ChecklistItem[] {
  return items
    .filter((item) => item.text.trim() !== "")
    .map((item) => ({
      ...item,
      text: item.text.trim(),
      quantity: sanitizeQuantity(item.quantity),
    }));
}

export function partitionChecklist(items: ChecklistItem[]) {
  return {
    open: items.filter((item) => !item.done),
    done: items.filter((item) => item.done),
  };
}

export function setItemDone(items: ChecklistItem[], id: string, done: boolean): ChecklistItem[] {
  const current = items.find((item) => item.id === id);
  if (!current || current.done === done) {
    return items;
  }
  const rest = items.filter((item) => item.id !== id);
  const next = { ...current, done };
  const open = rest.filter((item) => !item.done);
  const finished = rest.filter((item) => item.done);
  return done ? [...open, ...finished, next] : [...open, next, ...finished];
}

export function reorderChecklistGroup(
  items: ChecklistItem[],
  fromId: string,
  toId: string,
): ChecklistItem[] {
  const from = items.find((item) => item.id === fromId);
  const to = items.find((item) => item.id === toId);
  if (!from || !to || from.done !== to.done || fromId === toId) {
    return items;
  }
  const group = items.filter((item) => item.done === from.done);
  const ids = group.map((item) => item.id);
  const fromIndex = ids.indexOf(fromId);
  const toIndex = ids.indexOf(toId);
  if (fromIndex < 0 || toIndex < 0) {
    return items;
  }
  const nextIds = [...ids];
  nextIds.splice(fromIndex, 1);
  nextIds.splice(toIndex, 0, fromId);
  const ordered = nextIds
    .map((id) => group.find((item) => item.id === id))
    .filter((item): item is ChecklistItem => Boolean(item));
  const open = from.done ? items.filter((item) => !item.done) : ordered;
  const finished = from.done ? ordered : items.filter((item) => item.done);
  return [...open, ...finished];
}

export function linesToChecklist(body: string, makeId: () => string): ChecklistItem[] {
  const lines = body
    .split("\n")
    .filter((line, index) => !(index === 0 && /^#\s+/.test(line)))
    .map((line) => line.replace(/^\s*[-*]\s+/, "").trim())
    .filter((line) => line !== "");
  if (lines.length === 0) {
    return [emptyChecklistItem(makeId())];
  }
  return lines.map((text) => ({ id: makeId(), text, done: false, quantity: 1 }));
}

export function checklistToBody(items: ChecklistItem[]): string {
  return items
    .map((item) => item.text.trim())
    .filter((text) => text !== "")
    .join("\n");
}

export function isBlankMemo(payload: {
  title: string;
  body: string;
  checklist: ChecklistItem[];
}): boolean {
  const headingOnly = /^#\s*$/.test(payload.body.trim()) || /^#\s+$/.test(payload.body);
  return (
    payload.title.trim() === "" &&
    (payload.body.trim() === "" || headingOnly) &&
    payload.checklist.every((item) => item.text.trim() === "")
  );
}
