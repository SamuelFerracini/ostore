<script setup>
// A day as "2026-12-31". It cannot be emptied: an unfinished date goes back.
const model = defineModel({ type: String, required: true });
const onChange = (event) => {
  if (event.target.value) model.value = event.target.value;
  else event.target.value = model.value;
};
</script>

<template>
  <input :value="model" type="date" class="field__input" required @change="onChange" />
</template>
