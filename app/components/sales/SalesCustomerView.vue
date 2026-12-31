<script setup>
const props = defineProps({
  customer: { type: Object, required: true },
});
const { t, locale } = useLocale();
const { data, save, storedCustomer } = useSales();
const { confirm } = useConfirm();

const orders = computed(() =>
  newestFirst(data.value.orders.filter((o) => o.customerId === props.customer.id)).map((order) => ({
    order,
    numbers: orderNumbers(order),
  })),
);
const numbers = computed(() => customerNumbers(data.value.orders, props.customer.id));

const textOf = (form) => JSON.stringify(customerForm(form));
const form = ref(customerForm(props.customer));
const start = ref(textOf(props.customer));
const isDirty = computed(() => textOf(form.value) !== start.value);
useUnsavedGuard(() => isDirty.value);
// Changed in another tab: show that, unless something is typed here.
watch(
  () => props.customer,
  (customer) => {
    if (isDirty.value) return;
    form.value = customerForm(customer);
    start.value = textOf(customer);
  },
);

const submit = async () => {
  const stored = storedCustomer(props.customer.id);
  if (stored && textOf(stored) !== start.value) {
    const ok = await confirm({
      title: t("sales.conflictTitle"),
      message: t("sales.conflictMessage"),
      confirmLabel: t("sales.conflictSave"),
    });
    if (!ok) return;
  }
  if (!save(updateCustomer, props.customer.id, form.value)) return;
  form.value = customerForm(props.customer);
  form.value.name = form.value.name.trim();
  start.value = textOf(form.value);
};

const remove = async () => {
  const ok = await confirm({
    title: t("sales.customerRemoveTitle"),
    message: t("sales.customerRemoveMessage", { name: props.customer.name }),
    confirmLabel: t("sales.customerRemove"),
  });
  if (!ok || !save(removeCustomer, props.customer.id)) return;
  start.value = textOf(form.value); // nothing left to save
  await navigateTo({ hash: "#customers" }, { replace: true });
};
</script>

<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 class="sales__title break-words">{{ customer.name }}</h1>
      <p class="tabular-nums text-muted dark:text-night-muted">
        {{
          t("sales.customerSummary", {
            spent: formatBaht(numbers.spent),
            owed: formatBaht(numbers.owed),
          })
        }}
      </p>
    </div>

    <div class="grid items-start gap-6 lg:grid-cols-2">
      <form class="panel" @submit.prevent="submit">
        <h2 class="panel__title">{{ t("sales.customerDetails") }}</h2>
        <SalesCustomerFields :form="form" />
        <button
          type="submit"
          class="btn btn--gold mt-4"
          :disabled="!isDirty || !form.name.trim()"
        >
          {{ t("sales.changesSave") }}
        </button>
      </form>

      <section class="panel">
        <h2 class="panel__title">
          {{ t("sales.customerOrders", { count: numbers.orders }) }}
        </h2>
        <p v-if="!orders.length" class="text-muted dark:text-night-muted">
          {{ t("sales.customerNoOrders") }}
        </p>
        <ul v-else class="-mx-3">
          <li v-for="{ order, numbers: n } in orders" :key="order.id">
            <NuxtLink :to="{ hash: `#order/${order.id}` }" class="pick-row">
              <span class="min-w-0 flex-1">
                <span class="block">{{ showDay(order.date, locale) }}</span>
                <span class="field__hint block">
                  {{ t(`sales.status.${order.status}`)
                  }}<template v-if="n.refund"
                    >, {{ t("sales.toRefund", { amount: formatBaht(n.refund) }) }}</template
                  ><template v-else-if="n.owed"
                    >, {{ t("sales.owesAmount", { amount: formatBaht(n.owed) }) }}</template
                  >
                </span>
              </span>
              <span class="flex-none font-semibold tabular-nums">{{ formatBaht(n.total) }}</span>
            </NuxtLink>
          </li>
        </ul>
      </section>
    </div>

    <div>
      <button
        type="button"
        class="text-btn text-btn--danger -ml-3"
        :disabled="orders.length > 0"
        @click="remove"
      >
        {{ t("sales.customerRemove") }}
      </button>
      <p v-if="orders.length" class="field__hint">{{ t("sales.customerRemoveBlocked") }}</p>
    </div>
  </div>
</template>
