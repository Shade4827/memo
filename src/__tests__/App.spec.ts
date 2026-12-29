import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";

import App from "../App.vue";
import { SIDEBAR_COLLAPSED_KEY } from "../sidebar";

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

  it("keeps a bordered checklist title and hides the note view toggle", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })),
    );
    const wrapper = mount(App);
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("ようこそ");
    });

    await wrapper.find(".memo-card").trigger("click");
    expect(wrapper.find('.dialog--memo [aria-label="表示切替"]').exists()).toBe(true);
    await wrapper.find('button[aria-label="編集"]').trigger("click");
    await wrapper.find('button[aria-label="リスト"]').trigger("click");
    const title = wrapper.find(".dialog--memo input.heading-input");
    expect(title.exists()).toBe(true);
    expect(wrapper.find('.dialog--memo [aria-label="表示切替"]').exists()).toBe(false);
    expect(wrapper.find('.dialog--memo [aria-label="並べ替え"]').exists()).toBe(true);
    await title.setValue("買い物");

    await wrapper.find('button[aria-label="数量"]').trigger("click");
    expect(wrapper.find(".dialog--memo input.heading-input").element).toHaveProperty(
      "value",
      "買い物",
    );
    expect(wrapper.find('.dialog--memo [aria-label="表示切替"]').exists()).toBe(false);

    await wrapper.find('button[aria-label="ノート"]').trigger("click");
    expect(wrapper.find('.dialog--memo [aria-label="表示切替"]').exists()).toBe(true);
    expect(wrapper.find(".dialog--memo .dialog__preview").exists()).toBe(true);
  });

  it("opens a saved checklist as an interactive editor without focusing an item", async () => {
    const listSnapshot = {
      ...snapshot,
      memos: [
        {
          id: "m3",
          tabId: "t1",
          title: "買い物",
          body: "# 買い物",
          color: "default",
          kind: "checklist",
          pinned: false,
          archived: false,
          trashed: false,
          checklist: [{ id: "c1", text: "牛乳", done: false, quantity: 1 }],
          sortOrder: 0,
          createdAt: "",
          updatedAt: "",
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(listSnapshot), { status: 200 })),
    );
    const wrapper = mount(App, { attachTo: document.body });
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("買い物");
    });

    await wrapper.find(".memo-card").trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".dialog--memo input.heading-input").element).toHaveProperty(
      "value",
      "買い物",
    );
    expect(wrapper.find('.dialog--memo [aria-label="表示切替"]').exists()).toBe(false);
    expect(wrapper.find('.dialog--memo [aria-label="項目を削除"]').exists()).toBe(true);
    expect(document.activeElement).not.toBe(
      wrapper.find(".dialog--memo input.heading-input").element,
    );
    expect(document.activeElement).not.toBe(
      wrapper.find('.dialog--memo input[aria-label="項目"]').element,
    );
    const add = wrapper.find('.dialog--memo [aria-label="項目を追加"]');
    expect(add.exists()).toBe(true);
    await add.trigger("click");
    await vi.waitFor(() => {
      expect(wrapper.findAll('.dialog--memo [aria-label="項目"]')).toHaveLength(2);
    });
    const inputs = wrapper.findAll('.dialog--memo [aria-label="項目"]');
    expect(document.activeElement).toBe(inputs[1]?.element);
    wrapper.unmount();
  });

  it("saves checklist text, title, and quantity on close without Enter", async () => {
    const listSnapshot = {
      tabs: snapshot.tabs,
      memos: [
        {
          id: "m3",
          tabId: "t1",
          title: "買い物",
          body: "# 買い物",
          color: "default",
          kind: "quantity",
          pinned: false,
          archived: false,
          trashed: false,
          checklist: [{ id: "c1", text: "牛乳", done: false, quantity: 1 }],
          sortOrder: 0,
          createdAt: "",
          updatedAt: "",
        },
      ],
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/memos/m3" && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body)) as {
          title: string;
          checklist: { id: string; text: string; quantity: number }[];
        };
        return new Response(
          JSON.stringify({
            ...listSnapshot,
            memos: [
              {
                ...listSnapshot.memos[0],
                title: body.title,
                checklist: body.checklist,
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(listSnapshot), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const wrapper = mount(App, { attachTo: document.body });
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("買い物");
    });

    await wrapper.find(".memo-card").trigger("click");
    await wrapper.find('.dialog--memo [aria-label="項目を追加"]').trigger("click");
    await vi.waitFor(() => {
      expect(wrapper.findAll('.dialog--memo [aria-label="項目"]')).toHaveLength(2);
    });

    const title = wrapper.find(".dialog--memo input.heading-input").element as HTMLInputElement;
    const itemInputs = wrapper.findAll('.dialog--memo input[aria-label="項目"]');
    const quantityInputs = wrapper.findAll('.dialog--memo input[aria-label="数量"]');
    expect(itemInputs[1]).toBeTruthy();
    expect(quantityInputs[1]).toBeTruthy();
    const item = itemInputs[1]!.element as HTMLInputElement;
    const quantity = quantityInputs[1]!.element as HTMLInputElement;
    title.value = "週末の買い物";
    item.value = "卵";
    quantity.value = "4";
    item.dispatchEvent(new FocusEvent("blur"));
    await wrapper.vm.$nextTick();
    const blurred = wrapper.findAll('.dialog--memo input[aria-label="項目"]')[1];
    expect(blurred).toBeTruthy();
    expect((blurred!.element as HTMLInputElement).value).toBe("卵");
    expect(
      wrapper.findAll('.dialog--memo input[aria-label="項目"]').map((input) => {
        return (input.element as HTMLInputElement).value;
      }),
    ).toContain("卵");

    await wrapper.find('.dialog--memo [aria-label="閉じる"]').trigger("click");
    await vi.waitFor(() => {
      expect(fetchMock.mock.calls.some((call) => String(call[0]) === "/api/memos/m3")).toBe(true);
    });
    const patch = fetchMock.mock.calls.find((call) => String(call[0]) === "/api/memos/m3");
    expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({
      title: "週末の買い物",
      kind: "quantity",
      checklist: [
        { id: "c1", text: "牛乳", quantity: 1 },
        { text: "卵", quantity: 4 },
      ],
    });
    wrapper.unmount();
  });

  it("discards an empty checklist item when the dialog closes", async () => {
    const listSnapshot = {
      tabs: snapshot.tabs,
      memos: [
        {
          id: "m3",
          tabId: "t1",
          title: "買い物",
          body: "# 買い物",
          color: "default",
          kind: "checklist",
          pinned: false,
          archived: false,
          trashed: false,
          checklist: [{ id: "c1", text: "牛乳", done: false, quantity: 1 }],
          sortOrder: 0,
          createdAt: "",
          updatedAt: "",
        },
      ],
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === "/api/memos/m3" && init?.method === "PATCH") {
        return new Response(JSON.stringify(listSnapshot), { status: 200 });
      }
      return new Response(JSON.stringify(listSnapshot), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const wrapper = mount(App);
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("買い物");
    });

    await wrapper.find(".memo-card").trigger("click");
    await wrapper.find('.dialog--memo [aria-label="項目を追加"]').trigger("click");
    await wrapper.find('.dialog--memo [aria-label="閉じる"]').trigger("click");
    await vi.waitFor(() => {
      expect(fetchMock.mock.calls.some((call) => String(call[0]) === "/api/memos/m3")).toBe(true);
    });
    const patch = fetchMock.mock.calls.find((call) => String(call[0]) === "/api/memos/m3");
    expect(JSON.parse(String(patch?.[1]?.body)).checklist).toEqual([
      { id: "c1", text: "牛乳", done: false, quantity: 1 },
    ]);
  });

  it("saves composing checklist text on close and ignores Enter during IME", async () => {
    const listSnapshot = {
      tabs: snapshot.tabs,
      memos: [
        {
          id: "m3",
          tabId: "t1",
          title: "買い物",
          body: "# 買い物",
          color: "default",
          kind: "checklist",
          pinned: false,
          archived: false,
          trashed: false,
          checklist: [{ id: "c1", text: "牛乳", done: false, quantity: 1 }],
          sortOrder: 0,
          createdAt: "",
          updatedAt: "",
        },
      ],
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === "/api/memos/m3" && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body)) as {
          checklist: { text: string }[];
        };
        return new Response(
          JSON.stringify({
            ...listSnapshot,
            memos: [{ ...listSnapshot.memos[0], checklist: body.checklist }],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(listSnapshot), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const wrapper = mount(App, { attachTo: document.body });
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("買い物");
    });

    await wrapper.find(".memo-card").trigger("click");
    await wrapper.find('.dialog--memo [aria-label="項目を追加"]').trigger("click");
    await vi.waitFor(() => {
      expect(wrapper.findAll('.dialog--memo input[aria-label="項目"]')).toHaveLength(2);
    });

    const itemInput = wrapper.findAll('.dialog--memo input[aria-label="項目"]')[1];
    expect(itemInput).toBeTruthy();
    const item = itemInput!.element as HTMLInputElement;
    item.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    item.value = "たまご";
    item.dispatchEvent(
      new InputEvent("input", { bubbles: true, data: "たまご", isComposing: true }),
    );
    item.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, isComposing: true }),
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll('.dialog--memo input[aria-label="項目"]')).toHaveLength(2);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await vi.waitFor(() => {
      expect(fetchMock.mock.calls.some((call) => String(call[0]) === "/api/memos/m3")).toBe(true);
    });
    const patch = fetchMock.mock.calls.find((call) => String(call[0]) === "/api/memos/m3");
    expect(JSON.parse(String(patch?.[1]?.body)).checklist).toMatchObject([
      { id: "c1", text: "牛乳", done: false, quantity: 1 },
      { text: "たまご", done: false, quantity: 1 },
    ]);
    wrapper.unmount();
  });

  it("opens a memo from the empty bottom-left of a card", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })),
    );
    const wrapper = mount(App);
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("ようこそ");
    });

    await wrapper.find(".memo-card__foot").trigger("click");
    expect(wrapper.find(".dialog--memo").exists()).toBe(true);
    await wrapper.find('.dialog--memo [aria-label="閉じる"]').trigger("click");
    expect(wrapper.find(".dialog--memo").exists()).toBe(false);

    await wrapper.find('.memo-card [aria-label="複製"]').trigger("click");
    expect(wrapper.find(".dialog--memo").exists()).toBe(false);
  });

  it("continues markdown lists and inserts links from the editor", async () => {
    const noteSnapshot = {
      ...snapshot,
      memos: [
        {
          ...snapshot.memos[0],
          title: "買い物",
          body: "# 買い物\n\n- 牛乳",
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(noteSnapshot), { status: 200 })),
    );
    const wrapper = mount(App, { attachTo: document.body });
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain("買い物");
    });

    await wrapper.find(".memo-card").trigger("click");
    await wrapper.find('button[aria-label="編集"]').trigger("click");
    const area = wrapper.find("textarea.dialog__body");
    const input = area.element as HTMLTextAreaElement;
    input.value = "- 牛乳";
    await area.setValue("- 牛乳");
    input.setSelectionRange(4, 4);
    await area.trigger("keydown", { key: "Enter" });
    await wrapper.vm.$nextTick();
    expect(input.value).toBe("- 牛乳\n- ");

    input.value = "ここ";
    await area.setValue("ここ");
    input.setSelectionRange(0, 2);
    await area.trigger("keydown", { key: "k", ctrlKey: true });
    await vi.waitFor(() => {
      expect(input.value).toBe("[ここ]()");
    });
    wrapper.unmount();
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

  describe("desktop sidebar collapse", () => {
    beforeEach(() => {
      localStorage.removeItem(SIDEBAR_COLLAPSED_KEY);
    });

    afterEach(() => {
      localStorage.removeItem(SIDEBAR_COLLAPSED_KEY);
    });

    it("starts open, collapses with the icon button, and restores the choice", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })),
      );
      const wrapper = mount(App);
      await vi.waitFor(() => {
        expect(wrapper.text()).toContain("ようこそ");
      });

      expect(wrapper.find(".app-shell").classes()).not.toContain("sidebar-collapsed");
      expect(wrapper.find('.sidebar [aria-label="サイドバーを閉じる"]').exists()).toBe(true);
      expect(wrapper.find('.sidebar [aria-label="サイドバーを閉じる"]').text()).toBe("☰");
      expect(wrapper.find('.topbar [aria-label="サイドバーを閉じる"]').exists()).toBe(false);
      expect(wrapper.findAll(".sidebar-toggle")).toHaveLength(1);
      expect(wrapper.find('[aria-label="メニュー"]').exists()).toBe(true);
      expect(wrapper.find('[aria-label="すべて"]').exists()).toBe(true);

      await wrapper.find('[aria-label="サイドバーを閉じる"]').trigger("click");
      expect(wrapper.find(".app-shell").classes()).toContain("sidebar-collapsed");
      expect(wrapper.find(".app-shell").classes()).not.toContain("sidebar-peek");
      expect(wrapper.find('.sidebar [aria-label="サイドバーを開く"]').exists()).toBe(true);
      expect(wrapper.find('.sidebar [aria-label="サイドバーを開く"]').text()).toBe("☰");
      expect(wrapper.find(".sidebar").attributes("aria-hidden")).toBeUndefined();
      expect(wrapper.find(".sidebar__nav").attributes("aria-hidden")).toBe("true");
      expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe("1");
      wrapper.unmount();

      const restored = mount(App);
      await vi.waitFor(() => {
        expect(restored.text()).toContain("ようこそ");
      });
      expect(restored.find(".app-shell").classes()).toContain("sidebar-collapsed");
      expect(restored.find('.sidebar [aria-label="サイドバーを開く"]').exists()).toBe(true);

      await restored.find('[aria-label="サイドバーを開く"]').trigger("click");
      expect(restored.find(".app-shell").classes()).not.toContain("sidebar-collapsed");
      expect(restored.find('.sidebar [aria-label="サイドバーを閉じる"]').exists()).toBe(true);
      expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe("0");
      expect(restored.find('[aria-label="「受信トレイ」の名前変更"]').exists()).toBe(true);
      restored.unmount();
    });

    it("keeps the first visit open even when storage is empty", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })),
      );
      const wrapper = mount(App);
      await vi.waitFor(() => {
        expect(wrapper.text()).toContain("受信トレイ");
      });
      expect(wrapper.find(".app-shell").classes()).not.toContain("sidebar-collapsed");
      expect(wrapper.find(".sidebar__nav").attributes("aria-hidden")).toBeUndefined();
      expect(wrapper.find('.sidebar [aria-label="サイドバーを閉じる"]').exists()).toBe(true);
    });
  });
});
