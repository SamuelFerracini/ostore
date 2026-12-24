<script setup>
// Controls for the placed pictures and badges. The list shows the top layer
// first; the selected one opens its settings.
const props = defineProps({
  // What usePosterWork() returns.
  work: { type: Object, required: true },
});
const {
  elements,
  selected,
  pictureUrls,
  pictureSaving,
  pictureErrors,
  addBadge,
  addPictures,
  removeElement,
  shiftLayer,
  duplicate,
} = props.work;
const { t } = useLocale();

const layers = computed(() => [...elements.value].reverse());
const nameOf = (el) =>
  el.type === "badge" ? el.text.trim() || t("poster.badge") : el.name || t("poster.placedPicture");

const input = ref(null);
const onPicked = (event) => {
  const files = [...event.target.files];
  event.target.value = ""; // let the same file be picked again
  if (files.length) addPictures(files);
};

const actions = computed(() => {
  const i = elements.value.findIndex((el) => el.id === selected.value);
  return [
    {
      key: "elementForward",
      icon: "i-heroicons-arrow-up-20-solid",
      disabled: i === elements.value.length - 1,
      run: (id) => shiftLayer(id, 1),
    },
    {
      key: "elementBack",
      icon: "i-heroicons-arrow-down-20-solid",
      disabled: i === 0,
      run: (id) => shiftLayer(id, -1),
    },
    { key: "elementDuplicate", icon: "i-heroicons-document-duplicate-20-solid", run: duplicate },
    { key: "elementDelete", icon: "i-heroicons-trash-20-solid", remove: true, run: removeElement },
  ];
});
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="grid grid-cols-2 gap-2">
      <button type="button" class="btn btn--line px-3" :disabled="!!pictureSaving" @click="input.click()">
        {{ pictureSaving === "elements" ? t("poster.pictureSaving") : t("poster.elementAddPicture") }}
      </button>
      <button type="button" class="btn btn--line px-3" @click="addBadge">
        {{ t("poster.elementAddBadge") }}
      </button>
    </div>
    <input
      ref="input"
      type="file"
      multiple
      class="hidden"
      :accept="PICTURE_TYPES.join(',')"
      @change="onPicked"
    />
    <p v-if="pictureErrors.elements" class="preview-error" role="alert">
      {{ t(`poster.picture.${pictureErrors.elements}`) }}
    </p>

    <p v-if="!layers.length" class="field__hint">{{ t("poster.elementsEmpty") }}</p>
    <template v-else>
      <ul class="flex flex-col gap-2">
        <li
          v-for="el in layers"
          :key="el.id"
          class="layer-row"
          :class="{ 'layer-row--open': el.id === selected }"
        >
          <button
            type="button"
            class="flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-2.5 py-1.5 text-left"
            :aria-expanded="el.id === selected"
            @click="selected = el.id === selected ? null : el.id"
          >
            <span class="layer-row__thumb">
              <img
                v-if="el.type === 'picture' && pictureUrls[el.picture]"
                :src="pictureUrls[el.picture]"
                alt=""
                class="h-full w-full object-contain"
              />
              <span
                v-else-if="el.type === 'badge'"
                class="flex h-full w-full items-center justify-center text-[17px]"
                :style="{
                  color: el.color,
                  background: el.filled ? el.background : undefined,
                  fontFamily: posterFontFamily(el.font),
                  fontWeight: posterFontWeight(el.font, el.weight),
                }"
                aria-hidden="true"
              >ก</span>
            </span>
            <span class="min-w-0 flex-1 truncate text-[15px] font-medium text-navy dark:text-night-text">
              {{ nameOf(el) }}
            </span>
            <UIcon
              name="i-heroicons-chevron-down-20-solid"
              size="20"
              class="flex-none text-muted transition-transform dark:text-night-muted"
              :class="{ 'rotate-180': el.id === selected }"
              aria-hidden="true"
            />
          </button>

          <div v-if="el.id === selected" class="flex flex-col gap-4 px-3 pb-3 pt-1">
            <div class="grid grid-cols-4 gap-1">
              <button
                v-for="action in actions"
                :key="action.key"
                type="button"
                class="layer-action"
                :class="{ 'layer-action--remove': action.remove }"
                :disabled="action.disabled"
                @click="action.run(el.id)"
              >
                <UIcon :name="action.icon" size="20" aria-hidden="true" />
                {{ t(`poster.${action.key}`) }}
              </button>
            </div>

            <PosterRange
              v-if="el.type === 'picture'"
              v-model="el.size"
              :label="t('poster.elementWidth')"
              :range="POSTER_RANGES.picture"
            />
            <template v-else>
              <label class="field">
                <span class="field__label">{{ t("poster.badgeText") }}</span>
                <textarea v-model="el.text" rows="2" class="field__input field__input--area" />
              </label>
              <PosterTextStyle
                :model-value="el"
                name="badge"
                :label="t('poster.badgeText')"
                :align="false"
              />
              <div>
                <PosterCheck v-model="el.filled" :label="t('poster.badgeFilled')" />
                <template v-if="el.filled">
                  <PosterColor v-model="el.background" :label="t('poster.backgroundColor')" />
                  <PosterRange
                    v-model="el.radius"
                    :label="t('poster.radius')"
                    :range="POSTER_RANGES.badgeRadius"
                    class="mt-2"
                  />
                </template>
              </div>
            </template>
          </div>
        </li>
      </ul>
      <p class="field__hint">{{ t("poster.elementsHint") }}</p>
      <p class="field__hint max-lg:hidden">{{ t("poster.elementsKeys") }}</p>
    </template>
  </div>
</template>

<style lang="postcss" scoped>
.layer-row {
  @apply rounded-2xl bg-field dark:bg-midnight;
}
.layer-row--open {
  @apply bg-white ring-2 ring-royal dark:bg-midnight-surface dark:ring-periwinkle;
}
/* Mid grey, so a white and a black logo both show. */
.layer-row__thumb {
  @apply h-10 w-10 flex-none overflow-hidden rounded-xl bg-[#cfc6c9];
}
.layer-action {
  @apply flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[13px] leading-tight text-navy transition hover:bg-mist disabled:opacity-40 disabled:hover:bg-transparent dark:text-night-text dark:hover:bg-midnight;
}
.layer-action--remove {
  @apply text-alizarin-crimson-700 dark:text-alizarin-crimson-300;
}
</style>
