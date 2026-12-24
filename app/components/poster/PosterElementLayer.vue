<script setup>
// Lies over the scaled preview: drag areas, outline and resize handle of the
// placed pictures and badges. It is not part of the exported node, so none of
// it can end up in the PNG. Everything here is in screen pixels.
const props = defineProps({
  elements: { type: Array, required: true },
  // { id: { width, height } } as PosterCanvas measured them.
  boxes: { type: Object, required: true },
  // Full poster size: { width, height }.
  size: { type: Object, required: true },
  scale: { type: Number, required: true },
});
const selected = defineModel("selected", { type: String, default: null });
const emit = defineEmits(["change", "remove"]);
const { t } = useLocale();

// Small elements still get an area that a finger can hit.
const MIN_HIT = 28;
// A tap that wobbles is not a drag.
const DRAG_START = 3;

const layer = ref(null);

const frames = computed(() =>
  props.elements
    .filter((el) => props.boxes[el.id]?.width)
    .map((el) => ({ el, frame: elementFrame(el, props.boxes[el.id], props.size) })),
);
const selectedFrame = computed(
  () => frames.value.find(({ el }) => el.id === selected.value)?.frame,
);

const px = (n) => `${n}px`;
const frameStyle = ({ left, top, width, height }) => ({
  left: px(left * props.scale),
  top: px(top * props.scale),
  width: px(width * props.scale),
  height: px(height * props.scale),
});
const hitStyle = (frame) => {
  const width = Math.max(MIN_HIT, frame.width * props.scale);
  const height = Math.max(MIN_HIT, frame.height * props.scale);
  return {
    left: px((frame.left + frame.width / 2) * props.scale - width / 2),
    top: px((frame.top + frame.height / 2) * props.scale - height / 2),
    width: px(width),
    height: px(height),
  };
};
const cornerStyle = ({ left, top, width, height }) => ({
  left: px((left + width) * props.scale),
  top: px((top + height) * props.scale),
});

// Pointer position on the full-size poster. Relative to the layer, so it stays
// right when the page scrolls or the preview is scaled.
const pointAt = (event) => {
  const box = layer.value.getBoundingClientRect();
  return { x: (event.clientX - box.left) / props.scale, y: (event.clientY - box.top) / props.scale };
};

// The running drag. Every step starts from the first position, so rounding
// does not add up.
let drag = null;
const start = (event, id, action) => {
  if (event.button !== 0 || drag) return;
  const item = frames.value.find(({ el }) => el.id === id);
  if (!item) return;
  selected.value = id;
  // Safari does not focus a button on click; the arrow keys need it.
  if (action === moveElement) event.currentTarget.focus({ preventScroll: true });
  event.currentTarget.setPointerCapture(event.pointerId);
  drag = {
    pointer: event.pointerId,
    action,
    el: { ...item.el },
    frame: item.frame,
    from: pointAt(event),
    moving: false,
  };
};
const onMove = (event) => {
  if (event.pointerId !== drag?.pointer) return;
  const to = pointAt(event);
  const dx = to.x - drag.from.x;
  const dy = to.y - drag.from.y;
  if (!drag.moving && Math.hypot(dx, dy) * props.scale < DRAG_START) return;
  drag.moving = true;
  emit("change", drag.el.id, drag.action(drag.el, drag.frame, dx, dy, props.size));
};
const stop = (event) => {
  if (event.pointerId === drag?.pointer) drag = null;
};

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const onKey = (event, { el, frame }) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const arrow = ARROWS[event.key];
  if (arrow) {
    const [dx, dy] = arrow.map((n) => n * (event.shiftKey ? 20 : 2));
    emit("change", el.id, moveElement(el, frame, dx, dy, props.size));
  } else if (event.key === "Delete" || event.key === "Backspace") {
    // Holding the key must not delete the next element too.
    if (event.repeat) return;
    emit("remove", el.id);
    layer.value.focus({ preventScroll: true });
  } else if (event.key === "Escape") {
    selected.value = null;
  } else return;
  event.preventDefault();
};

const label = (el) =>
  t("poster.elementAria", {
    name: el.type === "badge" ? el.text.trim() : el.name || t("poster.placedPicture"),
  });
</script>

<template>
  <div ref="layer" class="layer" tabindex="-1" role="group" :aria-label="t('poster.elements')">
    <button
      v-for="item in frames"
      :key="item.el.id"
      type="button"
      class="layer__hit"
      :style="hitStyle(item.frame)"
      :aria-label="label(item.el)"
      :aria-pressed="item.el.id === selected"
      data-element
      @focus="selected = item.el.id"
      @pointerdown="start($event, item.el.id, moveElement)"
      @pointermove="onMove"
      @pointerup="stop"
      @pointercancel="stop"
      @lostpointercapture="stop"
      @keydown="onKey($event, item)"
      @contextmenu.prevent
    />
    <template v-if="selectedFrame">
      <span class="layer__outline" :style="frameStyle(selectedFrame)" aria-hidden="true" />
      <!-- The size slider does the same for the keyboard. -->
      <span
        class="layer__handle"
        :style="cornerStyle(selectedFrame)"
        aria-hidden="true"
        data-element
        @pointerdown="start($event, selected, resizeElement)"
        @pointermove="onMove"
        @pointerup="stop"
        @pointercancel="stop"
        @lostpointercapture="stop"
        @contextmenu.prevent
      />
    </template>
  </div>
</template>

<style lang="postcss" scoped>
/* Only the elements take the pointer: touching the rest scrolls the page. */
.layer {
  @apply pointer-events-none absolute inset-0 outline-none;
}
.layer__hit,
.layer__handle {
  @apply pointer-events-auto absolute select-none;
  touch-action: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
.layer__hit {
  @apply cursor-move rounded-sm;
}
/* Two colours, so it shows on any poster. */
.layer__outline {
  @apply absolute rounded-sm outline outline-2 outline-royal ring-4 ring-white/80;
}
.layer__handle {
  /* Mostly outside the element, to leave a small one free for dragging. */
  @apply -ml-2.5 -mt-2.5 h-9 w-9 cursor-nwse-resize;
}
.layer__handle::before {
  content: "";
  @apply absolute left-0.5 top-0.5 h-4 w-4 rounded-full border-2 border-white bg-royal shadow-[0_1px_4px_rgba(46,36,40,0.45)];
}
</style>
