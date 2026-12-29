<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";

import { api } from "./api";
import { emptyChecklistItem, isBlankMemo, setItemDone } from "./checklist";
import MemoCard from "./components/MemoCard.vue";
import MemoDialog from "./components/MemoDialog.vue";
import PromptDialog from "./components/PromptDialog.vue";
import QuantityIcon from "./components/QuantityIcon.vue";
import SettingsDialog from "./components/SettingsDialog.vue";
import SidebarNav from "./components/SidebarNav.vue";
import { attrFromPoint, moveId, movedFar, pointFromEvent } from "./drag";
import { readSidebarCollapsed, writeSidebarCollapsed } from "./sidebar";
import type { ChecklistItem, Memo, MemoKind, Snapshot, Tab, ViewId } from "./types";

const snapshot = ref<Snapshot>({ tabs: [], memos: [] });
const view = ref<ViewId>({ kind: "all" });
const query = ref("");
const loading = ref(true);
const error = ref("");
const sidebarOpen = ref(false);
const sidebarCollapsed = ref(readSidebarCollapsed());
const sidebarPeek = ref(false);
const mobileLayout = ref(
  typeof window !== "undefined" && window.matchMedia("(max-width: 860px)").matches,
);
const settingsOpen = ref(false);
const editing = ref<Memo | null>(null);
const creatingMemo = ref(false);
const fabOpen = ref(false);
const hiddenMemoId = ref<string | null>(null);
const dragMemoId = ref<string | null>(null);
const liveMemoIds = ref<string[] | null>(null);
const dragSection = ref<"pinned" | "others" | null>(null);
const suppressOpen = ref(false);
const lastReorderAt = ref<{ x: number; y: number } | null>(null);
const dropTabId = ref<string | null>(null);
const dropAll = ref(false);
const namePrompt = ref<{ label: string; initial: string } | null>(null);
const confirmPrompt = ref<{ label: string } | null>(null);
const press = ref<{
  id: string;
  section: "pinned" | "others";
  pointerId: number;
  start: { x: number; y: number };
  timer: number | null;
  active: boolean;
} | null>(null);

let nameResolver: ((value: string) => void) | null = null;
let confirmResolver: ((value: boolean) => void) | null = null;

const currentTabId = computed(() => (view.value.kind === "tab" ? view.value.tabId : null));

const viewKey = computed(() =>
  view.value.kind === "tab" ? `tab:${view.value.tabId}` : view.value.kind,
);

function byOrder(a: Memo, b: Memo) {
  return a.sortOrder - b.sortOrder || b.updatedAt.localeCompare(a.updatedAt);
}

const visibleMemos = computed(() => {
  const q = query.value.trim().toLowerCase();
  return snapshot.value.memos.filter((memo) => {
    if (view.value.kind === "trash") {
      if (!memo.trashed) return false;
    } else if (memo.trashed) {
      return false;
    } else if (view.value.kind === "archive") {
      if (!memo.archived) return false;
    } else if (memo.archived) {
      return false;
    }

    if (view.value.kind === "tab" && memo.tabId !== view.value.tabId) {
      return false;
    }

    if (editing.value?.id === memo.id || hiddenMemoId.value === memo.id) {
      return false;
    }

    if (!q) {
      return true;
    }
    const haystack = [memo.title, memo.body, ...memo.checklist.map((item) => item.text)]
      .join("\n")
      .toLowerCase();
    return haystack.includes(q);
  });
});

function ordered(section: "pinned" | "others") {
  const source = visibleMemos.value
    .filter((memo) =>
      section === "pinned"
        ? memo.pinned && view.value.kind !== "trash"
        : !memo.pinned || view.value.kind === "trash",
    )
    .sort(byOrder);
  if (dragSection.value !== section || !liveMemoIds.value) {
    return source;
  }
  return liveMemoIds.value
    .map((id) => source.find((memo) => memo.id === id))
    .filter((memo): memo is Memo => Boolean(memo));
}

const pinned = computed(() => ordered("pinned"));
const others = computed(() => ordered("others"));

const viewTitle = computed(() => {
  if (view.value.kind === "all") return "すべて";
  if (view.value.kind === "archive") return "アーカイブ";
  if (view.value.kind === "trash") return "ゴミ箱";
  if (view.value.kind !== "tab") {
    return "";
  }
  const tabId = view.value.tabId;
  return snapshot.value.tabs.find((tab) => tab.id === tabId)?.name ?? "";
});

const canCreate = computed(() => view.value.kind !== "archive" && view.value.kind !== "trash");

const desktopSidebarCollapsed = computed(() => !mobileLayout.value && sidebarCollapsed.value);

const sidebarHidden = computed(() => desktopSidebarCollapsed.value && !sidebarPeek.value);

function isMobileLayout() {
  return window.matchMedia("(max-width: 860px)").matches;
}

function syncLayout() {
  mobileLayout.value = isMobileLayout();
}

function toggleSidebarCollapsed() {
  sidebarCollapsed.value = !sidebarCollapsed.value;
  writeSidebarCollapsed(sidebarCollapsed.value);
}

async function refresh() {
  loading.value = true;
  error.value = "";
  try {
    snapshot.value = await api.snapshot();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "読み込みに失敗しました";
  } finally {
    loading.value = false;
  }
}

async function run(task: () => Promise<Snapshot>) {
  error.value = "";
  try {
    snapshot.value = await task();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "操作に失敗しました";
  }
}

function askName(label: string, initial = "") {
  namePrompt.value = { label, initial };
  return new Promise<string>((resolve) => {
    nameResolver = resolve;
  });
}

function askConfirm(label: string) {
  confirmPrompt.value = { label };
  return new Promise<boolean>((resolve) => {
    confirmResolver = resolve;
  });
}

function resolveName(value: string) {
  namePrompt.value = null;
  nameResolver?.(value);
  nameResolver = null;
}

function cancelName() {
  namePrompt.value = null;
  nameResolver?.("");
  nameResolver = null;
}

function resolveConfirm() {
  confirmPrompt.value = null;
  confirmResolver?.(true);
  confirmResolver = null;
}

function cancelConfirm() {
  confirmPrompt.value = null;
  confirmResolver?.(false);
  confirmResolver = null;
}

async function createMemo(kind: MemoKind) {
  if (!canCreate.value || creatingMemo.value) {
    return;
  }
  fabOpen.value = false;
  creatingMemo.value = true;
  const before = new Set(snapshot.value.memos.map((memo) => memo.id));
  await run(() =>
    api.createMemo({
      tabId: currentTabId.value,
      title: "",
      body: "",
      kind,
      checklist: kind === "note" ? [] : [emptyChecklistItem(crypto.randomUUID())],
    }),
  );
  creatingMemo.value = false;
  const created = snapshot.value.memos.find((memo) => !before.has(memo.id));
  if (created) {
    editing.value = created;
  }
}

function openMemo(memo: Memo) {
  if (suppressOpen.value || dragMemoId.value) {
    return;
  }
  editing.value = memo;
}

function selectView(next: ViewId) {
  view.value = next;
  sidebarOpen.value = false;
}

function togglePin(memo: Memo) {
  return run(() => api.updateMemo(memo.id, { pinned: !memo.pinned }));
}

function toggleMemoItem(memo: Memo, itemId: string, done: boolean) {
  return run(() =>
    api.updateMemo(memo.id, {
      checklist: setItemDone(memo.checklist, itemId, done),
    }),
  );
}

function duplicateMemo(memo: Memo) {
  return run(() => api.duplicateMemo(memo.id));
}

function toggleArchive(memo: Memo) {
  return run(() => (memo.archived ? api.unarchiveMemo(memo.id) : api.archiveMemo(memo.id)));
}

function trashMemo(memo: Memo) {
  return run(() => api.trashMemo(memo.id));
}

function restoreMemo(memo: Memo) {
  return run(() => api.restoreMemo(memo.id));
}

function removeMemo(memo: Memo) {
  return run(() => api.deleteMemo(memo.id));
}

async function closeEditor(payload: {
  title: string;
  body: string;
  kind: MemoKind;
  checklist: ChecklistItem[];
}) {
  const memo = editing.value;
  editing.value = null;
  if (!memo) {
    return;
  }
  if (isBlankMemo(payload)) {
    hiddenMemoId.value = memo.id;
    snapshot.value = {
      ...snapshot.value,
      memos: snapshot.value.memos.filter((item) => item.id !== memo.id),
    };
    await run(() => api.deleteMemo(memo.id));
    hiddenMemoId.value = null;
    return;
  }
  await run(() =>
    api.updateMemo(memo.id, {
      title: payload.title,
      body: payload.body,
      kind: payload.kind,
      checklist: payload.checklist,
    }),
  );
}

async function createTab() {
  const name = await askName("タブ名");
  if (!name) {
    return;
  }
  const before = new Set(snapshot.value.tabs.map((tab) => tab.id));
  await run(() => api.createTab(name));
  const created = snapshot.value.tabs.find((tab) => !before.has(tab.id));
  if (created) {
    view.value = { kind: "tab", tabId: created.id };
    sidebarOpen.value = false;
  }
}

async function renameTab(tab: Tab) {
  const name = await askName("タブ名", tab.name);
  if (name) await run(() => api.updateTab(tab.id, { name }));
}

async function renameTabInline(tabId: string, name: string) {
  const tab = snapshot.value.tabs.find((item) => item.id === tabId);
  if (!tab || tab.name === name) {
    return;
  }
  const previous = snapshot.value;
  snapshot.value = {
    ...snapshot.value,
    tabs: snapshot.value.tabs.map((item) => (item.id === tabId ? { ...item, name } : item)),
  };
  error.value = "";
  try {
    snapshot.value = await api.updateTab(tabId, { name });
  } catch (err) {
    snapshot.value = previous;
    error.value = err instanceof Error ? err.message : "操作に失敗しました";
  }
}

async function deleteTab(tab: Tab) {
  if (await askConfirm(`「${tab.name}」を削除`)) {
    await run(() => api.deleteTab(tab.id));
    if (view.value.kind === "tab" && view.value.tabId === tab.id) {
      view.value = { kind: "all" };
    }
  }
}

function reorderTabs(ids: string[]) {
  return run(() => api.reorderTabs(ids));
}

function clearPress() {
  if (press.value?.timer) {
    window.clearTimeout(press.value.timer);
  }
  press.value = null;
}

function beginMemoDrag(id: string, section: "pinned" | "others") {
  dragMemoId.value = id;
  dragSection.value = section;
  liveMemoIds.value = ordered(section).map((memo) => memo.id);
  lastReorderAt.value = null;
  dropTabId.value = null;
  dropAll.value = false;
  document.body.classList.add("is-dragging");
  if (isMobileLayout()) {
    sidebarOpen.value = true;
  } else if (sidebarCollapsed.value) {
    sidebarPeek.value = true;
  }
}

function onMemoPointerDown(event: PointerEvent, memo: Memo, section: "pinned" | "others") {
  if (event.button !== 0 || view.value.kind === "trash") {
    return;
  }
  const start = pointFromEvent(event);
  const touch = event.pointerType !== "mouse";
  press.value = {
    id: memo.id,
    section,
    pointerId: event.pointerId,
    start,
    active: false,
    timer: touch
      ? window.setTimeout(() => {
          if (!press.value) {
            return;
          }
          press.value.active = true;
          beginMemoDrag(memo.id, section);
        }, 380)
      : null,
  };
}

function onMemoPointerMove(event: PointerEvent) {
  if (!press.value || press.value.pointerId !== event.pointerId) {
    return;
  }
  const point = pointFromEvent(event);
  if (!press.value.active) {
    if (press.value.timer && movedFar(press.value.start, point, 10)) {
      clearPress();
      return;
    }
    if (!press.value.timer && movedFar(press.value.start, point, 5)) {
      press.value.active = true;
      beginMemoDrag(press.value.id, press.value.section);
    } else {
      return;
    }
  }
  event.preventDefault();
  const overTab = attrFromPoint(point.x, point.y, "data-tab-id");
  const overAll = Boolean(attrFromPoint(point.x, point.y, "data-drop-all"));
  dropTabId.value = overTab;
  dropAll.value = overAll && !overTab;
  if (overTab || overAll) {
    return;
  }
  const over = attrFromPoint(point.x, point.y, "data-memo-id");
  if (!over || !liveMemoIds.value || !dragMemoId.value) {
    return;
  }
  if (lastReorderAt.value && !movedFar(lastReorderAt.value, point, 12)) {
    return;
  }
  const next = moveId(liveMemoIds.value, dragMemoId.value, over);
  if (next.join() !== liveMemoIds.value.join()) {
    liveMemoIds.value = next;
    lastReorderAt.value = point;
  }
}

async function onMemoPointerUp(event: PointerEvent) {
  if (!press.value || press.value.pointerId !== event.pointerId) {
    return;
  }
  const dragged = press.value.active;
  const memoId = press.value.id;
  const ids = liveMemoIds.value;
  const tabId = dropTabId.value;
  const unassign = dropAll.value;
  clearPress();
  dragMemoId.value = null;
  dragSection.value = null;
  liveMemoIds.value = null;
  lastReorderAt.value = null;
  dropTabId.value = null;
  dropAll.value = false;
  document.body.classList.remove("is-dragging");
  if (!dragged) {
    return;
  }
  suppressOpen.value = true;
  window.setTimeout(() => {
    suppressOpen.value = false;
  }, 400);
  if (isMobileLayout()) {
    sidebarOpen.value = false;
  }
  sidebarPeek.value = false;
  if (tabId) {
    const memo = snapshot.value.memos.find((item) => item.id === memoId);
    if (memo && memo.tabId !== tabId) {
      await run(() => api.updateMemo(memoId, { tabId }));
    }
    return;
  }
  if (unassign) {
    const memo = snapshot.value.memos.find((item) => item.id === memoId);
    if (memo && memo.tabId !== null) {
      await run(() => api.updateMemo(memoId, { tabId: null }));
    }
    return;
  }
  if (!ids) {
    return;
  }
  await run(() => api.reorderMemos(ids));
}

function onTouchMove(event: TouchEvent) {
  if (press.value?.active || dragMemoId.value) {
    event.preventDefault();
  }
}

onMounted(() => {
  syncLayout();
  void refresh();
  window.addEventListener("resize", syncLayout);
  window.addEventListener("pointermove", onMemoPointerMove, { passive: false });
  window.addEventListener("pointerup", onMemoPointerUp);
  window.addEventListener("pointercancel", onMemoPointerUp);
  window.addEventListener("touchmove", onTouchMove, { passive: false });
});

onUnmounted(() => {
  window.removeEventListener("resize", syncLayout);
  window.removeEventListener("pointermove", onMemoPointerMove);
  window.removeEventListener("pointerup", onMemoPointerUp);
  window.removeEventListener("pointercancel", onMemoPointerUp);
  window.removeEventListener("touchmove", onTouchMove);
});
</script>

<template>
  <div
    class="app-shell"
    :class="{
      'sidebar-collapsed': desktopSidebarCollapsed,
      'sidebar-peek': desktopSidebarCollapsed && sidebarPeek,
    }"
  >
    <SidebarNav
      :tabs="snapshot.tabs"
      :view="view"
      :open="sidebarOpen"
      :collapsed="sidebarHidden"
      :drop-tab-id="dropTabId"
      :drop-all="dropAll"
      @close="sidebarOpen = false"
      @select="selectView"
      @create-tab="createTab"
      @rename-tab="renameTabInline"
      @reorder-tabs="reorderTabs"
    />

    <main class="main">
      <header class="topbar">
        <button
          type="button"
          aria-label="メニュー"
          class="icon-btn menu-btn"
          @click="sidebarOpen = true"
        >
          ☰
        </button>
        <button
          type="button"
          class="icon-btn sidebar-toggle"
          :aria-expanded="!sidebarHidden"
          :aria-label="sidebarHidden ? 'サイドバーを開く' : 'サイドバーを閉じる'"
          :title="sidebarHidden ? 'サイドバーを開く' : 'サイドバーを閉じる'"
          @click="toggleSidebarCollapsed"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path
              v-if="sidebarHidden"
              d="M4 4h16v16H4V4zm2 2v12h4V6H6zm6.6 2.8L16.8 12l-4.2 3.2-1.2-1.6L13.6 12l-2.2-1.6 1.2-1.6z"
            />
            <path
              v-else
              d="M4 4h16v16H4V4zm2 2v12h4V6H6zm9.8 2.8 1.2 1.6L14.4 12l2.6 1.6-1.2 1.6L11.2 12l4.6-3.2z"
            />
          </svg>
        </button>
        <h1 v-if="viewTitle">{{ viewTitle }}</h1>
        <label class="search">
          <span class="sr-only">検索</span>
          <input v-model="query" placeholder="検索" type="search" />
        </label>
        <button
          type="button"
          aria-label="設定"
          class="icon-btn settings-btn"
          title="設定"
          @click="settingsOpen = true"
        >
          ⚙
        </button>
      </header>

      <p v-if="error" class="banner">{{ error }}</p>

      <Transition mode="out-in" name="view">
        <div :key="viewKey" class="view-pane">
          <section v-if="pinned.length" class="memo-section">
            <h2>固定</h2>
            <TransitionGroup class="memo-grid" name="card" tag="div">
              <MemoCard
                v-for="memo in pinned"
                :key="memo.id"
                :memo="memo"
                :dragging="dragMemoId === memo.id"
                @open="openMemo(memo)"
                @pin="togglePin(memo)"
                @duplicate="duplicateMemo(memo)"
                @archive="toggleArchive(memo)"
                @trash="trashMemo(memo)"
                @restore="restoreMemo(memo)"
                @remove="removeMemo(memo)"
                @toggle-item="(itemId, done) => toggleMemoItem(memo, itemId, done)"
                @dragstart="onMemoPointerDown($event, memo, 'pinned')"
              />
            </TransitionGroup>
          </section>

          <section class="memo-section">
            <TransitionGroup v-if="others.length" class="memo-grid" name="card" tag="div">
              <MemoCard
                v-for="memo in others"
                :key="memo.id"
                :memo="memo"
                :dragging="dragMemoId === memo.id"
                @open="openMemo(memo)"
                @pin="togglePin(memo)"
                @duplicate="duplicateMemo(memo)"
                @archive="toggleArchive(memo)"
                @trash="trashMemo(memo)"
                @restore="restoreMemo(memo)"
                @remove="removeMemo(memo)"
                @toggle-item="(itemId, done) => toggleMemoItem(memo, itemId, done)"
                @dragstart="onMemoPointerDown($event, memo, 'others')"
              />
            </TransitionGroup>
          </section>
        </div>
      </Transition>
    </main>

    <div v-if="canCreate" class="fab-stack">
      <button
        v-if="fabOpen"
        type="button"
        aria-label="閉じる"
        class="fab-backdrop"
        @click="fabOpen = false"
      ></button>
      <Transition name="fab">
        <div v-if="fabOpen" class="fab-menu" role="menu">
          <button
            type="button"
            aria-label="ノート"
            class="fab-menu__btn"
            role="menuitem"
            title="ノート"
            :disabled="creatingMemo"
            @click="createMemo('note')"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d="M6 3h9l5 5v13H6V3zm8 1.5V9h4.5L14 4.5zM8 12h8v1.6H8V12zm0 3.2h8V17H8v-1.8z"
              />
            </svg>
          </button>
          <button
            type="button"
            aria-label="リスト"
            class="fab-menu__btn"
            role="menuitem"
            title="リスト"
            :disabled="creatingMemo"
            @click="createMemo('checklist')"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d="M4 6.5 5.5 8 8 5.2 6.8 4 5.5 5.5 5 5 4 6.5zM10 6h10v2H10V6zM4 12.5 5.5 14 8 11.2 6.8 10 5.5 11.5 5 11 4 12.5zM10 12h10v2H10v-2zM4 18.5 5.5 20 8 17.2 6.8 16 5.5 17.5 5 17 4 18.5zM10 18h10v2H10v-2z"
              />
            </svg>
          </button>
          <button
            type="button"
            aria-label="数量"
            class="fab-menu__btn"
            role="menuitem"
            title="数量"
            :disabled="creatingMemo"
            @click="createMemo('quantity')"
          >
            <QuantityIcon />
          </button>
        </div>
      </Transition>
      <button
        type="button"
        :aria-expanded="fabOpen"
        :aria-label="fabOpen ? '閉じる' : '追加'"
        class="fab"
        :title="fabOpen ? '閉じる' : '追加'"
        :disabled="creatingMemo"
        @click="fabOpen = !fabOpen"
      >
        {{ fabOpen ? "×" : "＋" }}
      </button>
    </div>

    <Transition name="dialog">
      <MemoDialog v-if="editing" :memo="editing" @close="closeEditor" />
    </Transition>

    <Transition name="dialog">
      <SettingsDialog
        v-if="settingsOpen"
        :tabs="snapshot.tabs"
        :locked="Boolean(namePrompt || confirmPrompt)"
        @close="settingsOpen = false"
        @create-tab="createTab"
        @rename-tab="renameTab"
        @delete-tab="deleteTab"
        @reorder-tabs="reorderTabs"
      />
    </Transition>

    <Transition name="dialog">
      <PromptDialog
        v-if="namePrompt"
        mode="name"
        :label="namePrompt.label"
        :initial="namePrompt.initial"
        confirm-label="保存"
        @submit="resolveName"
        @cancel="cancelName"
      />
    </Transition>

    <Transition name="dialog">
      <PromptDialog
        v-if="confirmPrompt"
        mode="confirm"
        :label="confirmPrompt.label"
        confirm-label="削除"
        @submit="resolveConfirm"
        @cancel="cancelConfirm"
      />
    </Transition>
  </div>
</template>
