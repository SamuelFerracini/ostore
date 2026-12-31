<script setup>
// Admin bar link to the Sales page, with the number of items in the draft order.
const { t } = useLocale();
const { draft } = useSales();
const count = computed(() => draft.value.lines.reduce((n, l) => n + l.quantity, 0));
</script>

<template>
  <NuxtLink
    :to="count ? { path: '/admin/sales', hash: '#new' } : '/admin/sales'"
    class="flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-bold underline underline-offset-2 hover:bg-white/15"
  >
    {{ count ? t("sales.linkDraft", { n: count }) : t("sales.title") }}
  </NuxtLink>
</template>
