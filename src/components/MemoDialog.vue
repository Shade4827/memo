<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from "vue";

import {
  emptyChecklistItem,
  filledChecklist,
  linesToChecklist,
  partitionChecklist,
  reorderChecklistGroup,
  sanitizeQuantity,
  setItemDone,
} from "../checklist";
import { attrFromPoint, movedFar, pointFromEvent } from "../drag";
import { headingFromBody, prependHeading, stripLeadingH1 } from "../heading";
import { applyMarkdownEnter, applyMarkdownLink, type TextEdit } from "../markdown-edit";
import type { ChecklistItem, Memo, MemoKind } from "../types";
import CheckBox from "./CheckBox.vue";
import MarkdownView from "./MarkdownView.vue";
import QuantityIcon from "./QuantityIcon.vue";

const { memo } = defineProps<{
  memo: Memo;
}>();

const emit = defineEmits<{
  close: [payload: { title: string; body: string; kind: MemoKind; checklist: ChecklistItem[] }];
}>();

const draft = reactive({
  title: "",
  body: "",
  kind: "note" as MemoKind,
  checklist: [] as ChecklistItem[],
  preview: false,
});

const doneOpen = ref(false);
const bodyInput = ref<HTMLTextAreaElement | null>(null);
const backdrop = ref<HTMLElement | null>(null);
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
  () => memo,
  () => {
    draft.title = memo.title || headingFromBody(memo.body);
    draft.body = memo.body;
    draft.kind = memo.kind;
    draft.checklist = memo.checklist.map((item) => ({ ...item }));
    if (draft.kind !== "note" && draft.checklist.length === 0) {
      draft.checklist = [emptyChecklistItem(crypto.randomUUID())];
    }
    draft.preview = Boolean(
      memo.title ||
      stripLeadingH1(memo.body).trim() ||
      headingFromBody(memo.body) ||
      memo.checklist.some((item) => item.text.trim() !== ""),
    );
    doneOpen.value = false;
  },
  { immediate: true },
);

const groups = computed(() => partitionChecklist(draft.checklist));
const payload = computed(() => {
  const title = draft.kind === "note" ? headingFromBody(draft.body) : draft.title.trim();
  return {
    title,
    body: draft.kind === "note" ? draft.body : title ? `# ${title}` : "",
    kind: draft.kind,
    checklist: draft.kind === "note" ? [] : filledChecklist(draft.checklist),
  };
});

function syncDraftFromDom() {
  const root = backdrop.value;
  if (!root) {
    return;
  }
  const title = root.querySelector<HTMLInputElement>("input.heading-input");
  if (title) {
    draft.title = title.value;
  }
  for (const item of draft.checklist) {
    const input = root.querySelector<HTMLInputElement>(`[data-check-input="${item.id}"]`);
    if (input) {
      item.text = input.value;
    }
    const quantity = root.querySelector<HTMLInputElement>(`[data-check-qty="${item.id}"]`);
    if (quantity && quantity.value.trim() !== "") {
      item.quantity = sanitizeQuantity(quantity.value);
    }
  }
}

function close() {
  syncDraftFromDom();
  emit("close", payload.value);
}

function showPreview() {
  syncDraftFromDom();
  draft.preview = true;
}

function showEditor() {
  draft.preview = false;
}

function applyBodyEdit(edit: TextEdit) {
  draft.body = edit.value;
  const input = bodyInput.value;
  if (input) {
    input.value = edit.value;
    input.setSelectionRange(edit.start, edit.end);
  }
  void nextTick(() => {
    const next = bodyInput.value;
    if (!next) {
      return;
    }
    next.value = edit.value;
    next.setSelectionRange(edit.start, edit.end);
  });
}

function onBodyKeydown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) {
    return;
  }
  const input = bodyInput.value;
  if (!input) {
    return;
  }
  if (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  ) {
    const edit = applyMarkdownEnter(input.value, input.selectionStart, input.selectionEnd);
    if (!edit) {
      return;
    }
    event.preventDefault();
    applyBodyEdit(edit);
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const value = input.value;
    const edit = applyMarkdownLink(value, start, end);
    applyBodyEdit(edit);
    void Promise.resolve(navigator.clipboard?.readText() ?? "")
      .catch(() => "")
      .then((clipboardUrl) => {
        const current = bodyInput.value;
        if (!current || current.value !== edit.value) {
          return;
        }
        const filled = applyMarkdownLink(value, start, end, clipboardUrl);
        if (filled.value !== edit.value) {
          applyBodyEdit(filled);
        }
        bodyInput.value?.focus();
      });
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && !dragId.value) {
    close();
  }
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

function onHandlePointerDown(event: PointerEvent, id: string) {
  if (event.button !== 0 || draft.preview) {
    return;
  }
  event.preventDefault();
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
  if (lastReorderAt.value && !movedFar(lastReorderAt.value, point, 12)) {
    return;
  }
  const over = attrFromPoint(point.x, point.y, "data-check-id");
  if (!over || !dragId.value) {
    return;
  }
  const next = reorderChecklistGroup(draft.checklist, dragId.value, over);
  if (next.map((item) => item.id).join() !== draft.checklist.map((item) => item.id).join()) {
    draft.checklist = next;
    lastReorderAt.value = point;
  }
}

function onPointerUp(event: PointerEvent) {
  if (!press.value || press.value.pointerId !== event.pointerId) {
    return;
  }
  clearPress();
  dragId.value = null;
  lastReorderAt.value = null;
  document.body.classList.remove("is-dragging");
}

function onTouchMove(event: TouchEvent) {
  if (press.value?.active || dragId.value) {
    event.preventDefault();
  }
}

function syncViewport() {
  const el = backdrop.value;
  if (!el) {
    return;
  }
  const viewport = window.visualViewport;
  const height = Math.round(viewport?.height ?? window.innerHeight);
  const top = Math.round(viewport?.offsetTop ?? 0);
  el.style.setProperty("--dialog-vvh", `${height}px`);
  el.style.top = `${top}px`;
  el.style.height = `${height}px`;
  el.style.bottom = "auto";
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  window.addEventListener("resize", syncViewport);
  window.visualViewport?.addEventListener("resize", syncViewport);
  window.visualViewport?.addEventListener("scroll", syncViewport);
  syncViewport();
  if (!draft.preview) {
    if (draft.kind === "note") {
      void nextTick(() => {
        bodyInput.value?.focus();
      });
    } else {
      const first = groups.value.open[0];
      if (first) {
        void focusItem(first.id);
      }
    }
  }
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("pointerup", onPointerUp);
  window.removeEventListener("pointercancel", onPointerUp);
  window.removeEventListener("touchmove", onTouchMove);
  window.removeEventListener("resize", syncViewport);
  window.visualViewport?.removeEventListener("resize", syncViewport);
  window.visualViewport?.removeEventListener("scroll", syncViewport);
  document.body.classList.remove("is-dragging");
});

async function focusItem(id: string) {
  await nextTick();
  document.querySelector<HTMLInputElement>(`[data-check-input="${id}"]`)?.focus();
}

function addCheckItem(afterId?: string) {
  syncDraftFromDom();
  draft.preview = false;
  const item = emptyChecklistItem(crypto.randomUUID());
  if (afterId) {
    const index = draft.checklist.findIndex((entry) => entry.id === afterId);
    draft.checklist.splice(index < 0 ? draft.checklist.length : index + 1, 0, item);
  } else {
    const open = draft.checklist.filter((entry) => !entry.done);
    const finished = draft.checklist.filter((entry) => entry.done);
    draft.checklist = [...open, item, ...finished];
  }
  void focusItem(item.id);
}

function removeCheckItem(id: string) {
  draft.checklist = draft.checklist.filter((item) => item.id !== id);
  if (draft.kind !== "note" && draft.checklist.length === 0) {
    addCheckItem();
  }
}

function onItemEnter(item: ChecklistItem, event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) {
    return;
  }
  event.preventDefault();
  syncDraftFromDom();
  if (draft.preview) {
    return;
  }
  if (item.text.trim() === "") {
    return;
  }
  addCheckItem(item.id);
}

function toggleItem(item: ChecklistItem, done: boolean) {
  draft.checklist = setItemDone(draft.checklist, item.id, done);
}

function bumpQuantity(item: ChecklistItem, delta: number) {
  item.quantity = sanitizeQuantity(item.quantity + delta);
}

function onQuantityInput(item: ChecklistItem, event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (value.trim() === "") {
    return;
  }
  item.quantity = sanitizeQuantity(value);
}

function onQuantityBlur(item: ChecklistItem) {
  syncDraftFromDom();
  item.quantity = sanitizeQuantity(item.quantity);
}

function setKind(next: MemoKind) {
  syncDraftFromDom();
  if (next === draft.kind) {
    return;
  }
  if (draft.kind === "note" && next !== "note") {
    draft.title = headingFromBody(draft.body) || draft.title;
    if (!draft.checklist.some((item) => item.text.trim() !== "")) {
      draft.checklist = linesToChecklist(draft.body, () => crypto.randomUUID());
    }
    draft.body = draft.title ? `# ${draft.title}` : "";
  } else if (draft.kind !== "note" && next === "note") {
    const lines = draft.checklist
      .map((item) => item.text.trim())
      .filter((text) => text !== "")
      .join("\n");
    draft.body = prependHeading(draft.title, lines);
  }
  if (next !== "note" && draft.checklist.length === 0) {
    draft.checklist = [emptyChecklistItem(crypto.randomUUID())];
  }
  draft.kind = next;
  draft.preview = false;
}
</script>

<template>
  <div ref="backdrop" class="dialog-backdrop" role="presentation" @click.self="close">
    <section aria-label="編集" aria-modal="true" class="dialog dialog--memo" role="dialog">
      <header class="dialog__head">
        <div class="dialog__head-actions">
          <div aria-label="表示切替" class="segmented" role="group">
            <button
              type="button"
              aria-label="編集"
              class="icon-btn"
              title="編集"
              :aria-pressed="!draft.preview"
              @click="showEditor"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path
                  d="M4 20h4l10-10-4-4L4 16v4zm12.5-13.5 1.8-1.8a1 1 0 0 1 1.4 0l1.6 1.6a1 1 0 0 1 0 1.4L19.5 9.5l-3-3z"
                />
              </svg>
            </button>
            <button
              type="button"
              aria-label="表示"
              class="icon-btn"
              title="表示"
              :aria-pressed="draft.preview"
              @click="showPreview"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path
                  d="M12 5c5.5 0 9.5 4.5 10.5 7-1 2.5-5 7-10.5 7S2.5 14.5 1.5 12C2.5 9.5 6.5 5 12 5zm0 2.2A4.8 4.8 0 1 0 12 17a4.8 4.8 0 0 0 0-9.8zm0 2.3A2.5 2.5 0 1 1 12 14a2.5 2.5 0 0 1 0-5z"
                />
              </svg>
            </button>
          </div>
          <div aria-label="種類" class="segmented" role="group">
            <button
              type="button"
              aria-label="ノート"
              class="icon-btn"
              title="ノート"
              :aria-pressed="draft.kind === 'note'"
              @click="setKind('note')"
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
              class="icon-btn"
              title="リスト"
              :aria-pressed="draft.kind === 'checklist'"
              @click="setKind('checklist')"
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
              class="icon-btn"
              title="数量"
              :aria-pressed="draft.kind === 'quantity'"
              @click="setKind('quantity')"
            >
              <QuantityIcon />
            </button>
          </div>
        </div>
        <button type="button" aria-label="閉じる" class="icon-btn" title="閉じる" @click="close">
          ×
        </button>
      </header>
      <div class="dialog__scroll">
        <template v-if="draft.kind === 'note'">
          <label v-if="!draft.preview" class="field dialog__editor">
            <span class="sr-only">本文</span>
            <textarea
              ref="bodyInput"
              v-model="draft.body"
              class="dialog__body"
              @keydown="onBodyKeydown"
            ></textarea>
          </label>
          <MarkdownView v-else class="dialog__preview" :source="draft.body" />
        </template>
        <template v-else>
          <label v-if="!draft.preview" class="field">
            <span class="sr-only">見出し</span>
            <input
              v-model="draft.title"
              class="heading-input"
              type="text"
              @blur="syncDraftFromDom"
            />
          </label>
          <h1 v-else class="heading-view">{{ draft.title }}</h1>
        </template>
        <div v-if="draft.kind !== 'note'" class="dialog__checks">
          <TransitionGroup class="check-list" name="check" tag="div">
            <div
              v-for="item in groups.open"
              :key="item.id"
              class="check-row"
              :class="{
                dragging: dragId === item.id,
                'check-row--qty': draft.kind === 'quantity',
                'check-row--preview': draft.preview,
              }"
              :data-check-id="item.id"
            >
              <button
                v-if="!draft.preview"
                type="button"
                aria-label="並べ替え"
                class="icon-btn check-handle"
                title="並べ替え"
                @pointerdown="onHandlePointerDown($event, item.id)"
                @contextmenu.prevent
              >
                ≡
              </button>
              <CheckBox :checked="item.done" @change="toggleItem(item, $event)" />
              <input
                v-model="item.text"
                aria-label="項目"
                :data-check-input="item.id"
                type="text"
                :readonly="draft.preview"
                @blur="syncDraftFromDom"
                @keydown.enter="onItemEnter(item, $event)"
              />
              <div v-if="draft.kind === 'quantity'" class="qty">
                <button
                  type="button"
                  aria-label="減らす"
                  class="icon-btn"
                  title="減らす"
                  :disabled="draft.preview || item.quantity <= 1"
                  @click="bumpQuantity(item, -1)"
                >
                  −
                </button>
                <input
                  :value="item.quantity"
                  aria-label="数量"
                  :data-check-qty="item.id"
                  inputmode="numeric"
                  type="text"
                  :readonly="draft.preview"
                  @input="onQuantityInput(item, $event)"
                  @blur="onQuantityBlur(item)"
                />
                <button
                  type="button"
                  aria-label="増やす"
                  class="icon-btn"
                  title="増やす"
                  :disabled="draft.preview"
                  @click="bumpQuantity(item, 1)"
                >
                  ＋
                </button>
              </div>
              <button
                v-if="!draft.preview"
                type="button"
                aria-label="項目を削除"
                class="icon-btn"
                title="項目を削除"
                @click="removeCheckItem(item.id)"
              >
                ×
              </button>
            </div>
          </TransitionGroup>
          <button
            type="button"
            aria-label="項目を追加"
            class="icon-btn check-add"
            title="項目を追加"
            @click="addCheckItem()"
          >
            ＋
          </button>
          <div v-if="groups.done.length" class="check-done">
            <button
              type="button"
              class="done-toggle"
              :aria-expanded="doneOpen"
              aria-label="完了"
              title="完了"
              @click="doneOpen = !doneOpen"
            >
              <span>{{ doneOpen ? "▾" : "▸" }}</span>
              <span>完了 {{ groups.done.length }}</span>
            </button>
            <div class="group-body" :class="{ collapsed: !doneOpen }">
              <div class="group-body__inner">
                <TransitionGroup class="check-list" name="check" tag="div">
                  <div
                    v-for="item in groups.done"
                    :key="item.id"
                    class="check-row done"
                    :class="{
                      dragging: dragId === item.id,
                      'check-row--qty': draft.kind === 'quantity',
                      'check-row--preview': draft.preview,
                    }"
                    :data-check-id="item.id"
                  >
                    <button
                      v-if="!draft.preview"
                      type="button"
                      aria-label="並べ替え"
                      class="icon-btn check-handle"
                      title="並べ替え"
                      @pointerdown="onHandlePointerDown($event, item.id)"
                      @contextmenu.prevent
                    >
                      ≡
                    </button>
                    <CheckBox :checked="item.done" @change="toggleItem(item, $event)" />
                    <input
                      v-model="item.text"
                      aria-label="項目"
                      :data-check-input="item.id"
                      type="text"
                      :readonly="draft.preview"
                      @blur="syncDraftFromDom"
                      @keydown.enter="onItemEnter(item, $event)"
                    />
                    <div v-if="draft.kind === 'quantity'" class="qty">
                      <button
                        type="button"
                        aria-label="減らす"
                        class="icon-btn"
                        title="減らす"
                        :disabled="draft.preview || item.quantity <= 1"
                        @click="bumpQuantity(item, -1)"
                      >
                        −
                      </button>
                      <input
                        :value="item.quantity"
                        aria-label="数量"
                        :data-check-qty="item.id"
                        inputmode="numeric"
                        type="text"
                        :readonly="draft.preview"
                        @input="onQuantityInput(item, $event)"
                        @blur="onQuantityBlur(item)"
                      />
                      <button
                        type="button"
                        aria-label="増やす"
                        class="icon-btn"
                        title="増やす"
                        :disabled="draft.preview"
                        @click="bumpQuantity(item, 1)"
                      >
                        ＋
                      </button>
                    </div>
                    <button
                      v-if="!draft.preview"
                      type="button"
                      aria-label="項目を削除"
                      class="icon-btn"
                      title="項目を削除"
                      @click="removeCheckItem(item.id)"
                    >
                      ×
                    </button>
                  </div>
                </TransitionGroup>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
