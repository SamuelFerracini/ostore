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

const work = usePosterWork();
const {
  fields,
  look,
  elements,
  saveFailed,
  pictureUrls,
  pictureSaving,
  pictureErrors,
  picturesReady,
  dropBackground,
  setBackground,
  selected,
  removeElement,
  resetLook,
  styles,
} = work;

const backgroundUrl = computed(() => pictureUrls.value[look.background.picture] || "");
const pictureInput = ref(null);
const onPicturePicked = (event) => {
  const file = event.target.files?.[0];
  event.target.value = ""; // let the same file be picked again
  if (file) setBackground(file);
};

const resetStyle = async () => {
  const ok = await confirm({
    title: t("poster.resetTitle"),
    message: t("poster.resetMessage"),
    confirmLabel: t("poster.reset"),
  });
  if (ok) resetLook();
};

// Pictures and badges on the preview.
const boxes = shallowRef({});
const elementsSection = ref(null);
const changeElement = (id, values) => {
  const el = elements.value.find((e) => e.id === id);
  if (el) Object.assign(el, values);
};
// Selecting one on the preview shows its settings.
watch(selected, (id) => {
  if (id && elementsSection.value) elementsSection.value.$el.open = true;
});
const onPreviewClick = (event) => {
  if (!event.target.closest("[data-element]")) selected.value = null;
};

const choices = (values, key) => values.map((value) => ({ value, label: t(`${key}.${value}`) }));
const sizeOptions = computed(() =>
  Object.keys(POSTER_SIZES).map((value) => ({ value, label: t(`poster.${value}`) })),
);
const columnOptions = POSTER_COLUMNS.map((value) => ({ value, label: String(value) }));
const pricePositions = computed(() => choices(POSTER_PRICE_POSITIONS, "poster.pricePosition"));

const size = computed(() => POSTER_SIZES[fields.size]);

// The picks, split into pages. The preview shows one.
const page = ref(1);
const current = computed(() => posterPage(items.value, page.value, look.layout.perPage));
// Fewer picks or bigger pages can leave the page past the end.
watch(
  () => current.value.page,
  (n) => {
    page.value = n;
  },
);
// Left and right arrows turn the page, unless the key belongs to a control or
// to a picture or badge on the preview.
useEventListener("keydown", (event) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step || exporting.value || event.defaultPrevented) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest?.("input, textarea, select, [data-element]")) return;
  page.value = current.value.page + step;
});

// The product list scrolls in its own box and follows the page shown.
const list = ref(null);
watch(
  () => current.value.page,
  (n) => {
    const head = list.value?.querySelector(`[data-page="${n}"]`);
    // Measured from the page's first row: a stuck header reports where it is
    // stuck, not where it belongs. 8px is the gap between them.
    const row = head?.nextElementSibling;
    if (row) list.value.scrollTo({ top: row.offsetTop - head.offsetHeight - 8 });
  },
  { flush: "post" },
);
const startsPage = (i) => current.value.pages > 1 && i % look.layout.perPage === 0;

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
    : // The pager above the poster needs room too.
      Math.max(320, windowHeight.value - (current.value.pages > 1 ? 290 : 200));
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
// { page, pages } while "Download all pages" runs.
const progress = ref(null);
let closed = false;
onBeforeUnmount(() => {
  closed = true;
});

const waitForAssets = async (root) => {
  await document.fonts.ready;
  // Thai, Latin, digits and the baht sign, plus every letter on this poster.
  const sample = [...new Set(`ก฿ 0123 Aa ${root.textContent}`)].join("");
  const texts = [
    ...["title", "subtitle", "price", "footer", "credit"].map((name) => look[name]),
    ...elements.value.filter((el) => el.type === "badge"),
    ...(look.watermark.on ? [WATERMARK_FONT] : []),
  ];
  const inUse = texts.map(
    ({ font, weight }) => `${posterFontWeight(font, weight)} 40px "${POSTER_FONTS[font].name}"`,
  );
  await Promise.all([...new Set(inUse)].map((font) => document.fonts.load(font, sample)));
  const imgs = [...root.querySelectorAll("img")];
  do {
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
    // A photo without a see-through version falls back to the usual one.
    await nextTick();
  } while (imgs.some((img) => !img.complete));
  // A font that just loaded changes the label sizes: measure them now and let
  // the grid settle.
  poster.value?.measureLabels();
  await new Promise((resolve) => setTimeout(resolve, 100));
  return imgs.filter((img) => !img.naturalWidth).length;
};

const renderPng = (node) =>
  domToBlob(node, {
    width: size.value.width,
    height: size.value.height,
    scale: 1,
    type: "image/png",
    backgroundColor: look.background.color,
    // The copy gets each computed width cut to two decimals, which can push
    // the last word of a price or badge onto a second line. Let them size
    // themselves.
    onCloneEachNode: (el) => {
      if (el.classList?.contains("poster__label") || el.classList?.contains("poster__badge")) {
        el.style.width = "max-content";
      }
    },
  });

const saveFile = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

// Saves the page in view as a PNG, or every page in one ZIP. Each page is drawn
// in the preview first, so the controls are locked while this runs.
const download = async (all = false) => {
  if (!poster.value || exporting.value || !items.value.length) return;
  exporting.value = true;
  exportError.value = "";
  selected.value = null;
  const viewing = current.value.page;
  const { pages } = current.value;
  let shown = viewing;
  try {
    if (!(await picturesReady())) {
      exportError.value = t("poster.picture.failed");
      return;
    }
    const date = new Date().toISOString().slice(0, 10);
    const list = all ? Array.from({ length: pages }, (_, i) => i + 1) : [viewing];
    const { width, height } = size.value;
    const file = { size: fields.size, width, height, date, pages };
    const made = [];
    for (const n of list) {
      if (all) progress.value = { page: n, pages };
      page.value = n;
      await nextTick();
      if (closed) return;
      const node = poster.value.$el;
      const missing = await waitForAssets(node);
      if (closed) return;
      if (missing) {
        // Stay on the page with the problem.
        shown = n;
        exportError.value =
          pages > 1
            ? t("poster.pageImagesFailed", { n: missing, page: n })
            : t("poster.imagesFailed", { n: missing });
        return;
      }
      const blob = await renderPng(node);
      if (closed) return;
      const name = posterFileName({ ...file, page: n });
      if (!all) saveFile(blob, name);
      else made.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    // One file, so the browser asks once.
    if (all && !closed) {
      const zip = new Blob(zipParts(made), { type: "application/zip" });
      saveFile(zip, posterFileName({ ...file, pages: 1 }).replace(/png$/, "zip"));
    }
  } catch (e) {
    exportError.value = t("poster.exportFailed", { msg: e?.message || String(e) });
  } finally {
    page.value = shown;
    progress.value = null;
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
      <div class="builder__controls" :class="{ 'is-locked': exporting }" :inert="exporting || undefined">
        <p v-if="saveFailed" class="preview-error" role="alert">{{ t("poster.saveFailed") }}</p>

        <PosterSection :title="t('poster.styles', { n: styles.list.length })">
          <PosterStyles :work="work" />
        </PosterSection>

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
            <PosterRange
              v-model="look.layout.perPage"
              :label="t('poster.perPage')"
              :range="POSTER_RANGES.perPage"
              unit=""
            />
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
              v-model="look.layout.pagePadding"
              :label="t('poster.pagePadding')"
              :range="POSTER_RANGES.pagePadding"
            />
            <PosterRange
              v-model="look.layout.gridPadding"
              :label="t('poster.gridPadding')"
              :range="POSTER_RANGES.gridPadding"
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
                <img v-if="backgroundUrl" :src="backgroundUrl" alt="" class="h-14 w-14 flex-none rounded-xl object-cover" />
                <button
                  type="button"
                  class="btn btn--line flex-1"
                  :disabled="!!pictureSaving"
                  @click="pictureInput.click()"
                >
                  {{
                    pictureSaving === "background"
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
                  @click="dropBackground"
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
              <p v-if="pictureErrors.background" class="preview-error" role="alert">
                {{ t(`poster.picture.${pictureErrors.background}`) }}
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

        <PosterSection ref="elementsSection" :title="t('poster.elements')">
          <PosterElements :work="work" />
        </PosterSection>

        <PosterSection :title="t('poster.watermark')">
          <PosterCheck v-model="look.watermark.on" :label="t('poster.watermarkOn')" />
          <div v-if="look.watermark.on" class="stack mt-2">
            <label class="field">
              <span class="field__label">{{ t("poster.watermarkText") }}</span>
              <input v-model="look.watermark.text" type="text" class="field__input" />
            </label>
            <PosterColor v-model="look.watermark.color" :label="t('poster.color')" />
            <PosterRange
              v-model="look.watermark.opacity"
              :label="t('poster.watermarkOpacity')"
              :range="POSTER_RANGES.watermarkOpacity"
            />
            <PosterRange
              v-model="look.watermark.size"
              :label="t('poster.textSize')"
              :range="POSTER_RANGES.watermark"
              unit="px"
            />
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

          <ol v-else ref="list" class="list">
            <template v-for="(item, i) in items" :key="item.id">
              <li v-if="startsPage(i)" class="list__page" :data-page="i / look.layout.perPage + 1">
                <button
                  type="button"
                  class="list__page-btn"
                  :aria-current="current.page === i / look.layout.perPage + 1 ? 'page' : undefined"
                  @click="page = i / look.layout.perPage + 1"
                >
                  {{ t("poster.pageStart", { page: i / look.layout.perPage + 1 }) }}
                  <UIcon name="i-heroicons-eye-20-solid" size="16" aria-hidden="true" />
                </button>
              </li>
              <li
                class="row"
                :class="{ 'row--failed': failed.has(item.id) }"
              >
                <span class="row__n">{{ i + 1 }}</span>
                <img :src="posterImageSrc(item.primaryImage)" alt="" loading="lazy" class="row__thumb" />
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
            </template>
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
            v-if="current.pages === 1"
            type="button"
            class="btn btn--navy"
            :disabled="!items.length || exporting"
            @click="download()"
          >
            <UIcon
              :name="exporting ? 'i-svg-spinners-180-ring' : 'i-iconamoon-download-bold'"
              size="18"
              aria-hidden="true"
            />
            {{ exporting ? t("poster.exporting") : t("poster.download") }}
          </button>
          <div v-else class="preview-bar__downloads">
            <button type="button" class="btn btn--line" :disabled="exporting" @click="download()">
              {{ t("poster.downloadPage") }}
            </button>
            <button type="button" class="btn btn--navy" :disabled="exporting" @click="download(true)">
              <UIcon
                :name="exporting ? 'i-svg-spinners-180-ring' : 'i-iconamoon-download-bold'"
                size="18"
                aria-hidden="true"
              />
              <span aria-live="polite">{{
                progress
                  ? t("poster.making", { page: progress.page, pages: progress.pages })
                  : exporting
                    ? t("poster.exporting")
                    : t("poster.downloadAll")
              }}</span>
            </button>
          </div>
          <button type="button" class="text-btn lg:hidden" @click="largePreview = !largePreview">
            {{ largePreview ? t("poster.previewSmaller") : t("poster.previewLarger") }}
          </button>
        </div>
        <p v-if="exportError" class="preview-error" role="alert">{{ exportError }}</p>
        <p v-else-if="failedCount" class="preview-error" role="status">
          {{ t("poster.imagesFailed", { n: failedCount }) }}
        </p>

        <nav
          v-if="current.pages > 1"
          class="pager"
          :aria-label="t('poster.pagesAria')"
          :inert="exporting || undefined"
        >
          <button
            type="button"
            class="icon-btn pager__btn"
            :disabled="current.page === 1"
            :aria-label="t('poster.pageFirst')"
            @click="page = 1"
          >
            <UIcon name="i-heroicons-chevron-double-left-20-solid" size="20" />
          </button>
          <button
            type="button"
            class="icon-btn pager__btn"
            :disabled="current.page === 1"
            :aria-label="t('poster.pagePrevious')"
            @click="page = current.page - 1"
          >
            <UIcon name="i-heroicons-chevron-left-20-solid" size="20" />
          </button>
          <select
            class="pager__select"
            :value="current.page"
            :aria-label="t('poster.pageJump')"
            @change="page = Number($event.target.value)"
          >
            <option v-for="n in current.pages" :key="n" :value="n">
              {{ t("poster.pageOf", { page: n, pages: current.pages }) }}
            </option>
          </select>
          <button
            type="button"
            class="icon-btn pager__btn"
            :disabled="current.page === current.pages"
            :aria-label="t('poster.pageNext')"
            @click="page = current.page + 1"
          >
            <UIcon name="i-heroicons-chevron-right-20-solid" size="20" />
          </button>
          <button
            type="button"
            class="icon-btn pager__btn"
            :disabled="current.page === current.pages"
            :aria-label="t('poster.pageLast')"
            @click="page = current.pages"
          >
            <UIcon name="i-heroicons-chevron-double-right-20-solid" size="20" />
          </button>
        </nav>

        <div class="preview-stage" :inert="exporting || undefined">
          <div ref="frame" class="preview-frame">
            <div class="preview-box" :style="scaledBox" @click="onPreviewClick">
              <div class="preview-clip">
                <div class="preview-scale" :style="{ transform: `scale(${scale})` }">
                  <ClientOnly>
                    <PosterCanvas
                      ref="poster"
                      :items="current.items"
                      :title="fields.title"
                      :subtitle="fields.subtitle"
                      :footer="fields.footer"
                      :credit="fields.credit"
                      :width="size.width"
                      :height="size.height"
                      :look="look"
                      :picture="backgroundUrl"
                      :elements="elements"
                      :picture-urls="pictureUrls"
                      @image-error="onImageError"
                      @measure="boxes = $event"
                    />
                  </ClientOnly>
                </div>
              </div>
              <PosterElementLayer
                v-model:selected="selected"
                :elements="elements"
                :boxes="boxes"
                :size="size"
                :scale="scale"
                @change="changeElement"
                @remove="removeElement"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="postcss">
/* Shared with the control components inside the builder. */
.builder .field {
  @apply mb-4 flex flex-col gap-1.5 last:mb-0;
}
.builder .field__label {
  @apply text-[14px] font-medium text-muted dark:text-night-muted;
}
.builder .field__input {
  @apply min-h-[44px] w-full rounded-xl border border-sky bg-field px-3 text-[16px] text-navy outline-none transition focus:border-royal focus:bg-white dark:border-midnight-line dark:bg-midnight dark:text-night-text dark:focus:border-periwinkle;
}
.builder .field__input--area {
  @apply resize-y py-2.5 leading-snug;
}
.builder .field__hint {
  @apply text-[13px] text-muted dark:text-night-muted;
}

.builder .text-btn {
  @apply min-h-[36px] rounded-full px-3 text-[14px] text-royal transition hover:bg-mist dark:text-night-price dark:hover:bg-midnight;
}

.builder .icon-btn {
  @apply flex h-9 w-9 items-center justify-center rounded-full text-navy transition hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent dark:text-night-text dark:hover:bg-midnight-surface;
}
.builder .icon-btn--remove {
  @apply text-muted hover:text-alizarin-crimson-700 dark:text-night-muted;
}

.builder .btn {
  @apply inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100;
}
.builder .btn--gold {
  @apply mt-1 bg-gold text-navy hover:bg-gold-light;
}
.builder .btn--line {
  @apply border border-gold-line text-navy hover:bg-mist dark:border-midnight-line dark:text-night-text dark:hover:bg-midnight;
}
.builder .btn--navy {
  @apply bg-navy text-gold-light hover:bg-royal dark:bg-gold dark:text-navy dark:hover:bg-gold-light;
}

.builder .preview-error {
  @apply rounded-xl bg-alizarin-crimson-50 px-3 py-2 text-[14px] text-alizarin-crimson-800 dark:bg-alizarin-crimson-950 dark:text-alizarin-crimson-200;
}
</style>

<style lang="postcss" scoped>
.builder {
  @apply mx-auto max-w-[1280px] overflow-x-clip px-4 pb-16 pt-6 lg:px-8 lg:pt-10;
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
  .builder__preview--compact .pager {
    @apply order-first col-span-2 mb-2;
  }
  .builder__preview--compact .preview-error {
    @apply order-3 col-span-2;
  }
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

.list {
  @apply relative flex max-h-[70vh] flex-col gap-2 overflow-y-auto pr-1 max-lg:max-h-[50vh];
}
.list__page {
  @apply sticky top-0 z-10 flex-none bg-white dark:bg-midnight-surface;
}
.list__page-btn {
  @apply flex min-h-[36px] w-full items-center gap-2 text-[13px] font-semibold text-muted after:h-px after:flex-1 after:bg-gold-line dark:text-night-muted dark:after:bg-midnight-line;
}
.list__page-btn[aria-current] {
  @apply text-royal dark:text-night-price;
}
.row {
  @apply flex flex-none items-start gap-3 rounded-2xl border border-transparent bg-field p-2.5 dark:bg-midnight;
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
.empty {
  @apply flex flex-col items-start gap-2 rounded-2xl bg-field p-4 dark:bg-midnight;
}
.empty__title {
  @apply text-[15px] font-semibold text-navy dark:text-night-text;
}
.empty__hint {
  @apply text-[14px] text-muted dark:text-night-muted;
}

.preview-bar {
  @apply flex flex-wrap items-center justify-between gap-3;
}
.preview-bar__meta {
  @apply text-[14px] tabular-nums text-muted dark:text-night-muted max-lg:w-full;
}
.preview-bar__downloads {
  @apply flex flex-wrap gap-2;
}
.builder__preview--compact .preview-bar__downloads {
  @apply max-lg:flex-col max-lg:items-stretch;
}
.is-locked {
  @apply opacity-60;
}
.preview-stage {
  @apply flex min-w-0 flex-col gap-2;
}
.pager {
  @apply flex items-center justify-center gap-1;
}
.pager__btn {
  @apply h-11 w-11 flex-none;
}
.pager__select {
  @apply min-h-[44px] min-w-0 rounded-full border border-sky bg-white px-3 text-center text-[16px] font-medium tabular-nums text-navy dark:border-midnight-line dark:bg-midnight-surface dark:text-night-text;
}
.preview-frame {
  @apply flex w-full justify-center;
}
/* The handle of an element at the edge reaches past the poster. */
.preview-box {
  @apply relative rounded-md shadow-[0_18px_50px_rgba(46,36,40,0.18)] ring-1 ring-gold-line dark:ring-midnight-line;
}
.preview-clip {
  @apply absolute inset-0 overflow-hidden rounded-md;
}
.preview-scale {
  @apply absolute left-0 top-0;
  transform-origin: top left;
}
</style>
