import { describe, expect, it } from "vite-plus/test";

import { excerptFromMarkdown, renderMarkdown } from "../markdown";

describe("renderMarkdown", () => {
  it("renders GFM and strips unsafe HTML", () => {
    const html = renderMarkdown("**太字**\n\n<script>alert(1)</script>\n\n- [ ] タスク");
    expect(html).toContain("<strong>太字</strong>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("checkbox");
  });

  it("highlights fenced code", () => {
    const html = renderMarkdown("```ts\nconst n = 1;\n```");
    expect(html).toContain("hljs");
    expect(html).toContain("const");
  });
});

describe("excerptFromMarkdown", () => {
  it("strips markup for card previews", () => {
    expect(excerptFromMarkdown("# 見出し\n\n本文です")).toContain("本文です");
  });
});
