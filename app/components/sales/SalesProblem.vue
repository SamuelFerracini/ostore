<script setup>
// The stored text cannot be used. It stays as it is until the owner decides.
const props = defineProps({
  storeKey: { type: String, required: true },
  problem: { type: Object, required: true }, // { code, at }
});
const { t } = useLocale();
const { downloadRaw, startEmpty } = useSales();
const { confirm } = useConfirm();

const blocked = computed(() => props.problem.code === "blocked");
const downloaded = ref(false);
const download = () => {
  downloaded.value = downloadRaw(props.storeKey);
};
const start = async () => {
  const ok = await confirm({
    title: t("sales.startEmptyTitle"),
    message: t("sales.startEmptyMessage"),
    confirmLabel: t("sales.startEmpty"),
  });
  if (ok) startEmpty(props.storeKey);
};
</script>

<template>
  <section class="panel max-w-3xl" role="alert">
    <h2 class="panel__title !mb-1">
      {{ blocked ? t("sales.blockedTitle") : t("sales.brokenTitle") }}
    </h2>
    <p class="max-w-[65ch]">{{ blocked ? t("sales.blockedMessage") : t("sales.brokenMessage") }}</p>
    <template v-if="!blocked">
      <p v-if="problem.at" class="field__hint mt-2">{{ t("sales.problemAt", { at: problem.at }) }}</p>
      <div class="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" class="btn btn--gold" @click="download">
          {{ t("sales.downloadRaw") }}
        </button>
        <!-- Only once a copy is safe. -->
        <button v-if="downloaded" type="button" class="btn btn--line" @click="start">
          {{ t("sales.startEmpty") }}
        </button>
      </div>
    </template>
  </section>
</template>
