/**
 * @vitest-environment node
 */
import { describe, expect, it } from "vite-plus/test";

import { mapMemo, parseChecklist } from "../mapper";

describe("mapMemo", () => {
  it("reads quantity checklist rows", () => {
    const memo = mapMemo({
      id: "m1",
      tab_id: "t1",
      title: "買物",
      body: "",
      color: "default",
      kind: "quantity",
      pinned: 0,
      archived: 0,
      trashed: 0,
      checklist: JSON.stringify([{ id: "c1", text: "牛乳", done: false, quantity: 3 }]),
      sort_order: 0,
      created_at: "",
      updated_at: "",
    });
    expect(memo.kind).toBe("quantity");
    expect(memo.title).toBe("買物");
    expect(memo.body).toBe("# 買物");
    expect(memo.checklist).toEqual([{ id: "c1", text: "牛乳", done: false, quantity: 3 }]);
  });

  it("prepends a stored title as an H1 when the body has none", () => {
    const memo = mapMemo({
      id: "m3",
      tab_id: null,
      title: "会議",
      body: "明日の確認事項",
      color: "default",
      kind: "note",
      pinned: 0,
      archived: 0,
      trashed: 0,
      checklist: "[]",
      sort_order: 0,
      created_at: "",
      updated_at: "",
    });
    expect(memo.title).toBe("会議");
    expect(memo.body).toBe("# 会議\n\n明日の確認事項");
  });

  it("infers checklist kind for legacy rows", () => {
    const memo = mapMemo({
      id: "m2",
      tab_id: null,
      title: "",
      body: "",
      color: "default",
      pinned: 0,
      archived: 0,
      trashed: 0,
      checklist: JSON.stringify([{ id: "c2", text: "卵", done: false }]),
      sort_order: 0,
      created_at: "",
      updated_at: "",
    });
    expect(memo.kind).toBe("checklist");
    expect(memo.checklist[0]?.quantity).toBe(1);
  });

  it("returns an empty list for invalid checklist JSON", () => {
    expect(parseChecklist("{")).toEqual([]);
  });
});
