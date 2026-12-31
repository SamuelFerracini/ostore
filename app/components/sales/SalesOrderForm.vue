<script setup>
// The fields of an order, for a new one and for an edit. It changes `form` in
// place; the parent saves it.
const props = defineProps({
  form: { type: Object, required: true },
  costs: { type: Array, required: true },
  problem: { type: String, default: "" }, // from orderFormProblem, after a try to save
});
const { t } = useLocale();
const { data } = useSales();

const numbers = computed(() => orderNumbers({ ...props.form, costs: props.costs }));

// The address comes from the customer, unless another one was typed here.
const addressOf = (id) => data.value.customers.find((c) => c.id === id)?.address ?? "";
const customerId = computed({
  get: () => props.form.customerId,
  set: (id) => {
    const typed = props.form.address && props.form.address !== addressOf(props.form.customerId);
    if (!typed) props.form.address = addressOf(id);
    props.form.customerId = id;
  },
});
const date = computed({
  get: () => props.form.date || localDay(),
  set: (day) => (props.form.date = day),
});
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="panel">
        <h2 class="panel__title">{{ t("sales.col.customer") }}</h2>
        <p v-if="problem === 'customer'" class="note note--bad mb-3" role="alert">
          {{ t("sales.needCustomer") }}
        </p>
        <SalesCustomerPicker v-model="customerId" />
      </section>
      <section class="panel grid content-start gap-4 sm:grid-cols-2">
        <h2 class="panel__title !mb-0 sm:col-span-2">{{ t("sales.delivery") }}</h2>
        <label class="field sm:col-span-2">
          <span class="field__label">{{ t("sales.address") }}</span>
          <textarea v-model="form.address" rows="3" class="field__input field__input--area" />
          <span class="field__hint">{{ t("sales.addressHint") }}</span>
        </label>
        <label class="field">
          <span class="field__label">{{ t("sales.orderDate") }}</span>
          <SalesDayInput v-model="date" />
        </label>
        <label class="field">
          <span class="field__label">{{ t("sales.col.tracking") }}</span>
          <input v-model="form.tracking" type="text" class="field__input" autocomplete="off" />
        </label>
      </section>
    </div>

    <section class="panel">
      <h2 class="panel__title">{{ t("sales.products") }}</h2>
      <p v-if="problem === 'lines'" class="note note--bad mb-3" role="alert">
        {{ t("sales.needProduct") }}
      </p>
      <SalesProductSearch :lines="form.lines" @add="addProductLine(form.lines, $event)" />
      <SalesLines v-if="form.lines.length" class="mt-5" :lines="form.lines" :costs="costs" editable>
        <slot name="lines" />
      </SalesLines>
      <p v-else class="field__hint mt-4">{{ t("sales.noLines") }}</p>
    </section>

    <div class="grid gap-6 lg:grid-cols-2">
      <section class="panel grid content-start gap-4 sm:grid-cols-2">
        <h2 class="panel__title !mb-0 sm:col-span-2">{{ t("sales.extras") }}</h2>
        <label class="field">
          <span class="field__label">{{ t("sales.deliveryFee") }}</span>
          <SalesAmountInput v-model="form.deliveryFee" />
        </label>
        <label class="field">
          <span class="field__label">{{ t("sales.discount") }}</span>
          <SalesAmountInput v-model="form.discount" />
        </label>
        <label class="field sm:col-span-2">
          <span class="field__label">{{ t("sales.notes") }}</span>
          <textarea v-model="form.notes" rows="3" class="field__input field__input--area" />
        </label>
      </section>
      <section class="panel">
        <h2 class="panel__title">{{ t("sales.customerPays") }}</h2>
        <SalesSummary :numbers="numbers" :delivery-fee="form.deliveryFee" />
      </section>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
