import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_POSTER_FIELDS,
  POSTER_FONTS,
  defaultPosterStyle,
  posterFontWeight,
  readPosterFields,
  readPosterStyle,
} from "../app/utils/posterStyle.js";

test("nothing saved, broken JSON or a wrong shape: all defaults", () => {
  for (const json of [null, "", "{oops", "null", "7", '"text"', "[]", '{"title":null}']) {
    assert.deepEqual(readPosterFields(json), DEFAULT_POSTER_FIELDS);
    assert.deepEqual(readPosterStyle(json), defaultPosterStyle());
  }
});

test("texts and size saved before the style controls are kept", () => {
  const old = { title: "Sale", subtitle: "", footer: "a\nb", credit: "me", size: "story" };
  assert.deepEqual(readPosterFields(JSON.stringify(old)), old);
});

test("fields fall back one at a time", () => {
  const saved = JSON.stringify({ title: 5, subtitle: "Mine", size: "toString", extra: "x" });
  assert.deepEqual(readPosterFields(saved), { ...DEFAULT_POSTER_FIELDS, subtitle: "Mine" });
});

test("a full saved style is read back unchanged", () => {
  const style = defaultPosterStyle();
  Object.assign(style.title, { font: "mali", weight: "regular", size: 60, color: "#00FF00", align: "left" });
  Object.assign(style.footer, { outline: false, outlineColor: "#123456" });
  Object.assign(style.layout, { columns: 4, gap: 0, radius: 0, tileColor: "#abcdef", pricePosition: "overlap" });
  Object.assign(style.background, { color: "#000000", circle: false, picture: "id-1", pictureOpacity: 40 });
  assert.deepEqual(readPosterStyle(JSON.stringify(style)), style);
});

test("each invalid style value falls back alone", () => {
  const saved = {
    title: { font: "comic", weight: "heavy", size: 9999, color: "red", align: "left" },
    price: { size: "100" },
    footer: { outline: "no" },
    layout: { columns: 7, gap: -1, radius: null, pricePosition: "overlap" },
    background: { circle: 0, circleSize: 50, picture: 12 },
  };
  const want = defaultPosterStyle();
  want.title.align = "left";
  want.layout.pricePosition = "overlap";
  want.background.circleSize = 50;
  assert.deepEqual(readPosterStyle(JSON.stringify(saved)), want);
});

test("each call returns its own defaults", () => {
  defaultPosterStyle().title.size = 1;
  assert.equal(defaultPosterStyle().title.size, 92);
});

test("bold is 800 for Kanit and the heaviest bundled weight elsewhere", () => {
  assert.equal(posterFontWeight("kanit", "bold"), 800);
  assert.equal(posterFontWeight("mitr", "bold"), 700);
  for (const font of Object.keys(POSTER_FONTS)) {
    assert.equal(posterFontWeight(font, "regular"), 400);
    assert.equal(posterFontWeight(font, "semibold"), 600);
  }
});

test("page and grid padding default to 100, also in looks saved without them", () => {
  const { pagePadding, gridPadding } = defaultPosterStyle().layout;
  assert.deepEqual([pagePadding, gridPadding], [100, 100]);
  const old = readPosterStyle('{"layout":{"columns":4,"gap":50}}').layout;
  assert.deepEqual([old.columns, old.gap, old.pagePadding, old.gridPadding], [4, 50, 100, 100]);
});

test("page and grid padding keep 0 to 150 and drop anything else", () => {
  const read = (value) => {
    const saved = { layout: { pagePadding: value, gridPadding: value } };
    const { pagePadding, gridPadding } = readPosterStyle(JSON.stringify(saved)).layout;
    return [pagePadding, gridPadding];
  };
  for (const value of [0, 150]) assert.deepEqual(read(value), [value, value]);
  for (const value of [-5, 155, "50", null]) assert.deepEqual(read(value), [100, 100]);
});

test("products per page is 12 by default, also in looks saved without it", () => {
  assert.equal(defaultPosterStyle().layout.perPage, 12);
  assert.equal(readPosterStyle('{"layout":{"columns":4}}').layout.perPage, 12);
});

test("products per page keeps whole numbers from 1 to 24 only", () => {
  const read = (perPage) => readPosterStyle(JSON.stringify({ layout: { perPage } })).layout.perPage;
  for (const value of [1, 7, 24]) assert.equal(read(value), value);
  for (const value of [0, 25, -1, 2.5, "8", null]) assert.equal(read(value), 12);
});
