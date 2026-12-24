<script setup>
// Collapsible card for one group of poster controls.
defineProps({
  title: { type: String, required: true },
  open: { type: Boolean, default: false },
});
</script>

<template>
  <details
    :open="open"
    class="group/section rounded-[20px] border border-gold-line bg-white dark:border-midnight-line dark:bg-midnight-surface"
  >
    <summary
      class="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 rounded-[20px] px-5 text-navy dark:text-night-text [&::-webkit-details-marker]:hidden"
    >
      <h2 class="text-[17px] font-semibold">{{ title }}</h2>
      <UIcon
        name="i-heroicons-chevron-down-20-solid"
        size="20"
        class="flex-none text-muted transition-transform group-open/section:rotate-180 dark:text-night-muted"
        aria-hidden="true"
      />
    </summary>
    <div class="px-5 pb-5 pt-1">
      <slot />
    </div>
  </details>
</template>
