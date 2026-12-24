import test from "node:test";
import assert from "node:assert/strict";
import {
  checkPosterWork,
  picturesIn,
  unusedPictures,
} from "../app/utils/posterSaved.js";
import {
  defaultPosterStyle,
  newPosterElement,
  readPosterElements,
  readPosterStyle,
} from "../app/utils/posterStyle.js";

const work = ({ title, background = null, pictures = [] } = {}) => {
  const w = checkPosterWork({ fields: { title }, look: { background: { picture: background } } });
  w.elements = pictures.map((picture) => newPosterElement("picture", { picture }));
  return w;
};

test("a look saved before the watermark still loads", () => {
  const { watermark, ...old } = defaultPosterStyle();
  old.title.size = 60;
  assert.deepEqual(readPosterStyle(JSON.stringify(old)), { ...old, watermark });
  assert.equal(watermark.on, false);
  assert.equal(watermark.text, "FB: Nonlapan Saisuwan");
});

test("pictures and badges are read back unchanged", () => {
  const list = [
    newPosterElement("picture", { picture: "p1", name: "logo", ratio: 2.5, size: 12.5, x: 0, y: 1 }),
    newPosterElement("badge", { text: "×", filled: false, size: 80 }),
  ];
  assert.deepEqual(readPosterElements(JSON.stringify(list)), list);
});

test("unusable elements are left out, bad values fall back alone", () => {
  assert.deepEqual(readPosterElements(null), []);
  assert.deepEqual(readPosterElements('{"a":1}'), []);
  const saved = [
    null,
    { id: "a", type: "video" },
    { id: "b", type: "picture" }, // no file
    { id: "c", type: "badge", text: "Sale", size: 9999, x: 2, y: 0.1 },
    { id: "c", type: "badge", text: "same id" },
  ];
  const [badge, ...rest] = readPosterElements(JSON.stringify(saved));
  assert.equal(rest.length, 0);
  assert.deepEqual(badge, { ...newPosterElement("badge", { text: "Sale", y: 0.1 }), id: "c" });
});

test("a picture is unused only when no poster and no style has it", () => {
  const current = work({ background: "bg", pictures: ["logo", "logo", "photo"] });
  assert.deepEqual(picturesIn(current), ["bg", "logo", "photo"]);

  const a = work({ background: "bg", pictures: ["old"] });
  const b = work({ pictures: ["bg"] });
  // Background removed from the poster while a style has it, as either kind.
  assert.deepEqual(unusedPictures(["bg"], [work(), a]), []);
  assert.deepEqual(unusedPictures(["bg"], [work(), b]), []);
  assert.deepEqual(unusedPictures(["bg"], [work()]), ["bg"]);
  // Style `a` deleted: only the picture that nothing else has goes.
  assert.deepEqual(unusedPictures(picturesIn(a), [current, b]), ["old"]);
  // One of two copies deleted from the poster.
  assert.deepEqual(unusedPictures(["logo"], [work({ pictures: ["logo"] })]), []);
  assert.deepEqual(unusedPictures([null, undefined, "x", "x"], [work()]), ["x"]);
});
