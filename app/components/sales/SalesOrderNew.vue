<script setup>
// The draft order. Saved in this browser on every change, so it survives
// navigation and reload, and product cards can add to it.
const { t } = useLocale();
const { data, draft, draftProblem, saveDraft, saveDraftAsOrder, clearDraft } = useSales();
const { confirm } = useConfirm();

watch(draft, saveDraft, { deep: true });

const tried = ref(false);
const problem = computed(() =>
  tried.value ? orderFormProblem(draft.value, data.value.customers) : "",
);
const isEmpty = computed(() => JSON.stringify(draft.value) === JSON.stringify(emptyDraft()));

const submit = async () => {
  tried.value = true;
  if (problem.value) return window.scrollTo({ top: 0, behavior: "smooth" });
  const id = saveDraftAsOrder();
  if (id) await navigateTo({ hash: `#order/${id}` }, { replace: true });
};
const clear = async () => {
  const ok = await confirm({
    title: t("sales.draftClearTitle"),
    message: t("sales.draftClearMessage"),
    confirmLabel: t("sales.draftClear"),
  });
  if (!ok) return;
  clearDraft();
  tried.value = false;
};
</script>

<template>
  <div>
    <h1 class="sales__title mb-1">{{ t("sales.orderNew") }}</h1>
    <SalesProblem v-if="draftProblem" class="mt-5" :store-key="SALES_DRAFT_KEY" :problem="draftProblem" />
    <template v-else>
      <p class="mb-6 text-muted dark:text-night-muted">{{ t("sales.draftHint") }}</p>
      <SalesOrderForm :form="draft" :costs="data.costs" :problem="problem">
        <template #actions>
          <button type="button" class="btn btn--gold" @click="submit">
            {{ t("sales.orderSave") }}
          </button>
          <button v-if="!isEmpty" type="button" class="btn btn--line" @click="clear">
            {{ t("sales.draftClear") }}
          </button>
        </template>
      </SalesOrderForm>
    </template>
  </div>
</template>
