<script setup>
// The extra costs a new order starts with. Each change is saved right away.
const { t } = useLocale();
const { data, save } = useSales();
const { confirm } = useConfirm();

const change = (cost, values) => save(updateCost, cost.id, values);
const rename = (cost, event) => {
  const name = event.target.value.trim();
  if (name && name !== costName(cost, t)) change(cost, { name });
  // An empty name or a failed save: show the name it has.
  const now = data.value.costs.find((c) => c.id === cost.id);
  if (now) event.target.value = costName(now, t);
};
const choose = (cost, key, event) => {
  change(cost, { [key]: event.target.value });
  const now = data.value.costs.find((c) => c.id === cost.id);
  if (now) event.target.value = now[key];
};
const remove = async (cost) => {
  const ok = await confirm({
    title: t("sales.costRemoveTitle", { name: costName(cost, t) }),
    message: t("sales.costRemoveMessage"),
  });
  if (ok) save(removeCost, cost.id);
};

const newName = ref("");
const add = () => {
  if (newName.value.trim() && save(addCost, newSalesId(), newName.value)) newName.value = "";
};
</script>

<template>
  <section class="panel max-w-4xl">
    <h2 class="panel__title !mb-1">{{ t("sales.costsTitle") }}</h2>
    <p class="mb-5 max-w-[65ch] text-[15px] text-muted dark:text-night-muted">
      {{ t("sales.costsHint") }}
    </p>

    <ul class="divide-y divide-gold-line border-y border-gold-line dark:divide-midnight-line dark:border-midnight-line">
      <li v-for="cost in data.costs" :key="cost.id" class="cost">
        <label class="field cost__name">
          <span class="field__label">{{ t("sales.costName") }}</span>
          <input
            :value="costName(cost, t)"
            type="text"
            class="field__input"
            autocomplete="off"
            @change="rename(cost, $event)"
          />
        </label>
        <label class="field cost__type">
          <span class="field__label">{{ t("sales.costType") }}</span>
          <select class="field__input" :value="cost.type" @change="choose(cost, 'type', $event)">
            <option v-for="type in COST_TYPES" :key="type" :value="type">
              {{ t(`sales.costType.${type}`) }}
            </option>
          </select>
        </label>
        <label class="field cost__value">
          <span class="field__label">{{
            cost.type === "percent" ? t("sales.costPercent") : t("sales.costBaht")
          }}</span>
          <SalesAmountInput
            :model-value="cost.value"
            required
            @commit="change(cost, { value: $event })"
          />
        </label>
        <label v-if="cost.type === 'percent'" class="field cost__base">
          <span class="field__label">{{ t("sales.costBase") }}</span>
          <select class="field__input" :value="cost.base" @change="choose(cost, 'base', $event)">
            <option v-for="base in COST_BASES" :key="base" :value="base">
              {{ t(`sales.costBase.${base}`) }}
            </option>
          </select>
        </label>
        <button
          type="button"
          class="icon-btn cost__remove"
          :aria-label="t('sales.costRemoveAria', { name: costName(cost, t) })"
          @click="remove(cost)"
        >
          <UIcon name="i-heroicons-trash" size="18" aria-hidden="true" />
        </button>
      </li>
      <li v-if="!data.costs.length" class="py-4 text-muted dark:text-night-muted">
        {{ t("sales.costsNone") }}
      </li>
    </ul>

    <form class="mt-5 flex flex-wrap items-end gap-2" @submit.prevent="add">
      <label class="field min-w-0 flex-1 basis-52">
        <span class="field__label">{{ t("sales.costNew") }}</span>
        <input
          v-model="newName"
          type="text"
          class="field__input"
          autocomplete="off"
          :placeholder="t('sales.costNewPlaceholder')"
        />
      </label>
      <button type="submit" class="btn btn--navy" :disabled="!newName.trim()">
        {{ t("sales.costAdd") }}
      </button>
    </form>
  </section>
</template>

<style lang="postcss" scoped>
.cost {
  @apply grid items-end gap-3 py-4;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 40px;
}
.cost__name {
  @apply col-span-2;
}
.cost__remove {
  @apply col-start-3 row-start-1 mb-1;
}
.cost__type {
  @apply col-start-1;
}
.cost__base {
  @apply col-span-2;
}
@media (min-width: 768px) {
  .cost {
    grid-template-columns: minmax(0, 5fr) minmax(0, 4fr) minmax(0, 2fr) minmax(0, 6fr) 40px;
  }
  .cost__name,
  .cost__base {
    @apply col-span-1;
  }
  .cost__type {
    @apply col-start-2;
  }
  .cost__remove {
    @apply col-start-5;
  }
}
</style>
