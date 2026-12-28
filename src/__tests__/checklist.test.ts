import { describe, expect, it } from "vite-plus/test";

import {
  checklistToBody,
  filledChecklist,
  inferKind,
  isBlankMemo,
  linesToChecklist,
  normalizeKind,
  parseChecklist,
  partitionChecklist,
  reorderChecklistGroup,
  sanitizeQuantity,
  setItemDone,
} from "../checklist";

describe("quantity and kind", () => {
  it("clamps quantity to a positive integer", () => {
    expect(sanitizeQuantity(undefined)).toBe(1);
    expect(sanitizeQuantity("")).toBe(1);
    expect(sanitizeQuantity("3.8")).toBe(3);
    expect(sanitizeQuantity(0)).toBe(1);
    expect(sanitizeQuantity(-4)).toBe(1);
    expect(sanitizeQuantity(12000)).toBe(9999);
    expect(sanitizeQuantity(2)).toBe(2);
  });

  it("normalizes unknown kinds to note", () => {
    expect(normalizeKind("quantity")).toBe("quantity");
    expect(normalizeKind("list")).toBe("note");
    expect(normalizeKind(undefined)).toBe("note");
  });

  it("infers checklist kind from existing items", () => {
    expect(inferKind("note", [{ id: "a", text: "牛乳", done: false, quantity: 1 }])).toBe(
      "checklist",
    );
    expect(inferKind(undefined, [])).toBe("note");
    expect(inferKind("quantity", [])).toBe("quantity");
  });
});

describe("checklist persistence", () => {
  it("parses stored JSON and fills missing quantity", () => {
    expect(parseChecklist('[{"id":"a","text":"卵","done":true}]')).toEqual([
      { id: "a", text: "卵", done: true, quantity: 1 },
    ]);
  });

  it("keeps quantity on quantity lists", () => {
    expect(parseChecklist([{ id: "b", text: "米", done: false, quantity: 4 }])).toEqual([
      { id: "b", text: "米", done: false, quantity: 4 },
    ]);
  });

  it("drops blank items when saving", () => {
    expect(
      filledChecklist([
        { id: "a", text: " 牛乳 ", done: false, quantity: 2 },
        { id: "b", text: "  ", done: false, quantity: 1 },
      ]),
    ).toEqual([{ id: "a", text: "牛乳", done: false, quantity: 2 }]);
  });

  it("treats a memo as blank only when every field is empty", () => {
    expect(
      isBlankMemo({
        title: "",
        body: "",
        checklist: [{ id: "a", text: "", done: false, quantity: 1 }],
      }),
    ).toBe(true);
    expect(isBlankMemo({ title: "買物", body: "", checklist: [] })).toBe(false);
    expect(isBlankMemo({ title: "", body: "# ", checklist: [] })).toBe(true);
  });
});

describe("checklist order", () => {
  const items = [
    { id: "a", text: "A", done: false, quantity: 1 },
    { id: "b", text: "B", done: false, quantity: 1 },
    { id: "c", text: "C", done: true, quantity: 1 },
  ];

  it("moves checked items into the done group", () => {
    expect(setItemDone(items, "a", true).map((item) => item.id)).toEqual(["b", "c", "a"]);
    expect(partitionChecklist(setItemDone(items, "c", false)).open.map((item) => item.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("reorders only within the same group", () => {
    expect(reorderChecklistGroup(items, "a", "b").map((item) => item.id)).toEqual(["b", "a", "c"]);
    expect(reorderChecklistGroup(items, "a", "c").map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("converts between note lines and checklist items", () => {
    let n = 0;
    const list = linesToChecklist("# 買物\n- 牛乳\n卵", () => `id-${++n}`);
    expect(list.map((item) => item.text)).toEqual(["牛乳", "卵"]);
    expect(checklistToBody(list)).toBe("牛乳\n卵");
  });
});
