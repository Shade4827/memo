import { describe, expect, it } from "vite-plus/test";

import { clampLineCount, fitChecklistPreview } from "../preview";

describe("fitChecklistPreview", () => {
  it("shows every item when they all fit", () => {
    expect(fitChecklistPreview(3, 120, 40, 24)).toEqual({ visible: 3, hidden: 0 });
  });

  it("reserves a row for the overflow count", () => {
    expect(fitChecklistPreview(8, 120, 40, 24)).toEqual({ visible: 2, hidden: 6 });
  });

  it("falls back to the overflow marker when no item fits", () => {
    expect(fitChecklistPreview(4, 20, 40, 24)).toEqual({ visible: 0, hidden: 4 });
  });
});

describe("clampLineCount", () => {
  it("fits whole lines into the preview height", () => {
    expect(clampLineCount(72, 24)).toBe(3);
    expect(clampLineCount(10, 24)).toBe(1);
  });
});
