import { describe, expect, it } from "vite-plus/test";

import { moveId } from "../drag";

describe("moveId", () => {
  it("moves an item forward onto a later item", () => {
    expect(moveId(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
  });

  it("moves an item backward onto an earlier item", () => {
    expect(moveId(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
  });

  it("can move an item to the last position", () => {
    expect(moveId(["a", "b", "c"], "a", "c")).toEqual(["b", "c", "a"]);
  });
});
