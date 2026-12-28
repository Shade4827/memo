<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";

const { mode, label, initial, confirmLabel } = defineProps<{
  mode: "name" | "confirm";
  label: string;
  initial?: string;
  confirmLabel: string;
}>();

const emit = defineEmits<{
  submit: [value: string];
  cancel: [];
}>();

const value = ref(initial ?? "");
const input = ref<HTMLInputElement | null>(null);

watch(
  () => initial,
  (next) => {
    value.value = next ?? "";
  },
);

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    emit("cancel");
  }
}

function submit() {
  if (mode === "name" && value.value.trim() === "") {
    return;
  }
  emit("submit", value.value.trim());
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  input.value?.focus();
  input.value?.select();
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <div
    class="dialog-backdrop dialog-backdrop--top"
    role="presentation"
    @click.self="emit('cancel')"
  >
    <section aria-modal="true" class="dialog dialog--compact" role="dialog" :aria-label="label">
      <header class="dialog__head">
        <h2>{{ label }}</h2>
        <button
          type="button"
          aria-label="閉じる"
          class="icon-btn"
          title="閉じる"
          @click="emit('cancel')"
        >
          ×
        </button>
      </header>
      <label v-if="mode === 'name'" class="field">
        <span class="sr-only">{{ label }}</span>
        <input ref="input" v-model="value" type="text" @keydown.enter.prevent="submit" />
      </label>
      <footer class="dialog__foot">
        <button
          type="button"
          class="primary"
          :class="{ danger: mode === 'confirm' }"
          @click="submit"
        >
          {{ confirmLabel }}
        </button>
      </footer>
    </section>
  </div>
</template>
