<script setup>
// Slider with its current value beside the label.
defineProps({
  label: { type: String, required: true },
  // { min, max, step } from POSTER_RANGES
  range: { type: Object, required: true },
  unit: { type: String, default: "%" },
});
const model = defineModel({ type: Number, required: true });
const id = useId();
</script>

<template>
  <div>
    <div class="flex items-baseline justify-between gap-3 text-[14px]">
      <label :for="id" class="font-medium text-muted dark:text-night-muted">{{ label }}</label>
      <span class="tabular-nums text-navy dark:text-night-text" aria-hidden="true">
        {{ model }}{{ unit === "%" ? "%" : ` ${unit}` }}
      </span>
    </div>
    <input
      :id="id"
      v-model.number="model"
      type="range"
      :min="range.min"
      :max="range.max"
      :step="range.step || 1"
      :aria-valuetext="`${model} ${unit}`"
      class="block h-11 w-full cursor-pointer accent-royal dark:accent-periwinkle"
    />
  </div>
</template>
