<script setup>
// Picks the customer of an order, or saves a new one without leaving the order.
const model = defineModel({ type: String, default: null });
const { t } = useLocale();
const { data, save } = useSales();

const MAX_SHOWN = 6;
const search = ref("");
const picking = ref(false);
const adding = ref(null); // customerForm of the new customer

const customer = computed(() => data.value.customers.find((c) => c.id === model.value));
const found = computed(() =>
  data.value.customers
    .filter((c) => matchesCustomer(c, search.value))
    .sort((a, b) => a.name.localeCompare(b.name)),
);

const pick = (id) => {
  model.value = id;
  picking.value = false;
  search.value = "";
};
const startNew = () => {
  // What was searched for is most likely the new name, or the phone.
  const text = search.value.trim();
  const isPhone = /^[\d\s()+-]+$/.test(text);
  adding.value = { ...customerForm(), [isPhone ? "phone" : "name"]: text };
};
const saveNew = () => {
  const id = newSalesId();
  if (!save(addCustomer, id, adding.value)) return;
  adding.value = null;
  pick(id);
};
</script>

<template>
  <div>
    <div v-if="customer && !picking && !adding" class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="break-words text-[17px] font-semibold">{{ customer.name }}</p>
        <p class="field__hint break-words">
          {{ [customer.phone, customer.social].filter(Boolean).join(", ") }}
        </p>
      </div>
      <button type="button" class="text-btn flex-none" @click="picking = true">
        {{ t("sales.customerChange") }}
      </button>
    </div>

    <form v-else-if="adding" @submit.prevent="saveNew">
      <SalesCustomerFields :form="adding" />
      <div class="mt-4 flex flex-wrap gap-2">
        <button type="submit" class="btn btn--navy" :disabled="!adding.name.trim()">
          {{ t("sales.customerSave") }}
        </button>
        <button type="button" class="btn btn--line" @click="adding = null">
          {{ t("common.cancel") }}
        </button>
      </div>
    </form>

    <div v-else>
      <input
        v-model="search"
        type="search"
        class="field__input"
        autocomplete="off"
        :placeholder="t('sales.customerSearch')"
        :aria-label="t('sales.customerSearch')"
      />
      <ul class="mt-2 flex flex-col">
        <li v-for="c in found.slice(0, MAX_SHOWN)" :key="c.id">
          <button type="button" class="pick-row" @click="pick(c.id)">
            <span class="min-w-0 truncate font-medium">{{ c.name }}</span>
            <span class="field__hint flex-none">{{ c.phone }}</span>
          </button>
        </li>
      </ul>
      <p v-if="found.length > MAX_SHOWN" class="field__hint px-3 py-1">
        {{ t("sales.customerMore", { n: found.length - MAX_SHOWN }) }}
      </p>
      <div class="mt-2 flex flex-wrap gap-2">
        <button type="button" class="btn btn--line" @click="startNew">
          <UIcon name="i-heroicons-plus" size="18" aria-hidden="true" />
          {{ t("sales.customerNew") }}
        </button>
        <button v-if="customer" type="button" class="text-btn" @click="picking = false">
          {{ t("common.cancel") }}
        </button>
      </div>
    </div>
  </div>
</template>
