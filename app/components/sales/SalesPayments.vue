<script setup>
// Payments of a saved order: how far the 30/70 is, the log, and the two buttons.
const props = defineProps({
  order: { type: Object, required: true },
  numbers: { type: Object, required: true }, // from orderNumbers
});
const { t, locale } = useLocale();
const { save } = useSales();
const { confirm } = useConfirm();

const form = ref(null); // { kind, amount, date, method }
const amountBox = ref(null);
const start = async (kind) => {
  form.value = {
    kind,
    amount: kind === "deposit" ? props.numbers.nextDeposit : props.numbers.nextBalance,
    date: localDay(),
    method: "",
  };
  await nextTick();
  amountBox.value?.$el.focus();
};
const submit = () => {
  if (save(addPayment, props.order.id, { id: newSalesId(), ...form.value })) form.value = null;
};

const remove = async (payment) => {
  const ok = await confirm({
    title: t("sales.paymentRemoveTitle"),
    message: t("sales.paymentRemoveMessage", {
      amount: formatBaht(payment.amount),
      date: showDay(payment.date, locale.value),
    }),
  });
  if (ok) save(removePayment, props.order.id, payment.id);
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <div>
      <div class="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <p class="text-[17px] font-semibold">{{ t(`sales.pay.${numbers.paymentStatus}`) }}</p>
        <p v-if="numbers.owed" class="tabular-nums">
          {{ t("sales.owesAmount", { amount: formatBaht(numbers.owed) }) }}
        </p>
      </div>
      <SalesSplit :numbers="numbers" />
    </div>

    <p v-if="numbers.refund" class="note note--warn">
      {{ t("sales.refund", { amount: formatBaht(numbers.refund) }) }}
    </p>
    <p v-if="numbers.overpaid" class="note note--warn">
      {{ t("sales.overpaid", { amount: formatBaht(numbers.overpaid) }) }}
    </p>

    <ul v-if="order.payments.length" class="divide-y divide-gold-line dark:divide-midnight-line">
      <li v-for="payment in order.payments" :key="payment.id" class="flex items-center gap-3 py-1.5">
        <span class="min-w-0 flex-1">
          <span class="block text-[15px]">{{ t(`sales.kind.${payment.kind}`) }}</span>
          <span class="field__hint block break-words">
            {{ showDay(payment.date, locale)
            }}<template v-if="payment.method">, {{ payment.method }}</template>
          </span>
        </span>
        <span class="font-semibold tabular-nums">{{ formatBaht(payment.amount) }}</span>
        <button
          type="button"
          class="icon-btn"
          :aria-label="t('sales.paymentRemoveAria', { amount: formatBaht(payment.amount) })"
          @click="remove(payment)"
        >
          <UIcon name="i-heroicons-x-mark" size="18" aria-hidden="true" />
        </button>
      </li>
    </ul>

    <form v-if="form" class="rounded-2xl bg-field p-4 dark:bg-midnight" @submit.prevent="submit">
      <p class="mb-3 font-semibold">{{ t(`sales.received.${form.kind}`) }}</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <label class="field">
          <span class="field__label">{{ t("sales.amount") }}</span>
          <SalesAmountInput ref="amountBox" v-model="form.amount" required />
        </label>
        <label class="field">
          <span class="field__label">{{ t("sales.col.date") }}</span>
          <SalesDayInput v-model="form.date" />
        </label>
        <label class="field sm:col-span-2">
          <span class="field__label">{{ t("sales.method") }}</span>
          <input
            v-model="form.method"
            type="text"
            class="field__input"
            list="sales-methods"
            autocomplete="off"
          />
          <datalist id="sales-methods">
            <option :value="t('sales.method.transfer')" />
            <option value="PromptPay" />
            <option :value="t('sales.method.cash')" />
          </datalist>
        </label>
      </div>
      <div class="mt-4 flex flex-wrap gap-2">
        <button type="submit" class="btn btn--gold" :disabled="!form.amount">
          {{ t("sales.paymentSave") }}
        </button>
        <button type="button" class="btn btn--line" @click="form = null">
          {{ t("common.cancel") }}
        </button>
      </div>
    </form>
    <div v-else-if="numbers.owed" class="flex flex-wrap gap-2">
      <button
        v-if="numbers.nextDeposit"
        type="button"
        class="btn btn--gold"
        @click="start('deposit')"
      >
        {{ t("sales.received.deposit") }}
      </button>
      <button
        type="button"
        class="btn"
        :class="numbers.nextDeposit ? 'btn--line' : 'btn--gold'"
        @click="start('balance')"
      >
        {{ t("sales.received.balance") }}
      </button>
    </div>
  </div>
</template>
