<script setup>
const { t } = useLocale();
const { data } = useSales();
const numbers = computed(() => salesNumbers(data.value.orders, localDay()));
// Every order of the month misses an item cost: 0 would be a wrong number.
const profitUnknown = computed(() => numbers.value.missingCost > 0 && !numbers.value.profitOrders);
</script>

<template>
  <dl class="ledger">
    <div class="ledger__owed">
      <dt>{{ t("sales.top.owed") }}</dt>
      <dd>{{ formatBaht(numbers.owed) }}</dd>
    </div>
    <div>
      <dt>{{ t("sales.top.sales") }}</dt>
      <dd>{{ formatBaht(numbers.sales) }}</dd>
    </div>
    <div>
      <dt>{{ t("sales.top.profit") }}</dt>
      <dd>
        {{ profitUnknown ? t("sales.unknown") : formatBaht(numbers.profit) }}
        <span v-if="numbers.missingCost" class="ledger__note">{{
          t("sales.top.missing", { n: numbers.missingCost })
        }}</span>
      </dd>
    </div>
    <div>
      <dt>{{ t("sales.top.open") }}</dt>
      <dd>{{ formatAmount(numbers.open) }}</dd>
    </div>
  </dl>
</template>

<style lang="postcss" scoped>
/* One navy ledger, not four cards: what is still owed leads. */
.ledger {
  @apply grid grid-cols-2 gap-x-6 gap-y-5 rounded-[22px] bg-navy px-5 py-5 text-white dark:bg-midnight-surface dark:ring-1 dark:ring-midnight-line;
}
.ledger dt {
  @apply text-[14px] text-white/75 dark:text-night-muted;
}
.ledger dd {
  @apply mt-0.5 text-[20px] font-semibold leading-tight tabular-nums;
}
.ledger__owed {
  @apply col-span-2 border-b border-gold/40 pb-4;
}
.ledger .ledger__owed dd {
  @apply text-[38px] text-gold-light;
}
.ledger__note {
  @apply mt-1 block text-[13px] font-normal leading-snug text-gold-light;
}
@media (min-width: 900px) {
  .ledger {
    @apply items-start px-8 py-6;
    grid-template-columns: 1.6fr 1fr 1fr 0.7fr;
  }
  .ledger__owed {
    @apply col-span-1 border-b-0 border-r pb-0;
  }
  .ledger .ledger__owed dd {
    @apply text-[44px];
  }
  .ledger dd {
    @apply text-[24px];
  }
}
</style>
