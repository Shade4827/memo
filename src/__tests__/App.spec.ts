import { describe, expect, it, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";

import App from "../App.vue";

const snapshot = {
  tabs: [{ id: "t1", name: "受信トレイ", sortOrder: 0, createdAt: "", updatedAt: "" }],
  memos: [
    {
      id: "m1",
      tabId: "t1",
      title: "ようこそ",
      body: "サンプル",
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
      body: "タブなし",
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

describe("App", () => {
  it("loads sample memos and Japanese chrome", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })),
    );
    const wrapper = mount(App);
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("ようこそ");
    });
    expect(wrapper.text()).toContain("未分類");
    expect(wrapper.text()).toContain("すべて");
    expect(wrapper.find('[aria-label="すべて"]').exists()).toBe(true);
    expect(wrapper.find("[data-drop-all]").exists()).toBe(true);
    expect(wrapper.text()).toContain("受信トレイ");
    expect(wrapper.find('[aria-label="タブを追加"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="アーカイブ"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="ゴミ箱"]').exists()).toBe(true);
    expect(wrapper.find(".sidebar__system").exists()).toBe(true);
    expect(wrapper.find('[aria-label="追加"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="複製"]').exists()).toBe(true);
    await wrapper.find('[aria-label="追加"]').trigger("click");
    expect(wrapper.find('[aria-label="リスト"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="数量"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="数量"] .qty-icon__badge').text()).toBe("2");
    expect(wrapper.find('[aria-label="数量"]').text()).not.toContain("×3");
    expect(wrapper.find('[aria-label="設定"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="「受信トレイ」の名前変更"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="すべて"] .nav-item__rename-btn').exists()).toBe(false);
    expect(wrapper.find('[aria-label="アーカイブ"] .nav-item__rename-btn').exists()).toBe(false);
    expect(wrapper.find('[aria-label="ゴミ箱"] .nav-item__rename-btn').exists()).toBe(false);
    expect(wrapper.findAll(".nav-item__rename-btn")).toHaveLength(1);
    expect(wrapper.text()).not.toContain("メモ");
    await wrapper.find(".memo-card").trigger("click");
    expect(wrapper.find(".dialog--memo").exists()).toBe(true);
    expect(wrapper.find(".dialog--memo .dialog__scroll").exists()).toBe(true);
    await wrapper.find('button[aria-label="編集"]').trigger("click");
    expect(wrapper.find(".dialog--memo textarea.dialog__body").exists()).toBe(true);
    await wrapper.find('button[aria-label="表示"]').trigger("click");
    expect(wrapper.find(".dialog--memo .dialog__preview").exists()).toBe(true);
    expect(wrapper.find('.dialog--memo [aria-label="数量"] .qty-icon__badge').text()).toBe("2");
  });

  it("shows a bordered checklist title only while editing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })),
    );
    const wrapper = mount(App);
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("ようこそ");
    });

    await wrapper.find(".memo-card").trigger("click");
    await wrapper.find('button[aria-label="編集"]').trigger("click");
    await wrapper.find('button[aria-label="リスト"]').trigger("click");
    const title = wrapper.find(".dialog--memo input.heading-input");
    expect(title.exists()).toBe(true);
    expect(wrapper.find(".dialog--memo .heading-view").exists()).toBe(false);
    await title.setValue("買い物");

    await wrapper.find('button[aria-label="表示"]').trigger("click");
    expect(wrapper.find(".dialog--memo input.heading-input").exists()).toBe(false);
    expect(wrapper.find(".dialog--memo .heading-view").text()).toBe("買い物");

    await wrapper.find('button[aria-label="数量"]').trigger("click");
    expect(wrapper.find(".dialog--memo input.heading-input").exists()).toBe(true);
    await wrapper.find('button[aria-label="表示"]').trigger("click");
    expect(wrapper.find(".dialog--memo input.heading-input").exists()).toBe(false);
    expect(wrapper.find(".dialog--memo .heading-view").text()).toBe("買い物");
  });

  it("renames a sidebar tab inline and cancels with Escape", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/tabs/t1" && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body)) as { name: string };
        return new Response(
          JSON.stringify({
            ...snapshot,
            tabs: snapshot.tabs.map((tab) => (tab.id === "t1" ? { ...tab, name: body.name } : tab)),
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(snapshot), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const wrapper = mount(App);
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("受信トレイ");
    });

    await wrapper.find('[aria-label="「受信トレイ」の名前変更"]').trigger("click");
    const input = wrapper.find(".nav-item__rename");
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toBe("受信トレイ");

    await input.setValue("あとで");
    await input.trigger("keydown", { key: "Escape" });
    expect(wrapper.find(".nav-item__rename").exists()).toBe(false);
    expect(wrapper.text()).toContain("受信トレイ");
    expect(fetchMock.mock.calls.some((call) => String(call[0]) === "/api/tabs/t1")).toBe(false);

    await wrapper.find('[aria-label="「受信トレイ」の名前変更"]').trigger("click");
    const again = wrapper.find(".nav-item__rename");
    await again.setValue("仕事");
    await again.trigger("keydown", { key: "Enter" });
    expect(wrapper.find(".nav-item__rename").exists()).toBe(false);
    expect(wrapper.text()).toContain("仕事");
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("仕事");
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/tabs/t1",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ name: "仕事" }),
      }),
    );
  });
});
