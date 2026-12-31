<script setup>
const { t, locale } = useLocale();
const { data } = useSales();

// Kept while an order is open.
const filter = useState("sales-filter", () => "all");
const search = useState("sales-search", () => "");

const columns = computed(() =>
  ORDER_COLUMNS.map((id) => ({ id, label: t(`sales.col.${id}`) })),
);
const isShown = (id) => !data.value.hiddenColumns.orders.includes(id);

const customers = computed(() => new Map(data.value.customers.map((c) => [c.id, c])));
const matching = computed(() =>
  newestFirst(data.value.orders).filter((o) =>
    matchesCustomer(customers.value.get(o.customerId), search.value),
  ),
);
const filters = computed(() =>
  SALES_FILTERS.map((id) => ({
    id,
    count: matching.value.filter((o) => matchesSalesFilter(o, id)).length,
  })),
);
const rows = computed(() =>
  matching.value
    .filter((o) => matchesSalesFilter(o, filter.value))
    .map((order) => ({
      order,
      name: customers.value.get(order.customerId).name,
      numbers: orderNumbers(order),
    })),
);
const productsOf = ({ lines }) =>
  lines.length === 1
    ? lines[0].product.name
    : t("sales.productsAnd", { name: lines[0].product.name, count: lines.length - 1 });
</script>

<template>
  <div v-if="!data.orders.length" class="panel">
    <p class="text-[17px] font-semibold">{{ t("sales.empty") }}</p>
    <p class="mt-1 text-muted dark:text-night-muted">{{ t("sales.emptyHint") }}</p>
    <NuxtLink :to="{ hash: '#new' }" class="btn btn--gold mt-4">{{ t("sales.orderNew") }}</NuxtLink>
  </div>
  <div v-else>
    <div class="mb-4 flex flex-wrap items-center gap-2">
      <div class="flex flex-wrap gap-2" role="group" :aria-label="t('sales.filter')">
        <button
          v-for="f in filters"
          :key="f.id"
          type="button"
          class="filter-pill"
          :class="{ 'filter-pill--active': filter === f.id }"
          :aria-pressed="filter === f.id"
          @click="filter = f.id"
        >
          {{ t(`sales.filter.${f.id}`) }}
          <span class="tabular-nums opacity-70">{{ f.count }}</span>
        </button>
      </div>
      <input
        v-model="search"
        type="search"
        class="field__input !w-auto min-w-0 flex-1 basis-40 lg:ml-auto lg:max-w-xs"
        autocomplete="off"
        :placeholder="t('sales.customerSearch')"
        :aria-label="t('sales.customerSearch')"
      />
      <SalesColumns table="orders" :columns="columns" />
    </div>

    <p v-if="!rows.length" class="panel text-muted dark:text-night-muted">
      {{ t("sales.noMatch") }}
    </p>
    <div v-else class="table-box" tabindex="0" role="region" :aria-label="t('sales.tab.orders')">
      <table class="table">
        <thead>
          <tr>
            <th scope="col" class="table__name">{{ t("sales.col.customer") }}</th>
            <template v-for="column in columns" :key="column.id">
              <th
                v-if="isShown(column.id)"
                scope="col"
                :class="{
                  num: ['total', 'paid', 'owed', 'totalCost', 'profit'].includes(column.id),
                }"
              >
                {{ column.label }}
              </th>
            </template>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ order, name, numbers } in rows"
            :key="order.id"
            class="table__link"
            :class="{ 'table__row--off': numbers.cancelled }"
            @click="navigateTo({ hash: `#order/${order.id}` })"
          >
            <th scope="row" class="table__name">
              <NuxtLink
                :to="{ hash: `#order/${order.id}` }"
                class="line-clamp-2 break-words font-semibold underline-offset-2 hover:underline"
                @click.stop
                >{{ name }}</NuxtLink
              >
            </th>
            <td v-if="isShown('date')" class="whitespace-nowrap">
              {{ showDay(order.date, locale) }}
            </td>
            <td v-if="isShown('products')">
              <span class="line-clamp-2 w-44">{{ productsOf(order) }}</span>
            </td>
            <td v-if="isShown('total')" class="num">{{ formatAmount(numbers.total) }}</td>
            <td v-if="isShown('paid')" class="num">{{ formatAmount(numbers.paid) }}</td>
            <td v-if="isShown('owed')" class="num font-semibold">
              {{ formatAmount(numbers.owed) }}
            </td>
            <td v-if="isShown('totalCost')" class="num">{{ formatAmount(numbers.totalCost) }}</td>
            <td v-if="isShown('profit')" class="num">
              {{ numbers.profit === null ? t("sales.unknown") : formatAmount(numbers.profit) }}
            </td>
            <td v-if="isShown('paymentStatus')">
              <span class="block w-28">
                <template v-if="numbers.refund">{{
                  t("sales.toRefund", { amount: formatBaht(numbers.refund) })
                }}</template>
                <template v-else>
                  {{ t(`sales.pay.${numbers.paymentStatus}`) }}
                  <span v-if="numbers.overpaid" class="block text-[13px]">{{
                    t("sales.overBy", { amount: formatBaht(numbers.overpaid) })
                  }}</span>
                  <SalesSplit v-if="!numbers.cancelled" class="mt-1 !h-1.5" :numbers="numbers" />
                </template>
              </span>
            </td>
            <td v-if="isShown('status')" class="whitespace-nowrap">
              {{ t(`sales.status.${order.status}`) }}
            </td>
            <td v-if="isShown('tracking')">
              <span class="block max-w-[11rem] break-words">{{ order.tracking || "–" }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
