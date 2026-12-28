import { describe, expect, it } from "vite-plus/test";

import {
  headingFromBody,
  memoHeading,
  normalizeMemoText,
  prependHeading,
  stripLeadingH1,
} from "../heading";

describe("heading helpers", () => {
  it("reads a leading markdown H1", () => {
    expect(headingFromBody("# 設計メモ\n\n本文")).toBe("設計メモ");
    expect(headingFromBody("## 小見出し")).toBe("");
    expect(headingFromBody("本文")).toBe("");
  });

  it("prepends a title when the body has no H1", () => {
    expect(prependHeading("会議", "明日の確認事項")).toBe("# 会議\n\n明日の確認事項");
    expect(prependHeading("会議", "# 会議\n\n本文")).toBe("# 会議\n\n本文");
    expect(prependHeading("会議", "")).toBe("# 会議");
  });

  it("strips the leading H1 for card previews", () => {
    expect(stripLeadingH1("# 設計メモ\n\n本文")).toBe("本文");
    expect(stripLeadingH1("# 設計メモ")).toBe("");
  });

  it("normalizes notes and checklist headings", () => {
    expect(normalizeMemoText("買い物", "牛乳と豆", "note")).toEqual({
      title: "買い物",
      body: "# 買い物\n\n牛乳と豆",
    });
    expect(normalizeMemoText("", "# 朝ごはん\n\n本文", "note")).toEqual({
      title: "朝ごはん",
      body: "# 朝ごはん\n\n本文",
    });
    expect(normalizeMemoText("夕食", "", "checklist")).toEqual({
      title: "夕食",
      body: "# 夕食",
    });
  });

  it("prefers the body heading over the stored title", () => {
    expect(memoHeading({ title: "旧", body: "# 新\n\n本文" })).toBe("新");
    expect(memoHeading({ title: "旧", body: "本文" })).toBe("旧");
  });
});
