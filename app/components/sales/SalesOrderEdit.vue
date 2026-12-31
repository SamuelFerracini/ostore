<script setup>
const props = defineProps({
  order: { type: Object, required: true },
});
const { t } = useLocale();
const { data, save, storedOrder } = useSales();
const { confirm } = useConfirm();

const textOf = (form) => JSON.stringify(orderForm(form));
const form = ref(orderForm(props.order));
let start = textOf(form.value);
useUnsavedGuard(() => textOf(form.value) !== start);

const tried = ref(false);
const problem = computed(() =>
  tried.value ? orderFormProblem(form.value, data.value.customers) : "",
);

const back = () => navigateTo({ hash: `#order/${props.order.id}` }, { replace: true });
const submit = async () => {
  tried.value = true;
  if (problem.value) return window.scrollTo({ top: 0, behavior: "smooth" });
  const stored = storedOrder(props.order.id);
  if (stored && textOf(stored) !== start) {
    const ok = await confirm({
      title: t("sales.conflictTitle"),
      message: t("sales.conflictMessage"),
      confirmLabel: t("sales.conflictSave"),
    });
    if (!ok) return;
  }
  if (!save(updateOrder, props.order.id, form.value)) return;
  start = textOf(form.value);
  await back();
};
</script>

<template>
  <div>
    <h1 class="sales__title mb-6">{{ t("sales.orderEdit") }}</h1>
    <SalesOrderForm :form="form" :costs="form.costs" :problem="problem">
      <template #lines>
        <button
          v-if="!sameCosts(form.costs, data.costs)"
          type="button"
          class="btn btn--line"
          @click="applyCosts(form, data.costs)"
        >
          {{ t("sales.costsRefresh") }}
        </button>
      </template>
      <template #actions>
        <button type="button" class="btn btn--gold" @click="submit">
          {{ t("sales.changesSave") }}
        </button>
        <button type="button" class="btn btn--line" @click="back">{{ t("common.cancel") }}</button>
      </template>
    </SalesOrderForm>
  </div>
</template>
