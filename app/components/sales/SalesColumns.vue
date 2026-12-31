<script setup>
// "Columns" menu: a checkbox per column of one table.
const props = defineProps({
  table: { type: String, required: true }, // "products" or "orders"
  columns: { type: Array, required: true }, // [{ id, label }]
});
const { t } = useLocale();
const { data, saveQuietly } = useSales();

const open = ref(false);
const root = ref(null);
const button = ref(null);
onClickOutside(root, () => (open.value = false));
const close = () => {
  open.value = false;
  button.value?.focus();
};

const hidden = computed(() => data.value.hiddenColumns[props.table]);
const hiddenHere = computed(() => props.columns.filter((c) => hidden.value.includes(c.id)).length);
const toggle = (event, id) => {
  saveQuietly(setColumnShown, props.table, id, event.target.checked);
  // A failed save leaves the column as it was.
  event.target.checked = !hidden.value.includes(id);
};
</script>

<template>
  <div ref="root" class="relative" @keydown.esc.stop="close">
    <button
      ref="button"
      type="button"
      class="btn btn--line"
      :aria-expanded="open"
      @click="open = !open"
    >
      <UIcon name="i-heroicons-view-columns" size="18" aria-hidden="true" />
      {{ hiddenHere ? t("sales.columnsHidden", { n: hiddenHere }) : t("sales.columns") }}
    </button>
    <div v-if="open" class="menu" role="group" :aria-label="t('sales.columns')">
      <label v-for="column in columns" :key="column.id" class="menu__row">
        <input
          type="checkbox"
          class="menu__check"
          :checked="!hidden.includes(column.id)"
          @change="toggle($event, column.id)"
        />
        <span class="min-w-0 break-words">{{ column.label }}</span>
      </label>
      <div class="menu__reset">
        <button
          type="button"
          class="text-btn w-full"
          :disabled="!hidden.length"
          @click="saveQuietly(resetColumns, table)"
        >
          {{ t("sales.columnsReset") }}
        </button>
      </div>
    </div>
  </div>
</template>

<style lang="postcss" scoped>
.menu {
  @apply absolute right-0 top-full z-30 mt-2 max-h-[60vh] w-60 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-gold-line bg-white p-2 pb-0 shadow-[0_12px_32px_rgba(46,36,40,0.14)] dark:border-midnight-line dark:bg-midnight-surface;
}
/* Stays in sight while the list scrolls. */
.menu__reset {
  @apply sticky bottom-0 -mx-2 mt-1 border-t border-gold-line bg-white p-1.5 dark:border-midnight-line dark:bg-midnight-surface;
}
.menu__row {
  @apply flex min-h-[40px] cursor-pointer items-center gap-3 rounded-xl px-2.5 text-[15px] hover:bg-mist dark:hover:bg-midnight;
}
.menu__check {
  @apply h-[18px] w-[18px] flex-none accent-royal dark:accent-periwinkle;
}
</style>
