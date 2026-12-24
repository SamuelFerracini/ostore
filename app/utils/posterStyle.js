// Poster builder settings: what can be chosen, the defaults, and how saved
// values are read back. Pure JS with no Nuxt imports so node can test it.
export const POSTER_FIELDS_KEY = "ostore_poster_fields";
export const POSTER_STYLE_KEY = "ostore_poster_style";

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

// The product photos carry this background themselves. Any other tile colour
// needs the see-through version of the photo.
export const PHOTO_TILE_COLOR = "#f7f7f7";

// Slider limits, shared by the controls and the check on saved values.
// Pixels on the full-size poster, except the ones marked %.
export const POSTER_RANGES = {
  title: { min: 40, max: 160 },
  subtitle: { min: 20, max: 80 },
  // % of the automatic size, which gets smaller as rows are added.
  price: { min: 60, max: 200, step: 5 },
  footer: { min: 24, max: 100 },
  credit: { min: 16, max: 48 },
  // % of the automatic gap.
  gap: { min: 0, max: 250, step: 10 },
  radius: { min: 0, max: 160, step: 4 },
  // % of the automatic circle.
  circleSize: { min: 40, max: 160, step: 5 },
  // %
  pictureOpacity: { min: 5, max: 100, step: 5 },
};

const choice = (value, options) => ({ value, ok: (v) => options.includes(v) });
const color = (value) => ({
  value,
  ok: (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v),
});
const flag = (value) => ({ value, ok: (v) => typeof v === "boolean" });
const range = (value, { min, max }) => ({
  value,
  ok: (v) => Number.isFinite(v) && v >= min && v <= max,
});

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
    columns: choice(3, POSTER_COLUMNS),
    gap: range(100, POSTER_RANGES.gap),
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
};

const parse = (json) => {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
};

// Both readers take the raw localStorage string (or null). A missing or
// invalid value falls back to its own default and leaves the others alone.
export const readPosterFields = (json) => {
  const saved = parse(json);
  const fields = { ...DEFAULT_POSTER_FIELDS };
  for (const key of Object.keys(fields)) {
    if (typeof saved?.[key] === "string") fields[key] = saved[key];
  }
  if (!Object.hasOwn(POSTER_SIZES, fields.size)) fields.size = DEFAULT_POSTER_FIELDS.size;
  return fields;
};

export const readPosterStyle = (json) => {
  const saved = parse(json);
  const style = {};
  for (const [group, rules] of Object.entries(STYLE_RULES)) {
    style[group] = {};
    for (const [key, { value, ok }] of Object.entries(rules)) {
      const v = saved?.[group]?.[key];
      style[group][key] = ok(v) ? v : value;
    }
  }
  return style;
};

export const defaultPosterStyle = () => readPosterStyle(null);
