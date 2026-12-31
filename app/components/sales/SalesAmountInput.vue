<script setup>
// A number the owner types. While typing, only a good value reaches the model.
// On leaving the field it shows the model again, so what is on screen is always
// what will be saved.
const props = defineProps({
  modelValue: { type: Number, default: null },
  label: { type: String, default: undefined },
  integer: Boolean, // a whole number from 1
  required: Boolean, // empty is not a value
});
const emit = defineEmits(["update:modelValue", "commit"]);

const show = (n) => (n === null ? "" : String(n));
const text = ref(show(props.modelValue));
const focused = ref(false);

// Undefined: not usable.
const value = computed(() => {
  const n = parseAmount(text.value);
  if (n === null) return props.required ? undefined : null;
  if (props.integer && (!Number.isInteger(n) || n < 1)) return undefined;
  return n;
});
watch(
  () => props.modelValue,
  (n) => {
    if (!focused.value) text.value = show(n);
  },
);

const onInput = (event) => {
  text.value = event.target.value;
  if (value.value !== undefined) emit("update:modelValue", value.value);
};
const onBlur = () => {
  focused.value = false;
  if (value.value !== undefined && value.value !== props.modelValue) emit("commit", value.value);
  text.value = show(props.modelValue);
};
</script>

<template>
  <input
    :value="text"
    type="text"
    :inputmode="integer ? 'numeric' : 'decimal'"
    autocomplete="off"
    class="field__input tabular-nums"
    :class="{ 'field__input--bad': focused && value === undefined }"
    :aria-label="label"
    :aria-invalid="focused && value === undefined"
    @focus="focused = true"
    @input="onInput"
    @blur="onBlur"
    @keydown.enter.prevent="$event.target.blur()"
  />
</template>
