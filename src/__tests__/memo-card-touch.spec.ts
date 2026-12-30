import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import App from "../App.vue";

const snapshot = {
  tabs: [{ id: "t1", name: "受信トレイ", sortOrder: 0, createdAt: "", updatedAt: "" }],
  memos: [
    {
      id: "m1",
      tabId: "t1",
      title: "ようこそ",
      body: "# ようこそ\n\nサンプル",
      color: "sand",
      kind: "note",
      pinned: true,
      archived: false,
      trashed: false,
      checklist: [],
      sortOrder: 0,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "m2",
      tabId: null,
      title: "未分類",
      body: "# 未分類\n\nタブなし",
      color: "default",
      kind: "note",
      pinned: false,
      archived: false,
      trashed: false,
      checklist: [],
      sortOrder: 1,
      createdAt: "",
      updatedAt: "",
    },
  ],
};

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../styles.css"), "utf8");

function memoCardRule(source: string) {
  const match = source.match(/\.memo-card\s*\{[^}]+\}/);
  return match?.[0] ?? "";
}

function pointer(
  type: string,
  target: EventTarget,
  init: {
    pointerType: "mouse" | "touch";
    clientX: number;
    clientY: number;
    pointerId?: number;
  },
) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: init.pointerId ?? 1,
      pointerType: init.pointerType,
      isPrimary: true,
      button: 0,
      buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
      clientX: init.clientX,
      clientY: init.clientY,
    }),
  );
}

async function mountApp() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })),
  );
  if (typeof document.elementsFromPoint !== "function") {
    document.elementsFromPoint = () => [];
  }
  const wrapper = mount(App, { attachTo: document.body });
  await vi.waitFor(() => {
    expect(wrapper.text()).toContain("ようこそ");
  });
  return wrapper;
}

describe("memo card touch scrolling", () => {
  afterEach(() => {
    document.body.classList.remove("is-dragging");
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  it("lets a vertical swipe pan the page from a memo card", () => {
    const rule = memoCardRule(css);
    expect(rule).toContain("touch-action: pan-y");
    expect(rule).not.toContain("touch-action: none");
    expect(css).toMatch(/body\.is-dragging\s*\{[^}]*touch-action:\s*none/);
  });

  it("opens a memo on tap and keeps card action buttons working", async () => {
    const wrapper = await mountApp();
    await wrapper.find(".memo-card").trigger("click");
    expect(wrapper.find(".dialog--memo").exists()).toBe(true);
    await wrapper.find('.dialog--memo [aria-label="閉じる"]').trigger("click");
    expect(wrapper.find(".dialog--memo").exists()).toBe(false);

    await wrapper.find('.memo-card [aria-label="複製"]').trigger("click");
    expect(wrapper.find(".dialog--memo").exists()).toBe(false);
    wrapper.unmount();
  });

  it("cancels a pending touch drag when the finger moves to scroll", async () => {
    const wrapper = await mountApp();
    const card = wrapper.find(".memo-card").element;
    pointer("pointerdown", card, { pointerType: "touch", clientX: 24, clientY: 40 });
    pointer("pointermove", window, { pointerType: "touch", clientX: 24, clientY: 64 });
    await new Promise((resolve) => {
      window.setTimeout(resolve, 420);
    });
    expect(wrapper.find(".memo-card").classes()).not.toContain("dragging");
    expect(document.body.classList.contains("is-dragging")).toBe(false);
    pointer("pointerup", window, { pointerType: "touch", clientX: 24, clientY: 64 });
    wrapper.unmount();
  });

  it("starts a touch drag after a long press", async () => {
    const wrapper = await mountApp();
    const card = wrapper.find(".memo-card").element;
    pointer("pointerdown", card, { pointerType: "touch", clientX: 24, clientY: 40 });
    await new Promise((resolve) => {
      window.setTimeout(resolve, 420);
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".memo-card").classes()).toContain("dragging");
    expect(document.body.classList.contains("is-dragging")).toBe(true);
    pointer("pointerup", window, { pointerType: "touch", clientX: 24, clientY: 40 });
    expect(document.body.classList.contains("is-dragging")).toBe(false);
    wrapper.unmount();
  });

  it("starts a mouse drag after a short move", async () => {
    const wrapper = await mountApp();
    const card = wrapper.find(".memo-card").element;
    pointer("pointerdown", card, { pointerType: "mouse", clientX: 24, clientY: 40 });
    pointer("pointermove", window, { pointerType: "mouse", clientX: 24, clientY: 48 });
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".memo-card").classes()).toContain("dragging");
    pointer("pointerup", window, { pointerType: "mouse", clientX: 24, clientY: 48 });
    wrapper.unmount();
  });
});
