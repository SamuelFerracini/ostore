<script setup>
// The poster itself, rendered at full export size (e.g. 1080×1350).
// The builder scales it down for preview and exports this node as PNG.
// Fonts: the weights each font in POSTER_FONTS uses.
import "@fontsource/kanit/400.css";
import "@fontsource/kanit/600.css";
import "@fontsource/kanit/800.css";
import "@fontsource/mitr/400.css";
import "@fontsource/mitr/600.css";
import "@fontsource/mitr/700.css";
import "@fontsource/sarabun/400.css";
import "@fontsource/sarabun/600.css";
import "@fontsource/sarabun/800.css";
import "@fontsource/ibm-plex-sans-thai/400.css";
import "@fontsource/ibm-plex-sans-thai/600.css";
import "@fontsource/ibm-plex-sans-thai/700.css";
import "@fontsource/noto-serif-thai/400.css";
import "@fontsource/noto-serif-thai/600.css";
import "@fontsource/noto-serif-thai/800.css";
import "@fontsource/mali/400.css";
import "@fontsource/mali/600.css";
import "@fontsource/mali/700.css";

const props = defineProps({
  items: { type: Array, default: () => [] },
  title: { type: String, default: "" },
  subtitle: { type: String, default: "" },
  footer: { type: String, default: "" },
  credit: { type: String, default: "" },
  width: { type: Number, default: 1080 },
  height: { type: Number, default: 1350 },
  // Fonts, colours, layout and background, as in defaultPosterStyle().
  look: { type: Object, required: true },
  // URL of the uploaded background picture.
  picture: { type: String, default: "" },
  // Placed pictures and badges, bottom layer first.
  elements: { type: Array, default: () => [] },
  // Picture id: URL.
  pictureUrls: { type: Object, default: () => ({}) },
});

// measure: { element id: { width, height } }, before any shrinking to fit.
const emit = defineEmits(["image-error", "measure"]);

const isStory = computed(() => props.height / props.width > 1.5);
const labels = computed(() => props.items.map((item) => posterLabel(item)));
const footerText = computed(() => props.footer.trim());
const overlap = computed(() => props.look.layout.pricePosition === "overlap");

// Free space for the grid. Layout sizes, so the preview scale does not count.
const stage = ref(null);
const { width: stageWidth, height: stageHeight } = useElementSize(stage);

const gridChoices = computed(() => ({
  width: stageWidth.value,
  count: props.items.length,
  columns: props.look.layout.columns,
  gapPct: props.look.layout.gap,
  pricePct: props.look.price.size,
}));
const labelBox = computed(() => posterLabelBox(gridChoices.value));

// Real size of the price labels, measured again when a font loads or a text,
// size or font changes.
const labelEls = ref([]);
const labelWidth = ref(0);
const labelLines = ref(1);
const measureLabels = () => {
  const line = labelBox.value.label * LABEL_LINE_HEIGHT;
  const pad = overlap.value ? 2 * PILL_PAD_Y * labelBox.value.label : 0;
  labelWidth.value = Math.max(0, ...labelEls.value.map((el) => el.offsetWidth));
  labelLines.value = Math.max(
    1,
    ...labelEls.value.map((el) => Math.round((el.offsetHeight - pad) / line)),
  );
};
let labelObserver;
onMounted(() => {
  labelObserver = new ResizeObserver(measureLabels);
  watch(
    () => [...labelEls.value],
    (els) => {
      labelObserver.disconnect();
      els.forEach((el) => labelObserver.observe(el));
    },
    { immediate: true, flush: "post" },
  );
});
onBeforeUnmount(() => labelObserver?.disconnect());
// For the export: the observer reports late, and not at all in a hidden tab.
defineExpose({ measureLabels });

const grid = computed(() =>
  posterGrid({
    ...gridChoices.value,
    height: stageHeight.value,
    overlap: overlap.value,
    labelWidth: labelWidth.value,
    labelLines: labelLines.value,
  }),
);

const watermark = computed(() => {
  const { on, text, color, opacity, size } = props.look.watermark;
  const lines = on ? watermarkText({ text, size, tile: grid.value.tile }) : "";
  return {
    lines,
    style: {
      color,
      opacity: opacity / 100,
      fontFamily: posterFontFamily(WATERMARK_FONT.font),
      fontWeight: posterFontWeight(WATERMARK_FONT.font, WATERMARK_FONT.weight),
      fontSize: `${size}px`,
      lineHeight: WATERMARK_LINE_HEIGHT,
    },
  };
});

// Pictures and badges. The real size of a badge depends on its font and text,
// so measure what is drawn.
const posterSize = computed(() => ({ width: props.width, height: props.height }));
const shownElements = computed(() =>
  props.elements.filter((el) => (el.type === "badge" ? el.text.trim() : props.pictureUrls[el.picture])),
);
const elementEls = ref([]);
const boxes = shallowRef({});
const measureElements = () => {
  boxes.value = Object.fromEntries(
    elementEls.value.map((el) => [
      el.dataset.id,
      { width: el.offsetWidth, height: el.offsetHeight },
    ]),
  );
  emit("measure", boxes.value);
};
let elementObserver;
onMounted(() => {
  elementObserver = new ResizeObserver(measureElements);
  watch(
    () => [...elementEls.value],
    (els) => {
      elementObserver.disconnect();
      els.forEach((el) => elementObserver.observe(el, { box: "border-box" }));
      measureElements();
    },
    { immediate: true, flush: "post" },
  );
});
onBeforeUnmount(() => elementObserver?.disconnect());

// The same place as elementFrame(), but right before the size is measured too.
const elementStyle = (el) => {
  const [x, y] = [el.x * 100, el.y * 100];
  const placed = {
    left: `${x}%`,
    top: `${y}%`,
    transform: `scale(${elementFit(boxes.value[el.id], posterSize.value)}) translate(${-x}%, ${-y}%)`,
  };
  if (el.type === "picture") {
    const { width, height } = pictureBox(el, posterSize.value);
    return { ...placed, width: `${width}px`, height: `${height}px` };
  }
  return {
    ...placed,
    fontFamily: posterFontFamily(el.font),
    fontWeight: posterFontWeight(el.font, el.weight),
    fontSize: `${el.size}px`,
    color: el.color,
    ...(el.filled && {
      padding: "0.32em 0.7em",
      background: el.background,
      borderRadius: `${el.radius / 100}em`,
    }),
  };
};

const rootStyle = computed(() => {
  const { layout, background, footer } = props.look;
  const px = (n) => `${n}px`;
  return {
    width: px(props.width),
    height: px(props.height),
    "--page-pad": layout.pagePadding / 100,
    "--grid-pad": layout.gridPadding / 100,
    "--bg": background.color,
    "--circle-color": background.circleColor,
    "--circle": px((grid.value.circle * background.circleSize) / 100),
    "--tile-bg": layout.tileColor,
    "--radius": px(layout.radius),
    "--outline": footer.outlineColor,
    "--tile": px(grid.value.tile),
    "--slot": px(grid.value.slot),
    "--slot-max": px(labelBox.value.slotMax),
    "--gap": px(grid.value.gap),
    "--grid-width": px(grid.value.gridWidth),
    "--caption-height": px(grid.value.captionHeight),
    "--caption-margin": px(grid.value.captionMargin),
    "--caption-scale": grid.value.scale,
    "--label-lh": LABEL_LINE_HEIGHT,
    "--pill-pad": `${PILL_PAD_Y}em ${PILL_PAD_X}em`,
  };
});

const textStyle = (name) => {
  const { font, weight, size, color, align } = props.look[name];
  return {
    fontFamily: posterFontFamily(font),
    fontWeight: posterFontWeight(font, weight),
    fontSize: `${name === "price" ? labelBox.value.label : size}px`,
    color,
    textAlign: align,
  };
};

// The usual photos have their own light background. Another tile colour needs
// the see-through photo; when that one does not load, show the usual photo.
const noCutout = ref(new Set());
const usesCutout = (item) =>
  props.look.layout.tileColor.toLowerCase() !== PHOTO_TILE_COLOR &&
  !noCutout.value.has(item.id) &&
  cutoutImage(item.primaryImage) !== item.primaryImage;
const photoSrc = (item) =>
  posterImageSrc(usesCutout(item) ? cutoutImage(item.primaryImage) : item.primaryImage);
const onPhotoError = (item) => {
  if (usesCutout(item)) noCutout.value = new Set(noCutout.value).add(item.id);
  else emit("image-error", item.id);
};
</script>

<template>
  <div class="poster" :class="{ 'poster--story': isStory }" :style="rootStyle">
    <img
      v-if="picture"
      :src="picture"
      alt=""
      class="poster__picture"
      :style="{ opacity: look.background.pictureOpacity / 100 }"
    />

    <p v-if="credit.trim()" class="poster__credit" :style="textStyle('credit')">{{ credit }}</p>

    <header class="poster__head">
      <h1 v-if="title.trim()" class="poster__title" :style="textStyle('title')">{{ title }}</h1>
      <p v-if="subtitle.trim()" class="poster__subtitle" :style="textStyle('subtitle')">
        {{ subtitle }}
      </p>
    </header>

    <div ref="stage" class="poster__stage">
      <div class="poster__grid">
        <span v-if="look.background.circle" class="poster__blob" aria-hidden="true" />
        <figure
          v-for="(item, i) in items"
          :key="item.id"
          class="poster__item"
          :class="`poster__item--${look.price.align}`"
        >
          <div class="poster__tile" :class="{ 'poster__tile--overlap': overlap }">
            <img
              :src="photoSrc(item)"
              :alt="item.name"
              crossorigin="anonymous"
              decoding="async"
              @error="onPhotoError(item)"
            />
            <span
              v-if="watermark.lines"
              class="poster__watermark"
              :style="watermark.style"
              aria-hidden="true"
            >{{ watermark.lines }}</span>
          </div>
          <figcaption class="poster__price" :style="textStyle('price')">
            <span
              ref="labelEls"
              class="poster__label"
              :class="{ 'poster__label--pill': overlap }"
            >{{ labels[i] }}</span>
          </figcaption>
        </figure>
      </div>
    </div>

    <footer v-if="footerText" class="poster__footer" :style="textStyle('footer')">
      <span v-if="look.footer.outline" class="poster__footer-stroke" aria-hidden="true">{{
        footerText
      }}</span>
      <span :class="{ 'poster__footer-fill': look.footer.outline }">{{ footerText }}</span>
    </footer>

    <template v-for="el in shownElements" :key="el.id">
      <img
        v-if="el.type === 'picture'"
        ref="elementEls"
        :data-id="el.id"
        :src="pictureUrls[el.picture]"
        :alt="el.name"
        class="poster__element"
        :style="elementStyle(el)"
      />
      <span
        v-else
        ref="elementEls"
        :data-id="el.id"
        class="poster__element poster__badge"
        :style="elementStyle(el)"
      >{{ el.text.trim() }}</span>
    </template>
  </div>
</template>

<style scoped>
.poster {
  --pad-x: calc(64px * var(--page-pad));

  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: calc(72px * var(--page-pad)) var(--pad-x) calc(60px * var(--page-pad));
  background: var(--bg);
}
.poster--story {
  /* Keep text clear of Instagram's story chrome at the top and bottom. */
  padding-top: 170px;
  padding-bottom: 190px;
}

.poster__picture {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
}

/* Sits in the top padding. At 100% page padding and above, the margins and one
   line of 24px text add up to zero or more, so the title does not move up into
   it. Below that the bottom margin stops at 0 and the credit takes its own room. */
.poster__credit {
  position: relative;
  z-index: 2;
  flex: none;
  margin: calc(-44px * var(--page-pad)) calc(-28px * var(--page-pad))
    max(0px, calc(44px * var(--page-pad) - 28.8px));
  line-height: 1.2;
  overflow-wrap: break-word;
}
.poster--story .poster__credit {
  margin-top: -50px;
  margin-bottom: 21.2px;
}

/* With little page padding, Thai marks above and below a line (and the footer
   outline) reach past the poster and get cut off. These keep room for them and
   add nothing at 100%. Story keeps its own top and bottom space. */
.poster:not(.poster--story) .poster__credit {
  padding-top: max(0px, calc(0.3em - 28px * var(--page-pad)));
}
.poster:not(.poster--story) .poster__head:not(.poster__credit + .poster__head) > :first-child {
  padding-top: max(0px, calc(0.45em - 72px * var(--page-pad)));
}
.poster__footer {
  margin-inline: max(0px, calc(0.12em - var(--pad-x)));
}
.poster:not(.poster--story) .poster__footer {
  margin-bottom: max(0px, calc(0.58em - 60px * var(--page-pad)));
}

/* Text sits above the circle when the circle reaches past the grid. */
.poster__head {
  position: relative;
  z-index: 2;
  flex: none;
}
.poster__title {
  margin: 0;
  line-height: 1.08;
  letter-spacing: -0.01em;
  white-space: pre-line;
  overflow-wrap: break-word;
  text-wrap: balance;
}
.poster__subtitle {
  margin: 14px 0 0;
  line-height: 1.2;
  overflow-wrap: break-word;
  text-wrap: balance;
}

.poster__stage {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
  margin: calc(36px * var(--grid-pad)) 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Wrapping flex row, one poster row wide, so a short last row stays centred.
   The extra tenth of a pixel keeps rounding from pushing a tile to the next row. */
.poster__grid {
  position: relative;
  flex: none;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--gap);
  width: calc(var(--grid-width) + 0.1px);
}

/* The soft circle sits behind the grid and grows with it. */
.poster__blob {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 0;
  width: var(--circle);
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--circle-color);
  transform: translate(-50%, -50%);
}

.poster__item {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: var(--slot);
  margin: 0;
}
.poster__tile {
  position: relative;
  flex: none;
  width: var(--tile);
  height: var(--tile);
  overflow: hidden;
  border-radius: var(--radius);
  background: var(--tile-bg);
}
.poster__tile img {
  display: block;
  width: 100%;
  height: 100%;
  /* Product shots are 3:4 with empty margin top and bottom: crop that. */
  object-fit: cover;
}

/* Crop more from the top, so the price covers less of the product. */
.poster__tile--overlap img {
  object-position: 50% 72%;
}

/* Above the photo, below the price, cut off at the tile's edge. */
.poster__watermark {
  position: absolute;
  top: 50%;
  left: 50%;
  width: max-content;
  text-align: center;
  white-space: pre;
  transform: translate(-50%, -50%) rotate(-28deg);
}

/* Every caption gets the same height, so rows stay aligned. */
.poster__price {
  position: relative;
  display: flex;
  height: var(--caption-height);
  margin-top: var(--caption-margin);
  line-height: var(--label-lh);
  font-variant-numeric: tabular-nums;
}
/* Laid out at full size and shrunk with a transform, so its measured size
   does not depend on how far the grid had to shrink it. */
.poster__label {
  flex: none;
  align-self: flex-start;
  width: max-content;
  max-width: var(--slot-max);
  white-space: pre-line;
  overflow-wrap: break-word;
  transform: scale(var(--caption-scale));
  transform-origin: top;
}
/* Partly on the photo, partly on the background: a pill keeps it readable. */
.poster__label--pill {
  padding: var(--pill-pad);
  border-radius: 0.8em;
  background: var(--bg);
  box-shadow: 0 2px 10px rgba(46, 36, 40, 0.16);
}
.poster__item--left {
  align-items: flex-start;
}
.poster__item--left .poster__label {
  transform-origin: top left;
}
.poster__item--center {
  align-items: center;
}
.poster__item--right {
  align-items: flex-end;
}
.poster__item--right .poster__label {
  transform-origin: top right;
}

/* Outlined footer: a thick stroked copy under a plain fill copy, so the
   outline sits outside the letters. */
.poster__footer {
  position: relative;
  z-index: 2;
  flex: none;
  line-height: 1.22;
  white-space: pre-line;
  overflow-wrap: break-word;
}
.poster__footer-stroke {
  display: block;
  color: var(--outline);
  -webkit-text-stroke: 0.24em var(--outline);
}
.poster__footer-fill {
  position: absolute;
  inset: 0;
}

/* Placed pictures and badges, above everything else. */
.poster__element {
  position: absolute;
  z-index: 3;
  max-width: none;
  transform-origin: 0 0;
}
.poster__badge {
  width: max-content;
  max-width: 100%;
  line-height: 1.3;
  text-align: center;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
