<script setup>
// The product table of an order. With `editable` it changes the lines it is
// given; the form they belong to saves them.
const props = defineProps({
  lines: { type: Array, required: true },
  costs: { type: Array, required: true },
  editable: Boolean,
});
const { t } = useLocale();
const { data } = useSales();

const labels = computed(() => ({
  size: t("sales.col.size"),
  quantity: t("sales.col.quantity"),
  sellPrice: t("sales.col.sellPrice"),
  itemCost: t("sales.col.itemCost"),
  ...Object.fromEntries(props.costs.map((c) => [costColumn(c), costName(c, t)])),
  totalCost: t("sales.col.itemTotalCost"),
  profit: t("sales.col.itemProfit"),
  lineProfit: t("sales.col.lineProfit"),
}));
const columns = computed(() =>
  productColumns(props.costs).map((id) => ({ id, label: labels.value[id] })),
);
const isShown = (id) => !data.value.hiddenColumns.products.includes(id);
const shownCosts = computed(() => props.costs.filter((c) => isShown(costColumn(c))));

const numbers = computed(() => props.lines.map((line) => lineNumbers(line, props.costs)));
const totals = computed(() => linesTotals(props.lines, props.costs));

const setTyped = (line, costId, value) => {
  if (value === null) delete line.typed[costId];
  else line.typed[costId] = value;
};
const remove = (line) => {
  props.lines.splice(props.lines.indexOf(line), 1);
};

// Sizes to pick from, while the catalogue still has the product.
const sizes = ref({});
watch(
  () => props.editable && props.lines.map((l) => l.product.id).join(),
  async (ids) => {
    if (!ids) return;
    for (const { product } of [...props.lines]) {
      const found = await getProductById(product.id).catch(() => null);
      sizes.value[product.id] = (found?.sizes || []).map((s) => s.value);
    }
  },
  { immediate: true },
);
</script>

<template>
  <div>
    <div class="mb-3 flex flex-wrap items-center justify-end gap-2">
      <slot />
      <SalesColumns table="products" :columns="columns" />
    </div>
    <div class="table-box" tabindex="0" role="region" :aria-label="t('sales.products')">
      <table class="table" :class="{ 'table--edit': editable }">
        <thead>
          <tr>
            <th scope="col" class="table__name">{{ t("sales.col.product") }}</th>
            <th v-if="isShown('size')" scope="col">{{ labels.size }}</th>
            <th v-if="isShown('quantity')" scope="col" class="num">{{ labels.quantity }}</th>
            <th v-if="isShown('sellPrice')" scope="col" class="num">{{ labels.sellPrice }}</th>
            <th v-if="isShown('itemCost')" scope="col" class="num">{{ labels.itemCost }}</th>
            <th v-for="cost in shownCosts" :key="cost.id" scope="col" class="num">
              {{ labels[costColumn(cost)] }}
              <span v-if="cost.type === 'percent'" class="block font-normal">{{ cost.value }}%</span>
            </th>
            <th v-if="isShown('totalCost')" scope="col" class="num">{{ labels.totalCost }}</th>
            <th v-if="isShown('profit')" scope="col" class="num">{{ labels.profit }}</th>
            <th v-if="isShown('lineProfit')" scope="col" class="num">{{ labels.lineProfit }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(line, i) in lines" :key="line.id">
            <th scope="row" class="table__name">
              <div class="product">
                <img
                  v-if="line.product.image"
                  :src="resizeImage(line.product.image, { w: 120 })"
                  alt=""
                  loading="lazy"
                  referrerpolicy="no-referrer"
                  class="product__photo"
                />
                <div class="min-w-0">
                  <a
                    v-if="/^https?:/.test(line.product.link)"
                    :href="line.product.link"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="product__name hover:underline"
                    >{{ line.product.name }}</a
                  >
                  <span v-else class="product__name">{{ line.product.name }}</span>
                  <button
                    v-if="editable"
                    type="button"
                    class="product__remove"
                    :aria-label="t('sales.lineRemoveAria', { name: line.product.name })"
                    @click="remove(line)"
                  >
                    {{ t("common.remove") }}
                  </button>
                </div>
              </div>
            </th>
            <td v-if="isShown('size')">
              <template v-if="editable">
                <input
                  v-model="line.size"
                  type="text"
                  autocomplete="off"
                  class="field__input w-20"
                  :list="sizes[line.product.id]?.length ? `sizes-${line.id}` : undefined"
                  :aria-label="labels.size"
                />
                <datalist v-if="sizes[line.product.id]?.length" :id="`sizes-${line.id}`">
                  <option v-for="size in sizes[line.product.id]" :key="size" :value="size" />
                </datalist>
              </template>
              <template v-else>{{ line.size || "–" }}</template>
            </td>
            <td v-if="isShown('quantity')" class="num">
              <SalesAmountInput
                v-if="editable"
                v-model="line.quantity"
                integer
                required
                class="!w-16"
                :label="labels.quantity"
              />
              <template v-else>{{ formatAmount(line.quantity) }}</template>
            </td>
            <td v-if="isShown('sellPrice')" class="num">
              <SalesAmountInput
                v-if="editable"
                v-model="line.sellPrice"
                required
                :label="labels.sellPrice"
              />
              <template v-else>{{ formatAmount(line.sellPrice) }}</template>
            </td>
            <td v-if="isShown('itemCost')" class="num">
              <SalesAmountInput v-if="editable" v-model="line.itemCost" :label="labels.itemCost" />
              <template v-else>{{ formatAmount(line.itemCost) }}</template>
            </td>
            <td v-for="cost in shownCosts" :key="cost.id" class="num">
              <template v-if="editable">
                <SalesAmountInput
                  :model-value="numbers[i].extras[cost.id].value"
                  :class="{ 'field__input--typed': numbers[i].extras[cost.id].typed }"
                  :label="labels[costColumn(cost)]"
                  @update:model-value="setTyped(line, cost.id, $event)"
                />
                <button
                  v-if="numbers[i].extras[cost.id].typed"
                  type="button"
                  class="typed-reset"
                  :aria-label="
                    t('sales.typedResetAria', {
                      name: labels[costColumn(cost)],
                      amount: formatAmount(numbers[i].extras[cost.id].calculated),
                    })
                  "
                  @click="setTyped(line, cost.id, null)"
                >
                  <UIcon name="i-heroicons-arrow-uturn-left" size="13" aria-hidden="true" />
                  {{ formatAmount(numbers[i].extras[cost.id].calculated) }}
                </button>
              </template>
              <span
                v-else-if="numbers[i].extras[cost.id].typed"
                class="typed"
                :title="t('sales.typed')"
              >
                {{ formatAmount(numbers[i].extras[cost.id].value) }}
                <span class="block text-[12px]">{{ t("sales.typed") }}</span>
              </span>
              <template v-else>{{ formatAmount(numbers[i].extras[cost.id].value) }}</template>
            </td>
            <td v-if="isShown('totalCost')" class="num">{{ formatAmount(numbers[i].totalCost) }}</td>
            <td v-if="isShown('profit')" class="num">{{ formatAmount(numbers[i].profit) }}</td>
            <td v-if="isShown('lineProfit')" class="num font-semibold">
              {{ formatAmount(numbers[i].lineProfit) }}
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" class="table__name">{{ t("sales.totals") }}</th>
            <td v-if="isShown('size')" />
            <td v-if="isShown('quantity')" class="num">{{ formatAmount(totals.quantity) }}</td>
            <td v-if="isShown('sellPrice')" class="num">{{ formatAmount(totals.sales) }}</td>
            <td v-if="isShown('itemCost')" class="num">{{ formatAmount(totals.itemCost) }}</td>
            <td v-for="cost in shownCosts" :key="cost.id" class="num">
              {{ formatAmount(totals.extras[cost.id]) }}
            </td>
            <td v-if="isShown('totalCost')" class="num">{{ formatAmount(totals.totalCost) }}</td>
            <td v-if="isShown('profit')" class="num">{{ formatAmount(totals.lineProfit) }}</td>
            <td v-if="isShown('lineProfit')" class="num">{{ formatAmount(totals.lineProfit) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p class="field__hint mt-2">{{ t("sales.totalsHint") }}</p>
  </div>
</template>

<style lang="postcss" scoped>
.product {
  @apply flex flex-col items-start gap-1.5 sm:flex-row sm:gap-3;
}
.product__photo {
  @apply h-11 w-11 flex-none rounded-lg bg-photo object-cover;
}
.product__name {
  @apply line-clamp-3 break-words text-[14px] font-medium leading-snug;
}
.product__remove {
  @apply -ml-1 min-h-[32px] rounded-full px-1 text-[13px] font-normal text-muted underline underline-offset-2 hover:text-alizarin-crimson-700 dark:text-night-muted dark:hover:text-alizarin-crimson-300;
}
.table .field__input {
  @apply w-24;
}
.typed {
  @apply inline-block rounded-lg bg-gold-soft px-2 py-1 text-gold-text ring-1 ring-gold dark:bg-gold/15 dark:text-night-gold;
}
.typed-reset {
  @apply ml-auto mt-1 flex min-h-[28px] leading-none items-center gap-1 rounded-full px-1.5 text-[13px] text-gold-text hover:bg-gold-soft dark:text-night-gold dark:hover:bg-gold/15;
}
</style>
