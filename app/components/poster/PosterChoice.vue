<script setup>
// Pick one of a few options, shown as tiles. Native radios, so the arrow keys
// work. The default slot draws an option; without it the label is shown.
defineProps({
  legend: { type: String, required: true },
  // [{ value, label }]
  options: { type: Array, required: true },
  columns: { type: Number, default: 3 },
  hideLegend: { type: Boolean, default: false },
});
const model = defineModel({ type: [String, Number], required: true });
const name = useId();
</script>

<template>
  <fieldset class="min-w-0">
    <legend
      :class="hideLegend ? 'sr-only' : 'mb-1.5 text-[14px] font-medium text-muted dark:text-night-muted'"
    >
      {{ legend }}
    </legend>
    <div class="grid gap-2" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
      <label
        v-for="option in options"
        :key="option.value"
        class="relative flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border border-sky bg-white px-1.5 py-1 text-center text-[15px] leading-tight text-navy transition hover:border-periwinkle has-[:checked]:border-royal has-[:checked]:bg-mist has-[:checked]:text-royal has-[:checked]:ring-1 has-[:checked]:ring-royal has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-periwinkle dark:border-midnight-line dark:bg-midnight dark:text-night-text dark:hover:border-periwinkle dark:has-[:checked]:border-periwinkle dark:has-[:checked]:bg-midnight dark:has-[:checked]:text-night-price dark:has-[:checked]:ring-periwinkle"
      >
        <input v-model="model" type="radio" :name="name" :value="option.value" class="sr-only" />
        <slot :option="option">{{ option.label }}</slot>
      </label>
    </div>
  </fieldset>
</template>
