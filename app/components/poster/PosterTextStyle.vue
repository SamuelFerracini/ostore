<script setup>
// Look of one poster text. Closed, it is a sample of the current choice.
const props = defineProps({
  // Which text: a key of POSTER_RANGES and of the saved style.
  name: { type: String, required: true },
  label: { type: String, required: true },
  // Whether the text can be aligned.
  align: { type: Boolean, default: true },
});
// The reactive style group itself: its values are changed in place.
const look = defineModel({ type: Object, required: true });
const { t } = useLocale();

const fonts = Object.entries(POSTER_FONTS).map(([value, { name }]) => ({ value, label: name }));
const weights = computed(() =>
  POSTER_WEIGHTS.map((value) => ({ value, label: t(`poster.weight.${value}`) })),
);
const aligns = computed(() =>
  POSTER_ALIGNS.map((value) => ({ value, label: t(`poster.align.${value}`) })),
);
const unit = computed(() => (props.name === "price" ? "%" : "px"));
const fontStyle = (font, weight = "semibold") => ({
  fontFamily: posterFontFamily(font),
  fontWeight: posterFontWeight(font, weight),
});
</script>

<template>
  <details class="group/style rounded-xl border border-sky dark:border-midnight-line">
    <summary
      class="flex min-h-[44px] cursor-pointer list-none items-center gap-2.5 rounded-xl px-3 text-[15px] text-navy transition hover:bg-field dark:text-night-text dark:hover:bg-midnight [&::-webkit-details-marker]:hidden"
      :aria-label="t('poster.styleAria', { name: label })"
    >
      <span
        class="h-5 w-5 flex-none rounded-full border border-navy/25 dark:border-night-text/40"
        :style="{ background: look.color }"
        aria-hidden="true"
      />
      <span class="min-w-0 flex-1 truncate" :style="fontStyle(look.font, look.weight)">
        {{ POSTER_FONTS[look.font].name }}
      </span>
      <span class="flex-none text-[14px] tabular-nums text-muted dark:text-night-muted">
        {{ look.size }}{{ unit === "%" ? "%" : " px" }}
      </span>
      <UIcon
        name="i-heroicons-chevron-down-20-solid"
        size="20"
        class="flex-none text-muted transition-transform group-open/style:rotate-180 dark:text-night-muted"
        aria-hidden="true"
      />
    </summary>

    <div class="flex flex-col gap-4 px-3 pb-3 pt-2">
      <PosterChoice v-model="look.font" :legend="t('poster.font')" :options="fonts" :columns="2">
        <template #default="{ option }">
          <span :style="fontStyle(option.value)">{{ option.label }}</span>
        </template>
      </PosterChoice>
      <PosterChoice v-model="look.weight" :legend="t('poster.weight')" :options="weights" />
      <PosterChoice v-if="align" v-model="look.align" :legend="t('poster.align')" :options="aligns" />
      <PosterRange
        v-model="look.size"
        :label="t('poster.textSize')"
        :range="POSTER_RANGES[name]"
        :unit="unit"
      />
      <PosterColor v-model="look.color" :label="t('poster.color')" />
      <slot />
    </div>
  </details>
</template>
