<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";

import { attrFromPoint, moveId, movedFar, pointFromEvent } from "../drag";
import type { Tab } from "../types";

const { tabs, locked } = defineProps<{
  tabs: Tab[];
  locked?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  createTab: [];
  renameTab: [tab: Tab];
  deleteTab: [tab: Tab];
  reorderTabs: [ids: string[]];
}>();

const localTabs = ref<Tab[]>([]);
const dragId = ref<string | null>(null);
const lastReorderAt = ref<{ x: number; y: number } | null>(null);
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
    if (dragId.value) {
      return;
    }
    localTabs.value = [...tabs].sort((a, b) => a.sortOrder - b.sortOrder);
  },
  { immediate: true, deep: true },
);

const orderedTabs = computed(() => [...localTabs.value].sort((a, b) => a.sortOrder - b.sortOrder));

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

function onPointerDown(event: PointerEvent, id: string) {
  if (event.button !== 0) {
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
  const ids = orderedTabs.value.map((tab) => tab.id);
  dragId.value = null;
  lastReorderAt.value = null;
  document.body.classList.remove("is-dragging");
  emit("reorderTabs", ids);
}

function onTouchMove(event: TouchEvent) {
  if (press.value?.active || dragId.value) {
    event.preventDefault();
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && !dragId.value && !locked) {
    emit("close");
  }
}

onMounted(() => {
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  window.addEventListener("keydown", onKeydown);
});

onUnmounted(() => {
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("pointerup", onPointerUp);
  window.removeEventListener("pointercancel", onPointerUp);
  window.removeEventListener("touchmove", onTouchMove);
  window.removeEventListener("keydown", onKeydown);
  document.body.classList.remove("is-dragging");
});
</script>

<template>
  <div class="dialog-backdrop" role="presentation" @click.self="emit('close')">
    <section aria-label="設定" aria-modal="true" class="dialog dialog--settings" role="dialog">
      <header class="dialog__head">
        <h2>設定</h2>
        <div class="dialog__head-actions">
          <button
            type="button"
            aria-label="タブを追加"
            class="icon-btn"
            title="タブを追加"
            @click="emit('createTab')"
          >
            ＋
          </button>
          <button
            type="button"
            aria-label="閉じる"
            class="icon-btn"
            title="閉じる"
            @click="emit('close')"
          >
            ×
          </button>
        </div>
      </header>

      <TransitionGroup class="nav-list" name="nav" tag="div">
        <div
          v-for="tab in orderedTabs"
          :key="tab.id"
          class="tab-row"
          :class="{ dragging: dragId === tab.id }"
          :data-tab-id="tab.id"
          @pointerdown="onPointerDown($event, tab.id)"
          @contextmenu.prevent
        >
          <span class="nav-item">{{ tab.name }}</span>
          <div class="tab-row__tools">
            <button
              type="button"
              aria-label="名前変更"
              class="icon-btn"
              title="名前変更"
              @click="emit('renameTab', tab)"
              @pointerdown.stop
            >
              ✎
            </button>
            <button
              type="button"
              aria-label="削除"
              class="icon-btn"
              title="削除"
              @click="emit('deleteTab', tab)"
              @pointerdown.stop
            >
              ×
            </button>
          </div>
        </div>
      </TransitionGroup>
    </section>
  </div>
</template>
