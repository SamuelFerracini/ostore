<script setup>
defineProps({
  form: { type: Object, required: true }, // from customerForm, changed in place
});
const { t } = useLocale();
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <label class="field sm:col-span-2">
      <span class="field__label">{{ t("sales.customer.name") }}</span>
      <input v-model="form.name" type="text" class="field__input" autocomplete="off" required />
    </label>
    <label class="field">
      <span class="field__label">{{ t("sales.customer.phone") }}</span>
      <input v-model="form.phone" type="tel" class="field__input" autocomplete="off" />
    </label>
    <label class="field">
      <span class="field__label">{{ t("sales.customer.social") }}</span>
      <input v-model="form.social" type="text" class="field__input" autocomplete="off" />
    </label>
    <label class="field sm:col-span-2">
      <span class="field__label">{{ t("sales.address") }}</span>
      <textarea v-model="form.address" rows="3" class="field__input field__input--area" />
    </label>
    <label class="field sm:col-span-2">
      <span class="field__label">{{ t("sales.notes") }}</span>
      <textarea v-model="form.notes" rows="2" class="field__input field__input--area" />
    </label>
  </div>
</template>
