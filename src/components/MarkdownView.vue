<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { renderMarkdown } from "../markdown";

const { source } = defineProps<{
  source: string;
}>();

const root = ref<HTMLElement | null>(null);
const html = computed(() => renderMarkdown(source));

watch(
  [root, html],
  () => {
    if (root.value) {
      root.value.innerHTML = html.value;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div ref="root" class="markdown-body"></div>
</template>
