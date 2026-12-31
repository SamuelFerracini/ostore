<script setup>
// How the total of an order comes about, and the two parts the customer pays.
defineProps({
  numbers: { type: Object, required: true }, // from orderNumbers
  deliveryFee: { type: Number, default: null },
});
const { t } = useLocale();
</script>

<template>
  <dl class="sums">
    <div>
      <dt>{{ t("sales.products") }}</dt>
      <dd>{{ formatBaht(numbers.lines.sales) }}</dd>
    </div>
    <div v-if="deliveryFee">
      <dt>{{ t("sales.deliveryFee") }}</dt>
      <dd>{{ formatBaht(deliveryFee) }}</dd>
    </div>
    <div v-if="numbers.discount">
      <dt>{{ t("sales.discount") }}</dt>
      <dd>{{ formatBaht(-numbers.discount) }}</dd>
    </div>
    <div class="sums__total">
      <dt>{{ t("sales.col.total") }}</dt>
      <dd>{{ formatBaht(numbers.total) }}</dd>
    </div>
    <div>
      <dt>{{ t("sales.deposit") }}</dt>
      <dd>{{ formatBaht(numbers.deposit) }}</dd>
    </div>
    <div>
      <dt>{{ t("sales.balance") }}</dt>
      <dd>{{ formatBaht(numbers.balance) }}</dd>
    </div>
    <div class="sums__profit">
      <dt>
        {{ t("sales.orderProfit") }}
        <span class="field__hint block">{{
          numbers.profit === null ? t("sales.profitUnknown") : t("sales.profitHint")
        }}</span>
      </dt>
      <dd>{{ numbers.profit === null ? t("sales.unknown") : formatBaht(numbers.profit) }}</dd>
    </div>
  </dl>
</template>

<style lang="postcss" scoped>
.sums {
  @apply flex flex-col gap-2 text-[15px];
}
.sums > div {
  @apply flex items-baseline justify-between gap-4;
}
.sums dt {
  @apply min-w-0 text-muted dark:text-night-muted;
}
.sums dd {
  @apply flex-none tabular-nums;
}
.sums .sums__total {
  @apply border-t border-gold-line pt-2 dark:border-midnight-line;
}
.sums__total dt,
.sums__total dd {
  @apply text-[18px] font-semibold text-navy dark:text-night-text;
}
.sums .sums__profit {
  @apply mt-1 border-t border-gold-line pt-3 dark:border-midnight-line;
}
.sums__profit dd {
  @apply font-semibold;
}
</style>
