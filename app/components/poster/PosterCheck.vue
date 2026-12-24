<script setup>
// On/off row.
defineProps({ label: { type: String, required: true } });
const model = defineModel({ type: Boolean, required: true });
</script>

<template>
  <label
    class="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 text-[14px] font-medium text-muted dark:text-night-muted"
  >
    {{ label }}
    <input v-model="model" type="checkbox" class="h-6 w-6 flex-none cursor-pointer accent-royal dark:accent-periwinkle" />
  </label>
</template>
