<script setup>
// Named styles: save the current look, and apply, update, rename or delete a
// saved one.
const props = defineProps({
  // What usePosterWork() returns.
  work: { type: Object, required: true },
});
const {
  styles,
  activeStyle,
  activeChanged,
  isUnsaved,
  saveStyle,
  updateStyle,
  renameStyle,
  removeStyle,
  applyStyle,
} = props.work;
const { t } = useLocale();
const { confirm } = useConfirm();

const failed = ref(false);
const attempt = (ok) => {
  failed.value = !ok;
  return ok;
};

const newName = ref("");
const save = async () => {
  const name = newName.value.trim();
  if (!name) return;
  const same = findPosterStyle(styles.value, name);
  if (same) {
    const ok = await confirm({
      title: t("poster.styleReplaceTitle", { name: same.name }),
      message: t("poster.styleReplaceMessage"),
      confirmLabel: t("poster.styleReplace"),
    });
    if (!ok) return;
  }
  if (attempt(same ? updateStyle(same.id) : saveStyle(name))) newName.value = "";
};

const apply = async (style) => {
  if (isUnsaved()) {
    const ok = await confirm({
      title: t("poster.styleApplyTitle", { name: style.name }),
      message: t("poster.styleApplyMessage"),
      confirmLabel: t("poster.styleApply"),
    });
    if (!ok) return;
  }
  failed.value = false;
  applyStyle(style.id);
};

const remove = async (style) => {
  const ok = await confirm({
    title: t("poster.styleDeleteTitle", { name: style.name }),
    message: t("poster.styleDeleteMessage"),
    confirmLabel: t("poster.elementDelete"),
  });
  if (ok) attempt(removeStyle(style.id));
};

// Renaming happens in the row itself.
const renaming = ref(null);
const draft = ref("");
const taken = computed(() => {
  const same = findPosterStyle(styles.value, draft.value);
  return !!same && same.id !== renaming.value;
});
const startRename = (style) => {
  renaming.value = style.id;
  draft.value = style.name;
};
const finishRename = (style) => {
  if (!draft.value.trim() || taken.value) return;
  if (draft.value.trim() === style.name || attempt(renameStyle(style.id, draft.value))) {
    renaming.value = null;
  }
};
const vFocus = { mounted: (el) => el.select() };

// A tiny poster in the style's own colours.
const chip = ({ fields, look }) => {
  const { width, height } = POSTER_SIZES[fields.size];
  return {
    aspectRatio: `${width} / ${height}`,
    background: look.background.color,
    color: look.title.color,
    fontFamily: posterFontFamily(look.title.font),
    fontWeight: posterFontWeight(look.title.font, look.title.weight),
  };
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <ul v-if="styles.list.length" class="flex flex-col gap-2">
      <li
        v-for="style in styles.list"
        :key="style.id"
        class="flex items-center gap-3 rounded-2xl bg-field p-2.5 dark:bg-midnight"
        :class="{ 'ring-2 ring-royal dark:ring-periwinkle': style.id === styles.active }"
      >
        <span class="flex h-14 w-14 flex-none items-center justify-center" aria-hidden="true">
          <span class="chip" :style="chip(style)">
            <span
              v-if="style.look.background.circle"
              class="chip__circle"
              :style="{ background: style.look.background.circleColor }"
            />
            <span class="relative">ก</span>
          </span>
        </span>

        <form v-if="renaming === style.id" class="min-w-0 flex-1" @submit.prevent="finishRename(style)">
          <input
            v-model="draft"
            v-focus
            type="text"
            maxlength="60"
            class="field__input"
            :aria-label="t('poster.styleName')"
            :aria-invalid="taken"
            @keydown.esc="renaming = null"
          />
          <p v-if="taken" class="mt-1 text-[13px] text-alizarin-crimson-700 dark:text-alizarin-crimson-300" role="alert">
            {{ t("poster.styleTaken") }}
          </p>
          <div class="mt-1 flex gap-1">
            <button type="submit" class="text-btn font-semibold" :disabled="!draft.trim() || taken">
              {{ t("poster.styleSave") }}
            </button>
            <button type="button" class="text-btn" @click="renaming = null">{{ t("common.cancel") }}</button>
          </div>
        </form>

        <div v-else class="min-w-0 flex-1">
          <div class="flex items-center">
            <p class="min-w-0 flex-1 break-words text-[15px] font-semibold leading-snug text-navy dark:text-night-text">
              {{ style.name }}
            </p>
            <button
              type="button"
              class="icon-btn flex-none"
              :aria-label="t('poster.styleRename', { name: style.name })"
              @click="startRename(style)"
            >
              <UIcon name="i-heroicons-pencil-square-20-solid" size="20" />
            </button>
            <button
              type="button"
              class="icon-btn icon-btn--remove flex-none"
              :aria-label="t('poster.styleDelete', { name: style.name })"
              @click="remove(style)"
            >
              <UIcon name="i-heroicons-trash-20-solid" size="20" />
            </button>
          </div>
          <p v-if="style.id === styles.active" class="field__hint">
            {{ activeChanged ? t("poster.styleChanged") : t("poster.styleActive") }}
          </p>
          <div v-if="style.id !== styles.active || activeChanged" class="-ml-3 flex">
            <button
              v-if="style.id === styles.active"
              type="button"
              class="text-btn font-semibold"
              :aria-label="t('poster.styleUpdateAria', { name: style.name })"
              @click="attempt(updateStyle(style.id))"
            >
              {{ t("poster.styleUpdate") }}
            </button>
            <button
              type="button"
              class="text-btn"
              :aria-label="t('poster.styleApplyAria', { name: style.name })"
              @click="apply(style)"
            >
              {{ t("poster.styleApply") }}
            </button>
          </div>
        </div>
      </li>
    </ul>

    <form class="flex flex-col gap-1.5" @submit.prevent="save">
      <label class="field__label" for="poster-style-name">{{ t("poster.styleNew") }}</label>
      <div class="flex gap-2">
        <input
          id="poster-style-name"
          v-model="newName"
          type="text"
          maxlength="60"
          class="field__input min-w-0 flex-1"
          :placeholder="t('poster.styleNamePlaceholder')"
        />
        <button type="submit" class="btn btn--line flex-none" :disabled="!newName.trim()">
          {{ t("poster.styleSave") }}
        </button>
      </div>
      <p class="field__hint">{{ t("poster.styleHint") }}</p>
    </form>
    <p v-if="failed" class="preview-error" role="alert">{{ t("poster.styleFailed") }}</p>
  </div>
</template>

<style lang="postcss" scoped>
.chip {
  @apply relative flex max-h-full items-center justify-center overflow-hidden rounded-md text-[20px] leading-none ring-1 ring-gold-line dark:ring-night-muted/50;
  width: auto;
  height: 100%;
}
.chip__circle {
  @apply absolute left-1/2 top-1/2 w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full;
  aspect-ratio: 1;
}
</style>
