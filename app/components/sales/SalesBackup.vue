<script setup>
const { t, locale } = useLocale();
const { data, problem, exportBackup, replaceAll } = useSales();
const { confirm } = useConfirm();

const lastExport = computed(() =>
  data.value.exportedAt ? showDay(localDay(new Date(data.value.exportedAt)), locale.value) : null,
);

const error = ref(null); // { code, at }
const done = ref("");
const onPicked = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = ""; // let the same file be picked again
  if (!file) return;
  error.value = null;
  done.value = "";
  let backup;
  try {
    backup = readBackup(await file.text());
  } catch (e) {
    // Anything else: the file itself could not be opened.
    const code = e instanceof SalesDataError ? e.code : "file";
    error.value = { code, at: e.at };
    return;
  }
  const counts = {
    customers: backup.customers.length,
    orders: backup.orders.length,
    date: showDay(localDay(new Date(backup.exportedAt)), locale.value),
  };
  const ok = await confirm({
    title: t("sales.importTitle"),
    message: problem.value
      ? t("sales.importOverBroken", counts)
      : t("sales.importMessage", {
          ...counts,
          oldCustomers: data.value.customers.length,
          oldOrders: data.value.orders.length,
        }),
    confirmLabel: t("sales.importReplace"),
  });
  if (ok && replaceAll(backup)) done.value = t("sales.importDone", counts);
};
</script>

<template>
  <section class="panel max-w-3xl">
    <h2 class="panel__title !mb-1">{{ t("sales.backupTitle") }}</h2>
    <p class="mb-5 max-w-[65ch] text-[15px] text-muted dark:text-night-muted">
      {{ t("sales.backupHint") }}
    </p>
    <p v-if="!problem" class="mb-4">
      {{ lastExport ? t("sales.lastExport", { date: lastExport }) : t("sales.neverExported") }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button v-if="!problem" type="button" class="btn btn--gold" @click="exportBackup">
        <UIcon name="i-heroicons-arrow-down-tray" size="18" aria-hidden="true" />
        {{ t("sales.export") }}
      </button>
      <label class="btn btn--line cursor-pointer focus-within:ring-[3px] focus-within:ring-periwinkle">
        <UIcon name="i-heroicons-arrow-up-tray" size="18" aria-hidden="true" />
        {{ t("sales.import") }}
        <input type="file" accept=".json,application/json" class="sr-only" @change="onPicked" />
      </label>
    </div>
    <p v-if="error" class="note note--bad mt-4" role="alert">
      {{ t(`sales.import.${error.code}`) }}
      <span v-if="error.at" class="block text-[13px]">{{
        t("sales.problemAt", { at: error.at })
      }}</span>
    </p>
    <p v-if="done" class="note mt-4" role="status">{{ done }}</p>
  </section>
</template>
