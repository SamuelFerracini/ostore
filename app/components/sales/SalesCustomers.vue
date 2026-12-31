<script setup>
const { t } = useLocale();
const { data, save } = useSales();

const search = useState("sales-customer-search", () => "");
const rows = computed(() =>
  data.value.customers
    .filter((c) => matchesCustomer(c, search.value))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((customer) => ({ customer, numbers: customerNumbers(data.value.orders, customer.id) })),
);

const adding = ref(null);
const saveNew = () => {
  if (save(addCustomer, newSalesId(), adding.value)) adding.value = null;
};
useUnsavedGuard(
  () => !!adding.value && JSON.stringify(adding.value) !== JSON.stringify(customerForm()),
);
</script>

<template>
  <div>
    <form v-if="adding" class="panel mb-6 max-w-2xl" @submit.prevent="saveNew">
      <h2 class="panel__title">{{ t("sales.customerNew") }}</h2>
      <SalesCustomerFields :form="adding" />
      <div class="mt-4 flex flex-wrap gap-2">
        <button type="submit" class="btn btn--gold" :disabled="!adding.name.trim()">
          {{ t("sales.customerSave") }}
        </button>
        <button type="button" class="btn btn--line" @click="adding = null">
          {{ t("common.cancel") }}
        </button>
      </div>
    </form>

    <div class="mb-4 flex flex-wrap items-center gap-2">
      <input
        v-if="data.customers.length"
        v-model="search"
        type="search"
        class="field__input !w-auto min-w-0 flex-1 basis-52 lg:max-w-xs"
        autocomplete="off"
        :placeholder="t('sales.customerSearch')"
        :aria-label="t('sales.customerSearch')"
      />
      <button v-if="!adding" type="button" class="btn btn--line" @click="adding = customerForm()">
        <UIcon name="i-heroicons-plus" size="18" aria-hidden="true" />
        {{ t("sales.customerNew") }}
      </button>
    </div>

    <p v-if="!rows.length" class="panel text-muted dark:text-night-muted">
      {{ data.customers.length ? t("sales.noMatchCustomer") : t("sales.noCustomers") }}
    </p>
    <div v-else class="table-box" tabindex="0" role="region" :aria-label="t('sales.tab.customers')">
      <table class="table">
        <thead>
          <tr>
            <th scope="col" class="table__name">{{ t("sales.col.customer") }}</th>
            <th scope="col">{{ t("sales.customer.phone") }}</th>
            <th scope="col">{{ t("sales.customer.social") }}</th>
            <th scope="col" class="num">{{ t("sales.customer.spent") }}</th>
            <th scope="col" class="num">{{ t("sales.col.owed") }}</th>
            <th scope="col" class="num">{{ t("sales.tab.orders") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ customer, numbers } in rows"
            :key="customer.id"
            class="table__link"
            @click="navigateTo({ hash: `#customer/${customer.id}` })"
          >
            <th scope="row" class="table__name">
              <NuxtLink
                :to="{ hash: `#customer/${customer.id}` }"
                class="line-clamp-2 break-words font-semibold underline-offset-2 hover:underline"
                @click.stop
                >{{ customer.name }}</NuxtLink
              >
            </th>
            <td class="whitespace-nowrap">{{ customer.phone || "–" }}</td>
            <td>
              <span class="block max-w-[14rem] break-words">{{ customer.social || "–" }}</span>
            </td>
            <td class="num">{{ formatAmount(numbers.spent) }}</td>
            <td class="num font-semibold">{{ formatAmount(numbers.owed) }}</td>
            <td class="num">
              {{ numbers.orders }}
              <span v-if="numbers.cancelled" class="field__hint block">{{
                t("sales.ofCancelled", { count: numbers.cancelled })
              }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
