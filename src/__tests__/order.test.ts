import { describe, expect, it } from "vite-plus/test";

import { applySubsetOrder } from "../order";

describe("applySubsetOrder", () => {
  it("reorders a subset without moving the other ids", () => {
    expect(applySubsetOrder(["a", "b", "c", "d", "e"], ["e", "b", "d"])).toEqual([
      "a",
      "e",
      "c",
      "b",
      "d",
    ]);
  });

  it("keeps the original order when the subset is unchanged", () => {
    expect(applySubsetOrder(["a", "b", "c"], ["a", "b"])).toEqual(["a", "b", "c"]);
  });
});
