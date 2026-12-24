// Product grid of the poster: works out tile, slot, label and gap sizes so
// every row fits the free space. Pure JS with no Nuxt imports so node can
// test it. All lengths are pixels on the full-size poster.
export const LABEL_LINE_HEIGHT = 1.2;
const LABEL_MARGIN = 14;
// Padding of the price pill that overlaps the photo, in em.
export const PILL_PAD_Y = 0.2;
export const PILL_PAD_X = 0.6;

// More rows mean smaller tiles: shrink the price text and gaps with them.
const density = (rows) => {
  if (rows >= 5) return { label: 22, gap: 16 };
  if (rows === 4) return { label: 24, gap: 20 };
  if (rows === 3) return { label: 28, gap: 24 };
  return { label: 32, gap: 28 };
};

// Sizes that depend only on the choices, not on the measured labels. The
// labels are measured at this size and at most `slotMax` wide, so measuring
// them never feeds back into itself.
export const posterLabelBox = ({ width, count, columns, gapPct, pricePct }) => {
  const rows = Math.max(1, Math.ceil(count / columns));
  const base = density(rows);
  const gap = (base.gap * gapPct) / 100;
  return {
    rows,
    gap,
    // A fourth column makes tiles narrower, so the label shrinks with it.
    label: (base.label * Math.min(1, 3 / columns) * pricePct) / 100,
    slotMax: Math.max(0, (width - (columns - 1) * gap) / columns),
  };
};

// `labelWidth` is the widest measured label (pill padding included) and
// `labelLines` the most lines any label takes.
export const posterGrid = ({ height, columns, overlap, labelWidth, labelLines, ...box }) => {
  const { rows, gap, label, slotMax } = posterLabelBox({ columns, ...box });
  const text = label * LABEL_LINE_HEIGHT * Math.max(1, labelLines);
  const pad = 2 * PILL_PAD_Y * label;
  const caption = overlap ? text + pad : text;
  // A pill covers the photo by half a line, however many lines it has, so a
  // long label hides no more of the product than a short one.
  const margin = overlap ? -(label * LABEL_LINE_HEIGHT + pad) / 2 : LABEL_MARGIN;
  const below = caption + margin;

  // Photos keep at least half of the height. When captions and gaps want
  // more, `scale` shrinks both.
  const wanted = rows * below + (rows - 1) * gap;
  const scale = Math.min(1, (0.5 * height) / wanted);

  const tile = Math.max(0, Math.min(slotMax, (height - scale * wanted) / rows));
  // A label wider than a small tile gets a wider slot, not a second line.
  const labelSlot = scale * (labelWidth + label / 2);
  const slot = scale * labelWidth > tile ? Math.min(slotMax, labelSlot) : tile;
  const gridWidth = columns * slot + (columns - 1) * scale * gap;

  return {
    rows,
    scale,
    tile,
    slot,
    gap: scale * gap,
    captionHeight: scale * caption,
    captionMargin: scale * margin,
    gridWidth,
    // Diameter that just reaches past the grid on its longer side.
    circle: 1.06 * Math.max(gridWidth, rows * (tile + scale * (below + gap))),
  };
};

export const WATERMARK_LINE_HEIGHT = 2.4;
// Lines of repeated text, long enough to cover a square tile when tilted.
// Centred, every second line has one more copy, so the copies are staggered.
export const watermarkText = ({ text, size, tile }) => {
  const mark = text.trim();
  if (!mark || !(tile > 0)) return "";
  const gap = "\u00a0".repeat(5);
  const cover = Math.SQRT2 * tile;
  const lines = Math.ceil(cover / (size * WATERMARK_LINE_HEIGHT)) + 1;
  // 0.25em per character is less than any bundled font takes.
  const copies = Math.ceil(cover / (size * 0.25 * (mark.length + gap.length))) + 1;
  return Array.from({ length: lines }, (_, i) =>
    Array(copies + (i % 2)).fill(mark).join(gap),
  ).join("\n");
};
