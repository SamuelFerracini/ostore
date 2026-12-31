<script setup>
// The 30/70 payment as one bar: the deposit part fills first, then the balance.
const props = defineProps({
  numbers: { type: Object, required: true }, // from orderNumbers
});
const share = (paid, of) => `${of > 0 ? Math.min(100, Math.max(0, (paid / of) * 100)) : 100}%`;
const deposit = computed(() => share(props.numbers.paid, props.numbers.deposit));
const balance = computed(() =>
  share(props.numbers.paid - props.numbers.deposit, props.numbers.balance),
);
</script>

<template>
  <span class="split" aria-hidden="true">
    <span class="split__part"><span class="split__fill bg-gold" :style="{ width: deposit }" /></span>
    <span class="split__part"
      ><span class="split__fill bg-royal dark:bg-night-price" :style="{ width: balance }"
    /></span>
  </span>
</template>

<style lang="postcss" scoped>
.split {
  @apply grid h-2 w-full gap-[3px];
  grid-template-columns: 30fr 70fr;
}
.split__part {
  @apply overflow-hidden bg-sky dark:bg-midnight-line;
}
.split__part:first-child {
  @apply rounded-l-full;
}
.split__part:last-child {
  @apply rounded-r-full;
}
.split__fill {
  @apply block h-full transition-[width] duration-300;
}
</style>
