<script setup lang="ts">
const { checked, disabled } = defineProps<{
  checked: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  change: [checked: boolean];
}>();
</script>

<template>
  <label class="check" @click.stop @pointerdown.stop>
    <input
      aria-label="完了"
      class="check__input"
      type="checkbox"
      :checked="checked"
      :disabled="disabled"
      @change="emit('change', ($event.target as HTMLInputElement).checked)"
    />
    <span aria-hidden="true" class="check__box">
      <svg viewBox="0 0 16 16">
        <path class="check__mark" d="M3.4 8.3 6.5 11.3 12.6 4.7" />
      </svg>
    </span>
  </label>
</template>
