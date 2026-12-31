<script setup>
definePageMeta({ middleware: "admin" });

const { t } = useLocale();
const { isAdmin } = useAdmin();
const { data, loaded, problem, saveError, exportBackup } = useSales();
const route = useRoute();

useHead({
  title: () => t("sales.title"),
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

// ?admin=0 while on this page: leave it.
watch(isAdmin, (on) => {
  if (!on) navigateTo("/");
});

// What is open is in the URL hash, so Back works. It holds random ids only, and
// a browser never sends the hash to a server.
const TABS = ["orders", "customers", "costs", "backup"];
const view = computed(() => {
  const [name, id, action] = route.hash.slice(1).split("/");
  if (name === "new") return { name };
  if (name === "order") {
    const order = data.value.orders.find((o) => o.id === id);
    if (order) return { name: action === "edit" ? "edit" : "order", order };
    return { name: "gone" };
  }
  if (name === "customer") {
    const customer = data.value.customers.find((c) => c.id === id);
    return customer ? { name, customer } : { name: "gone" };
  }
  return { name: TABS.includes(name) ? name : "orders" };
});
const isTab = computed(() => TABS.includes(view.value.name));
const tabHash = (tab) => (tab === "orders" ? "" : `#${tab}`);
const back = computed(() =>
  view.value.name === "customer"
    ? { hash: "#customers", label: t("sales.tab.customers") }
    : { hash: "", label: t("sales.tab.orders") },
);

watch(
  () => route.hash,
  async (hash, old) => {
    saveError.value = "";
    // Between two tabs the page stays where it is.
    const tabs = ["", ...TABS.map((tab) => `#${tab}`)];
    if (tabs.includes(hash) && tabs.includes(old)) return;
    await nextTick();
    window.scrollTo(0, 0);
  },
);

// Arriving from further down a store page.
onMounted(() => {
  if (route.hash) window.scrollTo(0, 0);
});

const reminder = computed(() => exportReminder(data.value, Date.now()));
</script>

<template>
  <div class="sales">
    <p v-if="!loaded" class="py-10 text-muted dark:text-night-muted">{{ t("common.loading") }}</p>

    <template v-else-if="problem">
      <h1 class="sales__title mb-6">{{ t("sales.title") }}</h1>
      <SalesProblem :store-key="SALES_KEY" :problem="problem" />
      <SalesBackup v-if="problem.code !== 'blocked'" class="mt-6" />
    </template>

    <template v-else-if="isTab">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 class="sales__title">{{ t("sales.title") }}</h1>
        <NuxtLink :to="{ hash: '#new' }" class="btn btn--gold">
          <UIcon name="i-heroicons-plus" size="18" aria-hidden="true" />
          {{ t("sales.orderNew") }}
        </NuxtLink>
      </div>
      <SalesNumbers />
      <div v-if="reminder" class="note note--warn mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p class="min-w-0 flex-1 basis-64">{{ t(`sales.reminder.${reminder}`) }}</p>
        <button type="button" class="text-btn !font-semibold" @click="exportBackup">
          {{ t("sales.export") }}
        </button>
      </div>
      <nav class="tabs" :aria-label="t('sales.title')">
        <NuxtLink
          v-for="tab in TABS"
          :key="tab"
          :to="{ hash: tabHash(tab) }"
          class="tabs__tab"
          :class="{ 'tabs__tab--on': view.name === tab }"
          :aria-current="view.name === tab ? 'page' : undefined"
          active-class=""
          exact-active-class=""
          >{{ t(`sales.tab.${tab}`) }}</NuxtLink
        >
      </nav>
      <SalesOrders v-if="view.name === 'orders'" />
      <SalesCustomers v-else-if="view.name === 'customers'" />
      <SalesCosts v-else-if="view.name === 'costs'" />
      <SalesBackup v-else />
    </template>

    <template v-else>
      <NuxtLink :to="{ hash: back.hash }" class="text-btn -ml-3 mb-2">
        <UIcon name="i-heroicons-chevron-left" size="16" aria-hidden="true" />
        {{ back.label }}
      </NuxtLink>
      <SalesOrderNew v-if="view.name === 'new'" />
      <SalesOrderEdit v-else-if="view.name === 'edit'" :key="view.order.id" :order="view.order" />
      <SalesOrderView v-else-if="view.name === 'order'" :key="view.order.id" :order="view.order" />
      <SalesCustomerView
        v-else-if="view.name === 'customer'"
        :key="view.customer.id"
        :customer="view.customer"
      />
      <p v-else class="panel">{{ t("sales.gone") }}</p>
    </template>

    <!-- Fixed, so it is seen wherever the change was made. -->
    <div v-if="saveError" class="save-error" role="alert">
      <p class="min-w-0 flex-1">{{ t(`sales.error.${saveError}`) }}</p>
      <button type="button" class="save-error__close" @click="saveError = ''">
        {{ t("modal.close") }}
      </button>
    </div>
  </div>
</template>

<style lang="postcss">
/* Shared with the components in components/sales. */
.sales .field {
  @apply flex min-w-0 flex-col gap-1.5;
}
.sales .field__label {
  @apply text-[14px] font-medium text-muted dark:text-night-muted;
}
.sales .field__hint {
  @apply text-[13px] font-normal text-muted dark:text-night-muted;
}
.sales .field__input {
  @apply min-h-[44px] w-full rounded-xl border border-sky bg-field px-3 text-[16px] text-navy outline-none transition placeholder:text-muted focus:border-royal focus:bg-white dark:border-midnight-line dark:bg-midnight dark:text-night-text dark:placeholder:text-night-muted dark:focus:border-periwinkle;
}
.sales .field__input--area {
  @apply resize-y py-2.5 leading-snug;
}
.sales .field__input--bad {
  @apply border-alizarin-crimson-600 dark:border-alizarin-crimson-400;
}
.sales .field__input--typed {
  @apply border-gold bg-gold-soft font-semibold text-gold-text dark:border-gold dark:bg-gold/15 dark:text-night-gold;
}

.sales .btn {
  @apply inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100;
}
.sales .btn--gold {
  @apply bg-gold text-navy hover:bg-gold-light;
}
.sales .btn--line {
  @apply border border-gold-line text-navy hover:bg-mist dark:border-midnight-line dark:text-night-text dark:hover:bg-midnight;
}
.sales .btn--navy {
  @apply bg-navy text-gold-light hover:bg-royal hover:text-white dark:bg-gold dark:text-navy dark:hover:bg-gold-light dark:hover:text-navy;
}
.sales .text-btn {
  @apply inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full px-3 text-[15px] text-royal transition hover:bg-mist disabled:opacity-50 disabled:hover:bg-transparent dark:text-night-price dark:hover:bg-midnight;
}
.sales .text-btn--danger {
  @apply text-alizarin-crimson-700 dark:text-alizarin-crimson-300;
}
.sales .icon-btn {
  @apply flex h-10 w-10 flex-none items-center justify-center rounded-full text-muted transition hover:bg-mist hover:text-alizarin-crimson-700 dark:text-night-muted dark:hover:bg-midnight dark:hover:text-alizarin-crimson-300;
}

.sales .panel {
  @apply min-w-0 rounded-[22px] border border-gold-line bg-white p-4 dark:border-midnight-line dark:bg-midnight-surface sm:p-6;
}
.sales .panel__title {
  @apply mb-4 font-display-th text-[19px] font-semibold;
}
.sales .note {
  @apply rounded-xl bg-field px-4 py-2.5 text-[15px] dark:bg-midnight;
}
.sales .note--warn {
  @apply bg-gold-soft text-gold-text dark:bg-gold/15 dark:text-night-gold;
}
.sales .note--bad {
  @apply bg-alizarin-crimson-50 text-alizarin-crimson-800 dark:bg-alizarin-crimson-950 dark:text-alizarin-crimson-200;
}
.sales .pick-row {
  @apply flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl px-3 py-1.5 text-left text-[15px] transition hover:bg-mist dark:hover:bg-midnight;
}

/* Wide tables scroll inside their own box. The name column stays. */
.sales .table-box {
  @apply overflow-x-auto overscroll-x-contain rounded-2xl border border-gold-line bg-white dark:border-midnight-line dark:bg-midnight-surface;
}
/* The store hides scrollbars. Here one shows that there is more to see. */
.sales .table-box::-webkit-scrollbar {
  @apply h-3;
}
.sales .table-box::-webkit-scrollbar-thumb {
  @apply rounded-full border-solid border-white bg-gold dark:border-midnight-surface;
  border-width: 3px;
}
.sales .table {
  @apply w-full border-separate border-spacing-0 text-left text-[15px];
}
.sales .table th,
.sales .table td {
  @apply border-b border-gold-line/70 px-3 py-2.5 align-top dark:border-midnight-line;
}
.sales .table thead th {
  @apply align-bottom text-[13px] font-medium leading-snug text-muted dark:text-night-muted;
}
.sales .table tbody tr:last-child > * {
  @apply border-b-0;
}
.sales .table tfoot > tr > * {
  @apply border-b-0 border-t border-gold-line font-semibold dark:border-midnight-line;
}
/* Beside inputs: in line with the text in them. */
.sales .table--edit tbody td {
  @apply leading-[44px];
}
.sales .table .num {
  @apply text-right tabular-nums;
}
.sales .table .num .field__input {
  @apply text-right;
}
.sales .table .table__name {
  @apply sticky left-0 z-10 w-36 min-w-[9rem] max-w-[9rem] border-r bg-white dark:bg-midnight-surface sm:w-64 sm:min-w-[14rem] sm:max-w-[16rem];
}
.sales .table .table__link {
  @apply cursor-pointer;
}
.sales .table .table__link:hover > * {
  @apply bg-field dark:bg-midnight;
}
.sales .table .table__row--off > * {
  @apply text-muted dark:text-night-muted;
}
</style>

<style lang="postcss" scoped>
.sales {
  @apply mx-auto max-w-[1440px] overflow-x-clip px-4 pb-24 pt-6 lg:px-8 lg:pt-10;
}
:deep(.sales__title),
.sales__title {
  @apply font-display-th text-[28px] font-semibold leading-tight lg:text-[34px];
}
.tabs {
  @apply mb-5 mt-6 flex gap-5 overflow-x-auto border-b border-gold-line dark:border-midnight-line sm:gap-7;
}
.tabs__tab {
  @apply -mb-px flex min-h-[44px] flex-none items-center border-b-[3px] border-transparent text-[16px] text-muted transition hover:text-navy dark:text-night-muted dark:hover:text-night-text;
}
.tabs__tab--on {
  @apply border-gold font-semibold text-navy dark:text-night-text;
}
.save-error {
  @apply fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-2xl items-center gap-3 rounded-2xl bg-alizarin-crimson-800 px-4 py-3 text-[15px] text-white shadow-[0_10px_30px_rgba(46,36,40,0.3)];
}
.save-error__close {
  @apply min-h-[40px] flex-none rounded-full px-3 font-semibold underline underline-offset-2 hover:bg-white/10;
}
</style>
