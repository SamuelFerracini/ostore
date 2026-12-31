<script setup>
const props = defineProps({
  order: { type: Object, required: true },
});
const { t, locale } = useLocale();
const { data, save } = useSales();
const { confirm } = useConfirm();

const customer = computed(() => data.value.customers.find((c) => c.id === props.order.customerId));
const numbers = computed(() => orderNumbers(props.order));

const setStatus = (event) => {
  save(setOrderStatus, props.order.id, event.target.value);
  event.target.value = props.order.status; // a failed save leaves it as it was
};

const remove = async () => {
  const ok = await confirm({
    title: t("sales.orderRemoveTitle"),
    message: t("sales.orderRemoveMessage", {
      name: customer.value.name,
      amount: formatBaht(numbers.value.paid),
    }),
    confirmLabel: t("sales.orderRemove"),
  });
  if (ok && save(removeOrder, props.order.id)) await navigateTo({ hash: "" }, { replace: true });
};
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h1 class="sales__title break-words">{{ customer.name }}</h1>
        <p class="text-muted dark:text-night-muted">
          {{ t("sales.orderOf", { date: showDay(order.date, locale) }) }}
        </p>
      </div>
      <div class="flex flex-wrap items-end gap-2">
        <label class="field">
          <span class="field__label">{{ t("sales.col.status") }}</span>
          <select class="field__input min-w-[9rem]" :value="order.status" @change="setStatus">
            <option v-for="status in ORDER_STATUSES" :key="status" :value="status">
              {{ t(`sales.status.${status}`) }}
            </option>
          </select>
        </label>
        <NuxtLink :to="{ hash: `#order/${order.id}/edit` }" class="btn btn--navy">
          {{ t("sales.orderEdit") }}
        </NuxtLink>
      </div>
    </div>

    <div class="grid items-start gap-6 lg:grid-cols-2">
      <section class="panel">
        <h2 class="panel__title">{{ t("sales.payments") }}</h2>
        <SalesPayments :order="order" :numbers="numbers" />
      </section>
      <section class="panel">
        <h2 class="panel__title">{{ t("sales.customerPays") }}</h2>
        <SalesSummary :numbers="numbers" :delivery-fee="order.deliveryFee" />
      </section>
    </div>

    <section class="panel">
      <h2 class="panel__title">{{ t("sales.products") }}</h2>
      <SalesLines :lines="order.lines" :costs="order.costs">
        <button
          v-if="!sameCosts(order.costs, data.costs)"
          type="button"
          class="btn btn--line"
          @click="save(refreshOrderCosts, order.id)"
        >
          {{ t("sales.costsRefresh") }}
        </button>
      </SalesLines>
    </section>

    <section class="panel">
      <h2 class="panel__title">{{ t("sales.delivery") }}</h2>
      <dl class="facts">
        <div>
          <dt>{{ t("sales.address") }}</dt>
          <dd>{{ order.address || "–" }}</dd>
        </div>
        <div>
          <dt>{{ t("sales.customer.phone") }}</dt>
          <dd>{{ customer.phone || "–" }}</dd>
        </div>
        <div>
          <dt>{{ t("sales.customer.social") }}</dt>
          <dd>{{ customer.social || "–" }}</dd>
        </div>
        <div>
          <dt>{{ t("sales.col.tracking") }}</dt>
          <dd>{{ order.tracking || "–" }}</dd>
        </div>
        <div>
          <dt>{{ t("sales.notes") }}</dt>
          <dd>{{ order.notes || "–" }}</dd>
        </div>
      </dl>
      <NuxtLink :to="{ hash: `#customer/${customer.id}` }" class="text-btn -ml-3 mt-3">
        {{ t("sales.customerOpen") }}
      </NuxtLink>
    </section>

    <div>
      <button type="button" class="text-btn text-btn--danger -ml-3" @click="remove">
        {{ t("sales.orderRemove") }}
      </button>
    </div>
  </div>
</template>

<style lang="postcss" scoped>
.facts {
  @apply grid gap-4 text-[15px] sm:grid-cols-2 lg:grid-cols-3;
}
.facts dt {
  @apply text-[14px] text-muted dark:text-night-muted;
}
.facts dd {
  @apply whitespace-pre-line break-words;
}
</style>
