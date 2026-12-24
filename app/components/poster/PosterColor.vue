<script setup>
// Colour picker row: label, hex value and a swatch that opens the picker.
defineProps({ label: { type: String, required: true } });
const model = defineModel({ type: String, required: true });
</script>

<template>
  <label
    class="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 text-[14px] font-medium text-muted dark:text-night-muted"
  >
    {{ label }}
    <span class="flex flex-none items-center gap-2.5">
      <span class="font-normal uppercase tabular-nums text-navy dark:text-night-text">{{ model }}</span>
      <input
        v-model="model"
        type="color"
        class="h-10 w-14 cursor-pointer appearance-none rounded-xl border border-sky bg-transparent p-0 dark:border-night-muted/50 [&::-moz-color-swatch]:rounded-[10px] [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-1 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-0"
      />
    </span>
  </label>
</template>
