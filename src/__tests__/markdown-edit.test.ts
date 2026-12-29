import { describe, expect, it } from "vite-plus/test";

import { applyMarkdownEnter, applyMarkdownLink, isInsideFencedCode } from "../markdown-edit";

describe("applyMarkdownEnter", () => {
  it("continues bullet and numbered lists", () => {
    expect(applyMarkdownEnter("- 牛乳", 4, 4)).toEqual({
      value: "- 牛乳\n- ",
      start: 7,
      end: 7,
    });
    expect(applyMarkdownEnter("1. 牛乳", 5, 5)).toEqual({
      value: "1. 牛乳\n2. ",
      start: 9,
      end: 9,
    });
    expect(applyMarkdownEnter("  - 牛乳", 6, 6)?.value).toBe("  - 牛乳\n  - ");
    expect(applyMarkdownEnter("- [ ] 牛乳", 8, 8)?.value).toBe("- [ ] 牛乳\n- [ ] ");
  });

  it("splits a list item at the caret", () => {
    expect(applyMarkdownEnter("- 牛乳と卵", 4, 4)).toEqual({
      value: "- 牛乳\n- と卵",
      start: 7,
      end: 7,
    });
  });

  it("exits an empty list item and outdents nested empty items", () => {
    expect(applyMarkdownEnter("- 牛乳\n- ", 7, 7)).toEqual({
      value: "- 牛乳\n",
      start: 5,
      end: 5,
    });
    expect(applyMarkdownEnter("- 牛乳\n  - ", 9, 9)).toEqual({
      value: "- 牛乳\n- ",
      start: 7,
      end: 7,
    });
    expect(applyMarkdownEnter("1. 牛乳\n2. ", 9, 9)?.value).toBe("1. 牛乳\n");
  });

  it("leaves normal text and fenced code blocks alone", () => {
    expect(applyMarkdownEnter("本文", 2, 2)).toBeNull();
    const code = "```\n- 牛乳\n```";
    expect(isInsideFencedCode(code, 6)).toBe(true);
    expect(applyMarkdownEnter(code, 6, 6)).toBeNull();
  });
});

describe("applyMarkdownLink", () => {
  it("uses the selection as link text and places the caret in the URL", () => {
    expect(applyMarkdownLink("詳細はここ", 3, 5)).toEqual({
      value: "詳細は[ここ]()",
      start: 8,
      end: 8,
    });
  });

  it("inserts an empty link and uses a clipboard URL when present", () => {
    expect(applyMarkdownLink("本文", 2, 2)).toEqual({
      value: "本文[]()",
      start: 3,
      end: 3,
    });
    expect(applyMarkdownLink("ここ", 0, 2, "https://example.com")).toEqual({
      value: "[ここ](https://example.com)",
      start: 5,
      end: 24,
    });
  });

  it("selects the URL when the caret is already inside a link", () => {
    expect(applyMarkdownLink("[ここ](https://example.com)", 2, 2)).toEqual({
      value: "[ここ](https://example.com)",
      start: 5,
      end: 24,
    });
  });
});
