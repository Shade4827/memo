<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";

import { partitionChecklist } from "../checklist";
import { memoHeading, stripLeadingH1 } from "../heading";
import { clampLineCount, fitChecklistPreview } from "../preview";
import type { Memo } from "../types";
import CheckBox from "./CheckBox.vue";
import MarkdownView from "./MarkdownView.vue";

const { memo, dragging } = defineProps<{
  memo: Memo;
  dragging?: boolean;
}>();

const emit = defineEmits<{
  open: [];
  pin: [];
  duplicate: [];
  archive: [];
  trash: [];
  restore: [];
  remove: [];
  toggleItem: [itemId: string, done: boolean];
  dragstart: [event: PointerEvent];
}>();

const heading = computed(() => memoHeading(memo));
const noteBody = computed(() => stripLeadingH1(memo.body));
const groups = computed(() => partitionChecklist(memo.checklist));
const filledItems = computed(() =>
  [...groups.value.open, ...groups.value.done].filter((item) => item.text.trim() !== ""),
);

const previewRef = ref<HTMLElement | null>(null);
const visibleCount = ref(filledItems.value.length);
const hiddenCount = computed(() => Math.max(0, filledItems.value.length - visibleCount.value));
const previewItems = computed(() => filledItems.value.slice(0, visibleCount.value));

let observer: ResizeObserver | null = null;

function measurePreview() {
  const preview = previewRef.value;
  if (!preview) {
    return;
  }
  if (memo.kind === "note") {
    const body = preview.querySelector(".markdown-body");
    if (!(body instanceof HTMLElement)) {
      return;
    }
    const lineHeight = Number.parseFloat(getComputedStyle(body).lineHeight) || 22;
    body.style.setProperty(
      "-webkit-line-clamp",
      String(clampLineCount(preview.clientHeight, lineHeight)),
    );
    body.style.setProperty("line-clamp", String(clampLineCount(preview.clientHeight, lineHeight)));
    return;
  }
  const sample = preview.querySelector("li[data-item]");
  const more = preview.querySelector(".checklist__more");
  const itemHeight = sample instanceof HTMLElement ? sample.getBoundingClientRect().height : 40;
  const moreHeight = more instanceof HTMLElement ? more.getBoundingClientRect().height : 24;
  const next = fitChecklistPreview(
    filledItems.value.length,
    preview.clientHeight,
    itemHeight || 40,
    moreHeight || 24,
  );
  if (next.visible !== visibleCount.value) {
    visibleCount.value = next.visible;
  }
}

async function scheduleMeasure() {
  await nextTick();
  measurePreview();
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    emit("open");
  }
}

function onCardClick(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest("a")) {
    return;
  }
  emit("open");
}

watch(
  () => [memo.id, memo.body, memo.kind, memo.checklist, filledItems.value.length] as const,
  () => {
    visibleCount.value = filledItems.value.length;
    void scheduleMeasure();
  },
);

onMounted(() => {
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(() => {
      measurePreview();
    });
    if (previewRef.value) {
      observer.observe(previewRef.value);
    }
  }
  void scheduleMeasure();
});

onUnmounted(() => {
  observer?.disconnect();
});
</script>

<template>
  <article
    class="memo-card"
    :class="{ dragging }"
    :data-memo-id="memo.id"
    role="button"
    tabindex="0"
    @click="onCardClick"
    @keydown="onKey"
    @pointerdown="emit('dragstart', $event)"
    @contextmenu.prevent
  >
    <header class="memo-card__head">
      <h3 v-if="heading">{{ heading }}</h3>
      <button
        v-if="!memo.trashed && !memo.archived"
        type="button"
        class="icon-btn"
        :aria-pressed="memo.pinned"
        :aria-label="memo.pinned ? '固定を解除' : '固定'"
        :title="memo.pinned ? '固定を解除' : '固定'"
        @click.stop="emit('pin')"
        @pointerdown.stop
      >
        {{ memo.pinned ? "◆" : "◇" }}
      </button>
    </header>
    <div ref="previewRef" class="memo-card__preview">
      <MarkdownView v-if="memo.kind === 'note' && noteBody" :source="noteBody" />
      <ul v-if="memo.kind !== 'note' && filledItems.length" class="checklist checklist--card">
        <li v-for="item in previewItems" :key="item.id" data-item :class="{ done: item.done }">
          <CheckBox
            :checked="item.done"
            :disabled="memo.trashed"
            @change="emit('toggleItem', item.id, $event)"
          />
          <span class="checklist__text">{{ item.text }}</span>
          <span v-if="memo.kind === 'quantity'" class="checklist__qty">×{{ item.quantity }}</span>
        </li>
        <li v-if="hiddenCount" class="checklist__more">+{{ hiddenCount }}</li>
      </ul>
    </div>
    <footer class="memo-card__foot">
      <div class="memo-card__actions" @click.stop @pointerdown.stop>
        <button
          type="button"
          aria-label="複製"
          class="icon-btn"
          title="複製"
          @click="emit('duplicate')"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M8 7h11v13H8V7zm-3 3H4v13h11v-1H5V10zm5-6h11v2H10V4zm0 0v2H8V4h2z" />
          </svg>
        </button>
        <template v-if="memo.trashed">
          <button
            type="button"
            aria-label="復元"
            class="icon-btn"
            title="復元"
            @click="emit('restore')"
          >
            ↺
          </button>
          <button
            type="button"
            aria-label="完全に削除"
            class="icon-btn danger"
            title="完全に削除"
            @click="emit('remove')"
          >
            ×
          </button>
        </template>
        <template v-else-if="memo.archived">
          <button
            type="button"
            aria-label="アーカイブ解除"
            class="icon-btn"
            title="アーカイブ解除"
            @click="emit('archive')"
          >
            ▤
          </button>
          <button
            type="button"
            aria-label="削除"
            class="icon-btn"
            title="削除"
            @click="emit('trash')"
          >
            ×
          </button>
        </template>
        <template v-else>
          <button
            type="button"
            aria-label="アーカイブ"
            class="icon-btn"
            title="アーカイブ"
            @click="emit('archive')"
          >
            ▤
          </button>
          <button
            type="button"
            aria-label="削除"
            class="icon-btn"
            title="削除"
            @click="emit('trash')"
          >
            ×
          </button>
        </template>
      </div>
    </footer>
  </article>
</template>
