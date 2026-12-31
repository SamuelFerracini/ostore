// Poster builder settings: what can be chosen, the defaults, and how saved
// values are read back. Pure JS with no Nuxt imports so node can test it.
export const POSTER_FIELDS_KEY = "ostore_poster_fields";
export const POSTER_STYLE_KEY = "ostore_poster_style";
export const POSTER_ELEMENTS_KEY = "ostore_poster_elements";

export const POSTER_SIZES = {
  feed: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
};

export const DEFAULT_POSTER_FIELDS = {
  title: "Pandora พรีออเดอร์",
  subtitle: "ของแท้จากออสเตรเลีย ราคารวมกล่องและถุงแล้ว",
  footer: "สนใจทักแชทเพจได้เลย",
  credit: "ดูเพิ่มเติมที่ FB: Nonlapan Saisuwan",
  size: "feed",
};

// `bold` is the heaviest weight that suits each font. PosterCanvas.vue imports
// the matching @fontsource files: keep the two lists in step.
export const POSTER_FONTS = {
  kanit: { name: "Kanit", bold: 800 },
  mitr: { name: "Mitr", bold: 700 },
  sarabun: { name: "Sarabun", bold: 800 },
  plex: { name: "IBM Plex Sans Thai", bold: 700 },
  noto: { name: "Noto Serif Thai", bold: 800 },
  mali: { name: "Mali", bold: 700 },
};
export const POSTER_WEIGHTS = ["regular", "semibold", "bold"];
export const POSTER_ALIGNS = ["left", "center", "right"];
export const POSTER_COLUMNS = [2, 3, 4];
export const POSTER_PRICE_POSITIONS = ["under", "overlap"];

export const posterFontWeight = (font, weight) =>
  ({ regular: 400, semibold: 600, bold: POSTER_FONTS[font].bold })[weight];

export const posterFontFamily = (font) =>
  `"${POSTER_FONTS[font].name}", "IBM Plex Sans Thai", sans-serif`;

export const WATERMARK_FONT = { font: "kanit", weight: "semibold" };

// The product photos carry this background themselves. Any other tile colour
// needs the see-through version of the photo.
export const PHOTO_TILE_COLOR = "#f7f7f7";

// Slider limits, shared by the controls and the check on saved values.
// Pixels on the full-size poster, except the ones marked %.
export const POSTER_RANGES = {
  // Products on one page.
  perPage: { min: 1, max: 24 },
  title: { min: 40, max: 160 },
  subtitle: { min: 20, max: 80 },
  // % of the automatic size, which gets smaller as rows are added.
  price: { min: 60, max: 200, step: 5 },
  footer: { min: 24, max: 100 },
  credit: { min: 16, max: 48 },
  // % of the automatic gap.
  gap: { min: 0, max: 250, step: 10 },
  // % of the usual space at the poster's edges, and above and below the grid.
  pagePadding: { min: 0, max: 150, step: 5 },
  gridPadding: { min: 0, max: 150, step: 5 },
  radius: { min: 0, max: 160, step: 4 },
  // % of the automatic circle.
  circleSize: { min: 40, max: 160, step: 5 },
  // %
  pictureOpacity: { min: 5, max: 100, step: 5 },
  watermark: { min: 10, max: 60 },
  watermarkOpacity: { min: 5, max: 100, step: 5 },
  badge: { min: 16, max: 240 },
  // % of the most rounded shape.
  badgeRadius: { min: 0, max: 100, step: 5 },
  // Width of a placed picture, % of the poster width.
  picture: { min: 3, max: 100, step: 0.5 },
};

export const newPosterId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const choice = (value, options) => ({ value, ok: (v) => options.includes(v) });
const color = (value) => ({
  value,
  ok: (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v),
});
const text = (value) => ({ value, ok: (v) => typeof v === "string" });
const flag = (value) => ({ value, ok: (v) => typeof v === "boolean" });
const range = (value, { min, max }) => ({
  value,
  ok: (v) => Number.isFinite(v) && v >= min && v <= max,
});

const wholeRange = (value, limits) => {
  const { ok } = range(value, limits);
  return { value, ok: (v) => Number.isInteger(v) && ok(v) };
};

const textRules = (name, size, weight, textColor, align) => ({
  font: choice("kanit", Object.keys(POSTER_FONTS)),
  weight: choice(weight, POSTER_WEIGHTS),
  size: range(size, POSTER_RANGES[name]),
  color: color(textColor),
  align: choice(align, POSTER_ALIGNS),
});

const STYLE_RULES = {
  title: textRules("title", 92, "bold", "#2e2428", "center"),
  subtitle: textRules("subtitle", 40, "semibold", "#b5546e", "center"),
  price: textRules("price", 100, "semibold", "#2e2428", "center"),
  footer: {
    ...textRules("footer", 50, "bold", "#ffffff", "center"),
    outline: flag(true),
    outlineColor: color("#b5546e"),
  },
  credit: textRules("credit", 24, "regular", "#7a6a70", "right"),
  layout: {
    perPage: wholeRange(12, POSTER_RANGES.perPage),
    columns: choice(3, POSTER_COLUMNS),
    gap: range(100, POSTER_RANGES.gap),
    pagePadding: range(100, POSTER_RANGES.pagePadding),
    gridPadding: range(100, POSTER_RANGES.gridPadding),
    radius: range(24, POSTER_RANGES.radius),
    tileColor: color(PHOTO_TILE_COLOR),
    pricePosition: choice("under", POSTER_PRICE_POSITIONS),
  },
  background: {
    color: color("#ffffff"),
    circle: flag(true),
    circleColor: color("#fbe8ec"),
    circleSize: range(100, POSTER_RANGES.circleSize),
    // Id of the uploaded picture in usePosterPictures, or null.
    picture: { value: null, ok: (v) => typeof v === "string" && v !== "" },
    pictureOpacity: range(100, POSTER_RANGES.pictureOpacity),
  },
  // Repeated over the product photos.
  watermark: {
    on: flag(false),
    text: text("FB: Nonlapan Saisuwan"),
    color: color("#ffffff"),
    opacity: range(50, POSTER_RANGES.watermarkOpacity),
    size: range(22, POSTER_RANGES.watermark),
  },
};

// Pictures and badges placed freely on the poster. x and y say how much of the
// free space is left of and above the element: 0 touches the left or top edge,
// 0.5 is centred, 1 touches the right or bottom edge. That keeps an element
// inside the poster in every size.
const PLACE_RULES = { x: range(0.5, { min: 0, max: 1 }), y: range(0.5, { min: 0, max: 1 }) };
const ELEMENT_RULES = {
  picture: {
    // Id of the file in usePosterPictures.
    picture: text(""),
    name: text(""),
    // Width divided by height.
    ratio: { value: 1, ok: (v) => Number.isFinite(v) && v > 0 },
    size: range(25, POSTER_RANGES.picture),
    ...PLACE_RULES,
  },
  badge: {
    text: text("โปรโมชั่นพิเศษ"),
    font: choice("kanit", Object.keys(POSTER_FONTS)),
    weight: choice("bold", POSTER_WEIGHTS),
    size: range(44, POSTER_RANGES.badge),
    color: color("#2e2428"),
    // Without a fill it is plain free text.
    filled: flag(true),
    background: color("#ffd83d"),
    radius: range(60, POSTER_RANGES.badgeRadius),
    ...PLACE_RULES,
  },
};

const parse = (json) => {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
};

// Every value that is missing or invalid gets its own default.
const check = (rules, saved) =>
  Object.fromEntries(
    Object.entries(rules).map(([key, { value, ok }]) => [key, ok(saved?.[key]) ? saved[key] : value]),
  );

// The check functions take parsed values and always return new plain objects.
export const checkPosterFields = (saved) => {
  const fields = { ...DEFAULT_POSTER_FIELDS };
  for (const key of Object.keys(fields)) {
    if (typeof saved?.[key] === "string") fields[key] = saved[key];
  }
  if (!Object.hasOwn(POSTER_SIZES, fields.size)) fields.size = DEFAULT_POSTER_FIELDS.size;
  return fields;
};

export const checkPosterStyle = (saved) =>
  Object.fromEntries(
    Object.entries(STYLE_RULES).map(([group, rules]) => [group, check(rules, saved?.[group])]),
  );

export const newPosterElement = (type, values) => ({
  id: newPosterId(),
  type,
  ...check(ELEMENT_RULES[type], values),
});

// Bottom layer first. Entries that cannot be shown at all are left out.
export const checkPosterElements = (saved) => {
  const seen = new Set();
  return (Array.isArray(saved) ? saved : [])
    .filter(
      (el) =>
        el &&
        typeof el.id === "string" &&
        !seen.has(el.id) &&
        Object.hasOwn(ELEMENT_RULES, el.type) &&
        (el.type !== "picture" || (typeof el.picture === "string" && el.picture !== "")) &&
        seen.add(el.id),
    )
    .map((el) => ({ id: el.id, type: el.type, ...check(ELEMENT_RULES[el.type], el) }));
};

// The readers take the raw localStorage string (or null). A missing or invalid
// value falls back to its own default and leaves the others alone.
export const readPosterFields = (json) => checkPosterFields(parse(json));
export const readPosterStyle = (json) => checkPosterStyle(parse(json));
export const readPosterElements = (json) => checkPosterElements(parse(json));

export const defaultPosterStyle = () => checkPosterStyle(null);
