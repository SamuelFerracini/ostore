import test from "node:test";
import assert from "node:assert/strict";
import {
  addPosterStyle,
  checkPosterWork,
  findPosterStyle,
  isPosterWorkUnsaved,
  picturesIn,
  readPosterStyles,
  removePosterStyle,
  renamePosterStyle,
  samePosterWork,
  unusedPictures,
  updatePosterStyle,
} from "../app/utils/posterSaved.js";
import {
  defaultPosterStyle,
  newPosterElement,
  readPosterElements,
  readPosterStyle,
} from "../app/utils/posterStyle.js";

const none = { active: null, list: [] };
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

test("nothing saved, broken JSON or a wrong shape: no styles", () => {
  for (const json of [null, "{oops", "7", "[]", '{"list":{}}', '{"active":"x","list":[null,{"id":1}]}']) {
    assert.deepEqual(readPosterStyles(json), none);
  }
});

test("a saved style holds the full look and is read back unchanged", () => {
  const w = work({ title: "Sale", background: "bg", pictures: ["logo"] });
  w.look.watermark.on = true;
  w.fields.size = "square";
  const styles = addPosterStyle(none, "s1", " New Year ", { ...w, items: ["product"] });
  assert.deepEqual(styles, { active: "s1", list: [{ id: "s1", name: "New Year", ...w }] });
  assert.deepEqual(readPosterStyles(JSON.stringify(styles)), styles);
});

test("a saved style does not change with the current poster", () => {
  const w = work({ title: "Before", pictures: ["logo"] });
  const { list } = addPosterStyle(none, "s1", "A", w);
  w.fields.title = "After";
  w.look.title.size = 40;
  w.elements[0].x = 0;
  assert.equal(list[0].fields.title, "Before");
  assert.equal(list[0].look.title.size, 92);
  assert.equal(list[0].elements[0].x, 0.5);
});

test("update, rename and delete touch one style only", () => {
  let s = addPosterStyle(none, "a", "A", work({ title: "1" }));
  s = addPosterStyle(s, "b", "B", work({ title: "2" }));
  s = updatePosterStyle(s, "a", work({ title: "3" }));
  assert.deepEqual(s.list.map(({ name, fields }) => [name, fields.title]), [["A", "3"], ["B", "2"]]);
  assert.equal(s.active, "a");
  s = renamePosterStyle(s, "b", " C ");
  assert.equal(findPosterStyle(s, "c ").id, "b");
  assert.equal(findPosterStyle(s, "B"), undefined);
  assert.equal(removePosterStyle(s, "b").active, "a");
  s = removePosterStyle(s, "a");
  assert.equal(s.active, null);
  assert.deepEqual(s.list.map(({ id }) => id), ["b"]);
});

test("changes are unsaved until a style holds them", () => {
  const w = work();
  assert.equal(isPosterWorkUnsaved(w, none), false); // nothing changed yet
  w.look.layout.columns = 4;
  assert.equal(isPosterWorkUnsaved(w, none), true);
  const styles = addPosterStyle(none, "a", "A", w);
  assert.equal(isPosterWorkUnsaved(w, styles), false);
  assert.ok(samePosterWork(w, styles.list[0]));
  w.elements.push(newPosterElement("badge"));
  assert.equal(isPosterWorkUnsaved(w, styles), true);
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
