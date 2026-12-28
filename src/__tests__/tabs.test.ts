import { describe, expect, it } from "vite-plus/test";

import { flattenTabOrder } from "../tabs";

describe("flattenTabOrder", () => {
  it("keeps ungrouped tabs first, then groups in visual order", () => {
    expect(
      flattenTabOrder(
        [
          { id: "life", sortOrder: 0 },
          { id: "work", sortOrder: 1 },
        ],
        [
          { id: "design", groupId: "work", sortOrder: 0, createdAt: "3" },
          { id: "shop", groupId: null, sortOrder: 0, createdAt: "1" },
          { id: "note", groupId: null, sortOrder: 1, createdAt: "2" },
          { id: "idea", groupId: "life", sortOrder: 0, createdAt: "4" },
        ],
      ),
    ).toEqual(["shop", "note", "idea", "design"]);
  });
});
