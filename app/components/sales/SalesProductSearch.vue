<script setup>
// Finds products in the store's index and hands the picked one to the order.
import websiteStore from "~~/stores/website";

const props = defineProps({
  lines: { type: Array, required: true },
});
const emit = defineEmits(["add"]);
const { t } = useLocale();

const MAX_SHOWN = 12;
const search = ref("");
const found = ref([]);
const total = ref(0);
const failed = ref(false);
const searched = ref(""); // what `found` belongs to

const run = async () => {
  const text = search.value.trim();
  if (!text) {
    found.value = [];
    searched.value = "";
    return;
  }
  try {
    failed.value = false;
    await loadProducts();
    const result = await searchProducts({
      shop: websiteStore.getters.selectedShop.id,
      search: text,
      perPage: MAX_SHOWN,
    });
    if (text !== search.value.trim()) return; // a newer search is on its way
    found.value = result.items;
    total.value = result.total;
    searched.value = text;
  } catch (e) {
    failed.value = true;
  }
};
watchDebounced(search, run, { debounce: 200 });
</script>

<template>
  <div>
    <input
      v-model="search"
      type="search"
      class="field__input"
      autocomplete="off"
      :placeholder="t('sales.productSearch')"
      :aria-label="t('sales.productSearch')"
    />
    <p v-if="failed" class="note note--bad mt-2" role="alert">{{ t("sales.productsFailed") }}</p>
    <p v-else-if="searched && !found.length" class="field__hint mt-2">
      {{ t("empty.noneQuery", { q: searched }) }}
    </p>
    <ul v-else-if="found.length" class="results">
      <li v-for="product in found" :key="product.id">
        <button type="button" class="pick-row" @click="emit('add', product)">
          <img
            :src="resizeImage(product.primaryImage, { w: 120 })"
            alt=""
            loading="lazy"
            class="h-11 w-11 flex-none rounded-lg bg-photo object-cover"
          />
          <span class="min-w-0 flex-1 text-[15px] leading-snug">{{ product.name }}</span>
          <span class="flex-none text-right text-[14px] tabular-nums">
            {{ formatBaht(Math.round(product.price_normalised)) }}
            <span
              v-if="quantityOf(props.lines, product.id)"
              class="block text-[13px] font-semibold text-gold-text dark:text-night-gold"
              >{{ t("sales.inOrder", { n: quantityOf(props.lines, product.id) }) }}</span
            >
          </span>
        </button>
      </li>
      <li v-if="total > found.length" class="field__hint px-3 py-2">
        {{ t("sales.productsMore", { n: total - found.length }) }}
      </li>
    </ul>
  </div>
</template>

<style lang="postcss" scoped>
.results {
  @apply mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-2xl border border-gold-line p-1 dark:border-midnight-line;
}
</style>
