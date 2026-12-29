<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";

import { attrFromPoint, moveId, movedFar, pointFromEvent } from "../drag";
import type { Tab, ViewId } from "../types";

const { tabs, view, open, collapsed, dropTabId, dropAll } = defineProps<{
  tabs: Tab[];
  view: ViewId;
  open: boolean;
  collapsed?: boolean;
  dropTabId?: string | null;
  dropAll?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  toggle: [];
  select: [view: ViewId];
  createTab: [];
  renameTab: [tabId: string, name: string];
  reorderTabs: [ids: string[]];
}>();

const localTabs = ref<Tab[]>([]);
const dragId = ref<string | null>(null);
const lastReorderAt = ref<{ x: number; y: number } | null>(null);
const suppressClick = ref(false);
const editingId = ref<string | null>(null);
const editName = ref("");
const renameInput = ref<HTMLInputElement | null>(null);
const press = ref<{
  id: string;
  pointerId: number;
  start: { x: number; y: number };
  timer: number | null;
  active: boolean;
} | null>(null);

watch(
  () => tabs,
  () => {
    if (editingId.value && !tabs.some((tab) => tab.id === editingId.value)) {
      cancelRename();
    }
    if (dragId.value) {
      return;
    }
    localTabs.value = [...tabs].sort((a, b) => a.sortOrder - b.sortOrder);
  },
  { immediate: true, deep: true },
);

const orderedTabs = computed(() => [...localTabs.value].sort((a, b) => a.sortOrder - b.sortOrder));

function isActive(next: ViewId) {
  if (next.kind !== view.kind) {
    return false;
  }
  if (next.kind === "tab" && view.kind === "tab") {
    return next.tabId === view.tabId;
  }
  return true;
}

function clearPress() {
  if (press.value?.timer) {
    window.clearTimeout(press.value.timer);
  }
  press.value = null;
}

function beginDrag(id: string) {
  dragId.value = id;
  lastReorderAt.value = null;
  document.body.classList.add("is-dragging");
}

function isRenameControl(target: EventTarget | null) {
  return (
    target instanceof Element && Boolean(target.closest(".nav-item__rename-btn, .nav-item__rename"))
  );
}

function onPointerDown(event: PointerEvent, id: string) {
  if (event.button !== 0 || editingId.value || isRenameControl(event.target)) {
    return;
  }
  const start = pointFromEvent(event);
  const touch = event.pointerType !== "mouse";
  press.value = {
    id,
    pointerId: event.pointerId,
    start,
    active: false,
    timer: touch
      ? window.setTimeout(() => {
          if (!press.value) {
            return;
          }
          press.value.active = true;
          beginDrag(id);
        }, 380)
      : null,
  };
}

function onPointerMove(event: PointerEvent) {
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
      beginDrag(press.value.id);
    } else {
      return;
    }
  }
  event.preventDefault();
  if (!dragId.value) {
    return;
  }
  if (lastReorderAt.value && !movedFar(lastReorderAt.value, point, 12)) {
    return;
  }
  const over = attrFromPoint(point.x, point.y, "data-tab-id");
  if (!over || over === dragId.value) {
    return;
  }
  const ids = moveId(
    orderedTabs.value.map((tab) => tab.id),
    dragId.value,
    over,
  );
  if (ids.join() === orderedTabs.value.map((tab) => tab.id).join()) {
    return;
  }
  lastReorderAt.value = point;
  localTabs.value = ids
    .map((id, index) => {
      const tab = localTabs.value.find((item) => item.id === id);
      return tab ? { ...tab, sortOrder: index } : null;
    })
    .filter((tab): tab is Tab => tab !== null);
}

function onPointerUp(event: PointerEvent) {
  if (!press.value || press.value.pointerId !== event.pointerId) {
    return;
  }
  const dragged = press.value.active;
  clearPress();
  if (!dragged) {
    return;
  }
  suppressClick.value = true;
  window.setTimeout(() => {
    suppressClick.value = false;
  }, 400);
  const ids = orderedTabs.value.map((tab) => tab.id);
  dragId.value = null;
  lastReorderAt.value = null;
  document.body.classList.remove("is-dragging");
  emit("reorderTabs", ids);
}

function onTabClick(tab: Tab) {
  if (suppressClick.value || dragId.value || editingId.value) {
    return;
  }
  emit("select", { kind: "tab", tabId: tab.id });
}

function setRenameInput(el: unknown) {
  renameInput.value = el instanceof HTMLInputElement ? el : null;
}

async function startRename(tab: Tab) {
  clearPress();
  editingId.value = tab.id;
  editName.value = tab.name;
  await nextTick();
  renameInput.value?.focus();
  renameInput.value?.select();
}

function cancelRename() {
  editingId.value = null;
  editName.value = "";
}

function commitRename() {
  const id = editingId.value;
  if (!id) {
    return;
  }
  const tab = localTabs.value.find((item) => item.id === id);
  const name = editName.value.trim();
  editingId.value = null;
  editName.value = "";
  if (!tab || !name || name === tab.name) {
    return;
  }
  localTabs.value = localTabs.value.map((item) => (item.id === id ? { ...item, name } : item));
  emit("renameTab", id, name);
}

function onRenameKeydown(event: KeyboardEvent) {
  if (event.key === "Enter") {
    event.preventDefault();
    commitRename();
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    cancelRename();
  }
}

function onSidebarEsc(event: KeyboardEvent) {
  if (editingId.value) {
    event.stopPropagation();
    cancelRename();
    return;
  }
  emit("close");
}

function onTouchMove(event: TouchEvent) {
  if (press.value?.active || dragId.value) {
    event.preventDefault();
  }
}

onMounted(() => {
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("touchmove", onTouchMove, { passive: false });
});

onUnmounted(() => {
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("pointerup", onPointerUp);
  window.removeEventListener("pointercancel", onPointerUp);
  window.removeEventListener("touchmove", onTouchMove);
  document.body.classList.remove("is-dragging");
});
</script>

<template>
  <aside
    class="sidebar"
    :class="{ open }"
    role="presentation"
    @click.self="emit('close')"
    @keydown.esc="onSidebarEsc"
  >
    <div class="sidebar__panel">
      <div class="sidebar__brand">
        <button
          type="button"
          class="icon-btn sidebar-toggle"
          :aria-expanded="!collapsed"
          :aria-label="collapsed ? 'サイドバーを開く' : 'サイドバーを閉じる'"
          :title="collapsed ? 'サイドバーを開く' : 'サイドバーを閉じる'"
          @click="emit('toggle')"
        >
          ☰
        </button>
        <button
          type="button"
          aria-label="閉じる"
          class="icon-btn sidebar__close"
          @click="emit('close')"
        >
          ×
        </button>
      </div>
      <nav
        class="sidebar__nav"
        :aria-hidden="collapsed ? true : undefined"
        :inert="collapsed ? true : undefined"
      >
        <button
          type="button"
          class="nav-item nav-item--all"
          :class="{ active: isActive({ kind: 'all' }), 'drop-target': dropAll }"
          aria-label="すべて"
          data-drop-all="1"
          title="すべて"
          @click="emit('select', { kind: 'all' })"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z" />
          </svg>
          <span>すべて</span>
        </button>

        <TransitionGroup class="nav-list" name="nav" tag="div">
          <div
            v-for="tab in orderedTabs"
            :key="tab.id"
            class="nav-item nav-item--tab"
            :class="{
              active: isActive({ kind: 'tab', tabId: tab.id }),
              dragging: dragId === tab.id,
              editing: editingId === tab.id,
              'drop-target': dropTabId === tab.id,
            }"
            :data-tab-id="tab.id"
            @pointerdown="onPointerDown($event, tab.id)"
            @contextmenu.prevent
          >
            <input
              v-if="editingId === tab.id"
              :ref="setRenameInput"
              v-model="editName"
              aria-label="タブ名"
              class="nav-item__rename"
              type="text"
              @pointerdown.stop
              @click.stop
              @keydown="onRenameKeydown"
              @blur="commitRename"
            />
            <button v-else type="button" class="nav-item__name" @click="onTabClick(tab)">
              {{ tab.name }}
            </button>
            <button
              v-if="editingId !== tab.id"
              type="button"
              class="icon-btn nav-item__rename-btn"
              :aria-label="`「${tab.name}」の名前変更`"
              title="名前変更"
              @pointerdown.stop
              @click.stop="startRename(tab)"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path
                  d="M4 17.2V20h2.8l8.3-8.3-2.8-2.8L4 17.2zM19.7 7.3a1 1 0 0 0 0-1.4l-1.6-1.6a1 1 0 0 0-1.4 0l-1.3 1.3 2.8 2.8 1.5-1.1z"
                />
              </svg>
            </button>
          </div>
        </TransitionGroup>

        <button
          type="button"
          aria-label="タブを追加"
          class="nav-item nav-item--add"
          title="タブを追加"
          @click="emit('createTab')"
        >
          ＋
        </button>
      </nav>
      <nav
        aria-label="システム"
        class="sidebar__system"
        :aria-hidden="collapsed ? true : undefined"
        :inert="collapsed ? true : undefined"
      >
        <button
          type="button"
          class="nav-item nav-item--system"
          :class="{ active: isActive({ kind: 'archive' }) }"
          aria-label="アーカイブ"
          title="アーカイブ"
          @click="emit('select', { kind: 'archive' })"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M4 4h16v4H4V4zm1 6h14v10H5V10zm4 2v2h6v-2H9z" />
          </svg>
          <span>アーカイブ</span>
        </button>
        <button
          type="button"
          class="nav-item nav-item--system"
          :class="{ active: isActive({ kind: 'trash' }) }"
          aria-label="ゴミ箱"
          title="ゴミ箱"
          @click="emit('select', { kind: 'trash' })"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M9 3h6l1 2h5v2H3V5h5l1-2zm-3 6h12l-1 12H7L6 9zm3 2v8h2v-8H9zm4 0v8h2v-8h-2z" />
          </svg>
          <span>ゴミ箱</span>
        </button>
      </nav>
    </div>
  </aside>
</template>
