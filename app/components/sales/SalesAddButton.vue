<script setup>
// Admin only, on product cards: puts the product in the draft order.
const props = defineProps({
  product: { type: Object, required: true },
});
const { t } = useLocale();
const { draft, draftProblem, addToDraft } = useSales();

const count = computed(() => quantityOf(draft.value.lines, props.product.id));
const failed = ref(false);
const add = () => {
  failed.value = !addToDraft(props.product);
};
</script>

<template>
  <div class="mt-2">
    <button
      type="button"
      class="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border border-gold px-2 text-[14px] font-semibold text-gold-text transition hover:bg-gold-soft active:scale-[0.97] dark:text-night-gold dark:hover:bg-gold/15"
      :aria-label="t('sales.addAria', { name: product.name })"
      @click="add"
    >
      <UIcon name="i-heroicons-clipboard-document-list" size="16" class="flex-none" aria-hidden="true" />
      <span aria-live="polite">{{ count ? t("sales.inOrder", { n: count }) : t("sales.add") }}</span>
    </button>
    <p v-if="failed" role="alert" class="mt-1 text-[13px] text-alizarin-crimson-700 dark:text-alizarin-crimson-300">
      {{ draftProblem ? t("sales.addBroken") : t("sales.error.storage") }}
    </p>
  </div>
</template>
