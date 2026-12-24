<script setup>
import { domToBlob } from "modern-screenshot";

definePageMeta({ middleware: "admin" });

const { t } = useLocale();
const { isAdmin } = useAdmin();
const { items, remove, move, setLabel, clear } = usePosterSelection();
const { confirm } = useConfirm();

useHead({
  title: () => t("poster.pageTitle"),
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

// ?admin=0 while on this page: leave it.
watch(isAdmin, (on) => {
  if (!on) navigateTo("/");
});

// Texts, size and look, remembered between visits.
const fields = reactive({ ...DEFAULT_POSTER_FIELDS });
const look = reactive(defaultPosterStyle());
const settingsLoaded = ref(false);
const saveFailed = ref(false);

const readSaved = (key) => {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null; // storage blocked
  }
};
const save = (key, value) => {
  if (!settingsLoaded.value) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    saveFailed.value = false;
  } catch (e) {
    saveFailed.value = true; // storage blocked or full
  }
};

onMounted(() => {
  Object.assign(fields, readPosterFields(readSaved(POSTER_FIELDS_KEY)));
  Object.assign(look, readPosterStyle(readSaved(POSTER_STYLE_KEY)));
  settingsLoaded.value = true;
});

watch(fields, () => save(POSTER_FIELDS_KEY, fields));
watch(look, () => save(POSTER_STYLE_KEY, look));

// Background picture: the look keeps its id, the browser database the file.
const { savePicture, loadPicture, removePicture } = usePosterPictures();
const pictureUrl = ref("");
const pictureError = ref("");
const pictureSaving = ref(false);
const pictureInput = ref(null);

const showPicture = (blob) => {
  if (pictureUrl.value) URL.revokeObjectURL(pictureUrl.value);
  pictureUrl.value = blob ? URL.createObjectURL(blob) : "";
};

watch(
  () => look.background.picture,
  async (id) => {
    let blob = null;
    let gone = false;
    try {
      if (id) blob = await loadPicture(id);
      gone = !!id && !blob;
    } catch (e) {
      pictureError.value = "failed";
    }
    // The choice can change while the picture loads.
    if (id !== look.background.picture) return;
    showPicture(blob);
    if (gone) look.background.picture = null; // the browser cleared it
  },
);
onBeforeUnmount(() => showPicture(null));

const dropPicture = () => {
  const id = look.background.picture;
  look.background.picture = null;
  pictureError.value = "";
  // Nothing points at the file any more, so a failed delete is harmless.
  if (id) removePicture(id).catch(() => {});
};

const onPicturePicked = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = ""; // let the same file be picked again
  if (!file) return;
  pictureSaving.value = true;
  pictureError.value = "";
  try {
    const id = await savePicture(file);
    dropPicture();
    look.background.picture = id;
  } catch (e) {
    pictureError.value = e.code || "failed";
  } finally {
    pictureSaving.value = false;
  }
};

const resetStyle = async () => {
  const ok = await confirm({
    title: t("poster.resetTitle"),
    message: t("poster.resetMessage"),
    confirmLabel: t("poster.reset"),
  });
  if (!ok) return;
  dropPicture();
  Object.assign(look, defaultPosterStyle());
};

const choices = (values, key) => values.map((value) => ({ value, label: t(`${key}.${value}`) }));
const sizeOptions = computed(() =>
  Object.keys(POSTER_SIZES).map((value) => ({ value, label: t(`poster.${value}`) })),
);
const columnOptions = POSTER_COLUMNS.map((value) => ({ value, label: String(value) }));
const pricePositions = computed(() => choices(POSTER_PRICE_POSITIONS, "poster.pricePosition"));

const size = computed(() => POSTER_SIZES[fields.size]);

// Preview: scale the full-size poster down to fit the column and the screen.
// On a phone it stays in view above the controls, small enough to leave room.
const frame = ref(null);
const { width: frameWidth } = useElementSize(frame);
const { width: windowWidth, height: windowHeight } = useWindowSize();
const isWide = useMediaQuery("(min-width: 1024px)");
const largePreview = ref(false);
const compact = computed(() => !isWide.value && !largePreview.value);
const scale = computed(() => {
  const w = compact.value ? windowWidth.value * 0.42 : frameWidth.value || 360;
  const h = compact.value
    ? Math.max(170, windowHeight.value * 0.28)
    : Math.max(320, windowHeight.value - 200);
  return Math.min(1, w / size.value.width, h / size.value.height);
});
const scaledBox = computed(() => ({
  width: `${Math.round(size.value.width * scale.value)}px`,
  height: `${Math.round(size.value.height * scale.value)}px`,
}));

// Images that failed to load through the proxy.
const failed = ref(new Set());
const onImageError = (id) => {
  failed.value = new Set(failed.value).add(id);
};
watch(
  () => items.value.map((p) => p.id),
  (ids) => {
    const keep = new Set(ids);
    failed.value = new Set([...failed.value].filter((id) => keep.has(id)));
  },
);
const failedCount = computed(
  () => items.value.filter((p) => failed.value.has(p.id)).length,
);

const poster = ref(null);
const exporting = ref(false);
const exportError = ref("");

const waitForAssets = async (root) => {
  await document.fonts.ready;
  // Thai, Latin, digits and the baht sign, plus every letter on this poster.
  const sample = `ก฿ 0123 Aa ${root.textContent}`;
  const inUse = ["title", "subtitle", "price", "footer", "credit"].map(
    (name) =>
      `${posterFontWeight(look[name].font, look[name].weight)} 40px "${POSTER_FONTS[look[name].font].name}"`,
  );
  await Promise.all([...new Set(inUse)].map((font) => document.fonts.load(font, sample)));
  const imgs = [...root.querySelectorAll("img")];
  await Promise.all(
    imgs.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          }),
    ),
  );
  await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
  // A font that just loaded changes the label sizes: let the grid settle.
  await new Promise((resolve) => setTimeout(resolve, 100));
  return imgs.filter((img) => !img.naturalWidth).length;
};

const download = async () => {
  const node = poster.value?.$el;
  if (!node || exporting.value || !items.value.length) return;
  exporting.value = true;
  exportError.value = "";
  try {
    const missing = await waitForAssets(node);
    if (missing) {
      exportError.value = t("poster.imagesFailed", { n: missing });
      return;
    }
    const blob = await domToBlob(node, {
      width: size.value.width,
      height: size.value.height,
      scale: 1,
      type: "image/png",
      backgroundColor: look.background.color,
      // The copy gets each computed width cut to two decimals, which can push
      // the last word of a price onto a second line. Let labels size themselves.
      onCloneEachNode: (el) => {
        if (el.classList?.contains("poster__label")) el.style.width = "max-content";
      },
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `poster-${fields.size}-${size.value.width}x${size.value.height}-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) {
    exportError.value = t("poster.exportFailed", { msg: e?.message || String(e) });
  } finally {
    exporting.value = false;
  }
};
</script>

<template>
  <div class="builder">
    <div class="builder__head">
      <h1 class="builder__title">{{ t("poster.pageTitle") }}</h1>
      <NuxtLink to="/products" class="builder__link">{{ t("poster.addMore") }}</NuxtLink>
    </div>

    <div class="builder__layout">
      <!-- Controls -->
      <div class="builder__controls">
        <p v-if="saveFailed" class="preview-error" role="alert">{{ t("poster.saveFailed") }}</p>

        <PosterSection :title="t('poster.text')" open>
          <div class="text-item">
            <label class="field">
              <span class="field__label">{{ t("poster.title") }}</span>
              <input v-model="fields.title" type="text" class="field__input" />
            </label>
            <PosterTextStyle v-model="look.title" name="title" :label="t('poster.title')" />
          </div>
          <div class="text-item">
            <label class="field">
              <span class="field__label">{{ t("poster.subtitle") }}</span>
              <input v-model="fields.subtitle" type="text" class="field__input" />
            </label>
            <PosterTextStyle v-model="look.subtitle" name="subtitle" :label="t('poster.subtitle')" />
          </div>
          <div class="text-item">
            <span class="field__label">{{ t("poster.prices") }}</span>
            <PosterTextStyle v-model="look.price" name="price" :label="t('poster.prices')" />
            <span class="field__hint">{{ t("poster.pricesHint") }}</span>
          </div>
          <div class="text-item">
            <label class="field">
              <span class="field__label">{{ t("poster.footer") }}</span>
              <textarea v-model="fields.footer" rows="3" class="field__input field__input--area" />
              <span class="field__hint">{{ t("poster.footerHint") }}</span>
            </label>
            <PosterTextStyle v-model="look.footer" name="footer" :label="t('poster.footer')">
              <div>
                <PosterCheck v-model="look.footer.outline" :label="t('poster.outline')" />
                <PosterColor
                  v-if="look.footer.outline"
                  v-model="look.footer.outlineColor"
                  :label="t('poster.outlineColor')"
                />
                <p v-else class="field__hint">{{ t("poster.outlineOff") }}</p>
              </div>
            </PosterTextStyle>
          </div>
          <div class="text-item">
            <label class="field">
              <span class="field__label">{{ t("poster.credit") }}</span>
              <input v-model="fields.credit" type="text" class="field__input" />
            </label>
            <PosterTextStyle v-model="look.credit" name="credit" :label="t('poster.credit')" />
          </div>
        </PosterSection>

        <PosterSection :title="t('poster.layout')">
          <div class="stack">
            <PosterChoice v-model="fields.size" :legend="t('poster.size')" :options="sizeOptions">
              <template #default="{ option }">
                <span class="font-semibold">{{ option.label }}</span>
                <span class="mt-1 text-[13px] tabular-nums text-muted dark:text-night-muted">
                  {{ POSTER_SIZES[option.value].width }}×{{ POSTER_SIZES[option.value].height }}
                </span>
              </template>
            </PosterChoice>
            <PosterChoice
              v-model="look.layout.columns"
              :legend="t('poster.columns')"
              :options="columnOptions"
            />
            <PosterChoice
              v-model="look.layout.pricePosition"
              :legend="t('poster.pricePosition')"
              :options="pricePositions"
              :columns="2"
            />
            <PosterRange
              v-model="look.layout.gap"
              :label="t('poster.gap')"
              :range="POSTER_RANGES.gap"
            />
            <PosterRange
              v-model="look.layout.radius"
              :label="t('poster.radius')"
              :range="POSTER_RANGES.radius"
              unit="px"
            />
            <PosterColor v-model="look.layout.tileColor" :label="t('poster.tileColor')" />
          </div>
        </PosterSection>

        <PosterSection :title="t('poster.background')">
          <div class="stack">
            <PosterColor v-model="look.background.color" :label="t('poster.backgroundColor')" />
            <div>
              <PosterCheck v-model="look.background.circle" :label="t('poster.circle')" />
              <template v-if="look.background.circle">
                <PosterColor v-model="look.background.circleColor" :label="t('poster.circleColor')" />
                <PosterRange
                  v-model="look.background.circleSize"
                  :label="t('poster.circleSize')"
                  :range="POSTER_RANGES.circleSize"
                  class="mt-2"
                />
              </template>
            </div>
            <div class="flex flex-col gap-2">
              <span class="field__label">{{ t("poster.picture") }}</span>
              <div class="flex items-center gap-3">
                <img v-if="pictureUrl" :src="pictureUrl" alt="" class="h-14 w-14 flex-none rounded-xl object-cover" />
                <button
                  type="button"
                  class="btn btn--line flex-1"
                  :disabled="pictureSaving"
                  @click="pictureInput.click()"
                >
                  {{
                    pictureSaving
                      ? t("poster.pictureSaving")
                      : look.background.picture
                        ? t("poster.pictureReplace")
                        : t("poster.pictureAdd")
                  }}
                </button>
                <button
                  v-if="look.background.picture"
                  type="button"
                  class="icon-btn icon-btn--remove h-11 w-11"
                  :aria-label="t('poster.pictureRemove')"
                  @click="dropPicture"
                >
                  <UIcon name="i-heroicons-x-mark-20-solid" size="20" />
                </button>
              </div>
              <input
                ref="pictureInput"
                type="file"
                class="hidden"
                :accept="PICTURE_TYPES.join(',')"
                @change="onPicturePicked"
              />
              <p v-if="pictureError" class="preview-error" role="alert">
                {{ t(`poster.picture.${pictureError}`) }}
              </p>
              <p v-else class="field__hint">{{ t("poster.pictureHint") }}</p>
              <PosterRange
                v-if="look.background.picture"
                v-model="look.background.pictureOpacity"
                :label="t('poster.pictureOpacity')"
                :range="POSTER_RANGES.pictureOpacity"
              />
            </div>
          </div>
        </PosterSection>

        <button type="button" class="text-btn self-end" @click="resetStyle">
          {{ t("poster.reset") }}
        </button>

        <PosterSection :title="t('poster.products', { n: items.length })" open>
          <div v-if="!items.length" class="empty">
            <p class="empty__title">{{ t("poster.empty") }}</p>
            <p class="empty__hint">{{ t("poster.emptyHint") }}</p>
            <NuxtLink to="/products" class="btn btn--gold">{{ t("poster.browse") }}</NuxtLink>
          </div>

          <ol v-else class="list">
            <li
              v-for="(item, i) in items"
              :key="item.id"
              class="row"
              :class="{ 'row--failed': failed.has(item.id) }"
            >
              <span class="row__n">{{ i + 1 }}</span>
              <img :src="posterImageSrc(item.primaryImage)" alt="" class="row__thumb" />
              <div class="row__body">
                <p class="row__name" :title="item.name">{{ item.name }}</p>
                <textarea
                  :value="item.label"
                  rows="1"
                  class="row__label"
                  :placeholder="posterDefaultLabel(item)"
                  :aria-label="t('poster.labelAria', { name: item.name })"
                  @input="setLabel(item.id, $event.target.value)"
                />
                <p v-if="failed.has(item.id)" class="row__error">{{ t("poster.imageFailed") }}</p>
              </div>
              <div class="row__actions">
                <button
                  type="button"
                  class="icon-btn"
                  :disabled="i === 0"
                  :aria-label="t('poster.moveUp', { name: item.name })"
                  @click="move(i, -1)"
                >
                  <UIcon name="i-heroicons-chevron-up-20-solid" size="20" />
                </button>
                <button
                  type="button"
                  class="icon-btn"
                  :disabled="i === items.length - 1"
                  :aria-label="t('poster.moveDown', { name: item.name })"
                  @click="move(i, 1)"
                >
                  <UIcon name="i-heroicons-chevron-down-20-solid" size="20" />
                </button>
                <button
                  type="button"
                  class="icon-btn icon-btn--remove"
                  :aria-label="t('poster.remove', { name: item.name })"
                  @click="remove(item.id)"
                >
                  <UIcon name="i-heroicons-x-mark-20-solid" size="20" />
                </button>
              </div>
            </li>
          </ol>
          <div v-if="items.length" class="mt-3 flex items-start justify-between gap-3">
            <p class="field__hint">{{ t("poster.labelHint") }}</p>
            <button type="button" class="text-btn flex-none" @click="clear">
              {{ t("poster.clear") }}
            </button>
          </div>
        </PosterSection>
      </div>

      <!-- Preview + export -->
      <div class="builder__preview" :class="{ 'builder__preview--compact': !largePreview }">
        <div class="preview-bar">
          <p class="preview-bar__meta">
            {{
              t("poster.previewMeta", {
                size: `${size.width}×${size.height}`,
                pct: String(Math.round(scale * 100)),
              })
            }}
          </p>
          <button
            type="button"
            class="btn btn--navy"
            :disabled="!items.length || exporting"
            @click="download"
          >
            <UIcon
              :name="exporting ? 'i-svg-spinners-180-ring' : 'i-iconamoon-download-bold'"
              size="18"
              aria-hidden="true"
            />
            {{ exporting ? t("poster.exporting") : t("poster.download") }}
          </button>
          <button type="button" class="text-btn lg:hidden" @click="largePreview = !largePreview">
            {{ largePreview ? t("poster.previewSmaller") : t("poster.previewLarger") }}
          </button>
        </div>
        <p v-if="exportError" class="preview-error" role="alert">{{ exportError }}</p>
        <p v-else-if="failedCount" class="preview-error" role="status">
          {{ t("poster.imagesFailed", { n: failedCount }) }}
        </p>

        <div ref="frame" class="preview-frame">
          <div class="preview-box" :style="scaledBox">
            <div class="preview-scale" :style="{ transform: `scale(${scale})` }">
              <ClientOnly>
                <PosterCanvas
                  ref="poster"
                  :items="items"
                  :title="fields.title"
                  :subtitle="fields.subtitle"
                  :footer="fields.footer"
                  :credit="fields.credit"
                  :width="size.width"
                  :height="size.height"
                  :look="look"
                  :picture="pictureUrl"
                  @image-error="onImageError"
                />
              </ClientOnly>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="postcss" scoped>
.builder {
  @apply mx-auto max-w-[1280px] px-4 pb-16 pt-6 lg:px-8 lg:pt-10;
}
.builder__head {
  @apply mb-6 flex flex-wrap items-baseline justify-between gap-3;
}
.builder__title {
  @apply font-display-th text-[28px] font-semibold text-navy dark:text-night-text lg:text-[34px];
}
.builder__link {
  @apply text-[15px] text-royal underline underline-offset-2 dark:text-night-price;
}

.builder__layout {
  @apply flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(340px,420px)_1fr] lg:items-start lg:gap-8;
}
.builder__controls {
  @apply order-2 flex flex-col gap-5 lg:order-1;
}
.builder__preview {
  @apply order-1 flex min-w-0 flex-col gap-3 lg:sticky lg:top-[calc(var(--admin-bar-h,0px)+5.5rem)] lg:order-2;
}

/* Phone: a slim bar that stays under the site header, poster beside buttons. */
@media (max-width: 1023px) {
  .builder__preview--compact {
    @apply sticky top-[calc(var(--admin-bar-h,0px)+4.1rem)] z-30 -mx-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 border-b border-gold-line bg-ivory px-4 py-3 dark:border-midnight-line dark:bg-midnight;
  }
  .builder__preview--compact .preview-bar {
    @apply order-2 flex-col flex-nowrap items-stretch gap-1.5;
  }
  .builder__preview--compact .preview-bar .btn {
    @apply px-3 text-[14px];
  }
  .builder__preview--compact .preview-error {
    @apply order-3 col-span-2;
  }
}

.field {
  @apply mb-4 flex flex-col gap-1.5 last:mb-0;
}
.field__label {
  @apply text-[14px] font-medium text-muted dark:text-night-muted;
}
.field__input {
  @apply min-h-[44px] w-full rounded-xl border border-sky bg-field px-3 text-[16px] text-navy outline-none transition focus:border-royal focus:bg-white dark:border-midnight-line dark:bg-midnight dark:text-night-text dark:focus:border-periwinkle;
}
.field__input--area {
  @apply resize-y py-2.5 leading-snug;
}
.field__hint {
  @apply text-[13px] text-muted dark:text-night-muted;
}

.text-item {
  @apply mb-6 flex flex-col gap-2 last:mb-0;
}
.text-item .field {
  @apply mb-0;
}
.stack {
  @apply flex flex-col gap-5;
}

.text-btn {
  @apply min-h-[36px] rounded-full px-3 text-[14px] text-royal transition hover:bg-mist dark:text-night-price dark:hover:bg-midnight;
}

.list {
  @apply flex flex-col gap-2;
}
.row {
  @apply flex items-start gap-3 rounded-2xl border border-transparent bg-field p-2.5 dark:bg-midnight;
}
.row--failed {
  @apply border-alizarin-crimson-300;
}
.row__n {
  @apply mt-1 w-5 flex-none text-center text-[14px] font-semibold tabular-nums text-muted dark:text-night-muted;
}
.row__thumb {
  @apply h-14 w-14 flex-none rounded-xl bg-photo object-contain;
}
.row__body {
  @apply flex min-w-0 flex-1 flex-col gap-1.5;
}
.row__name {
  @apply truncate text-[14px] font-medium text-navy dark:text-night-text;
}
.row__label {
  @apply min-h-[36px] w-full resize-y rounded-lg border border-sky bg-white px-2.5 py-1.5 text-[14px] leading-snug text-navy outline-none transition placeholder:text-navy/60 focus:border-royal dark:border-midnight-line dark:bg-midnight-surface dark:text-night-text dark:placeholder:text-night-muted;
}
.row__error {
  @apply text-[13px] text-alizarin-crimson-700 dark:text-alizarin-crimson-300;
}
.row__actions {
  @apply flex flex-none flex-col items-center;
}
.icon-btn {
  @apply flex h-9 w-9 items-center justify-center rounded-full text-navy transition hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent dark:text-night-text dark:hover:bg-midnight-surface;
}
.icon-btn--remove {
  @apply text-muted hover:text-alizarin-crimson-700 dark:text-night-muted;
}

.empty {
  @apply flex flex-col items-start gap-2 rounded-2xl bg-field p-4 dark:bg-midnight;
}
.empty__title {
  @apply text-[15px] font-semibold text-navy dark:text-night-text;
}
.empty__hint {
  @apply text-[14px] text-muted dark:text-night-muted;
}

.btn {
  @apply inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100;
}
.btn--gold {
  @apply mt-1 bg-gold text-navy hover:bg-gold-light;
}
.btn--line {
  @apply border border-gold-line text-navy hover:bg-mist dark:border-midnight-line dark:text-night-text dark:hover:bg-midnight;
}
.btn--navy {
  @apply bg-navy text-gold-light hover:bg-royal dark:bg-gold dark:text-navy dark:hover:bg-gold-light;
}

.preview-bar {
  @apply flex flex-wrap items-center justify-between gap-3;
}
.preview-bar__meta {
  @apply text-[14px] tabular-nums text-muted dark:text-night-muted max-lg:w-full;
}
.preview-error {
  @apply rounded-xl bg-alizarin-crimson-50 px-3 py-2 text-[14px] text-alizarin-crimson-800 dark:bg-alizarin-crimson-950 dark:text-alizarin-crimson-200;
}

.preview-frame {
  @apply flex w-full justify-center;
}
.preview-box {
  @apply relative overflow-hidden rounded-md shadow-[0_18px_50px_rgba(46,36,40,0.18)] ring-1 ring-gold-line dark:ring-midnight-line;
}
.preview-scale {
  @apply absolute left-0 top-0;
  transform-origin: top left;
}
</style>
