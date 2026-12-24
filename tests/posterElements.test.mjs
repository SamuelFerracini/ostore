import test from "node:test";
import assert from "node:assert/strict";
import {
  duplicateElement,
  elementFrame,
  moveElement,
  pictureBox,
  resizeElement,
  shiftElement,
} from "../app/utils/posterElements.js";
import { watermarkText } from "../app/utils/posterLayout.js";
import { POSTER_SIZES, newPosterElement } from "../app/utils/posterStyle.js";

const { feed, square, story } = POSTER_SIZES;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
const picture = (values) => newPosterElement("picture", { picture: "p", ...values });

test("an element stays inside the poster in every size", () => {
  for (const size of [feed, square, story])
    for (const x of [0, 0.3, 1])
      for (const y of [0, 0.5, 1])
        for (const ratio of [0.1, 1, 12])
          for (const width of [3, 50, 100]) {
            const el = picture({ x, y, ratio, size: width });
            const box = pictureBox(el, size);
            near(box.width / box.height, ratio);
            const f = elementFrame(el, box, size);
            assert.ok(f.left >= -1e-6 && f.left + f.width <= size.width + 1e-6);
            assert.ok(f.top >= -1e-6 && f.top + f.height <= size.height + 1e-6);
          }
});

test("a badge higher than the poster is shrunk to fit", () => {
  const f = elementFrame(newPosterElement("badge"), { width: 800, height: 2160 }, square);
  assert.deepEqual(f, { left: 340, top: 0, width: 400, height: 1080, fit: 0.5 });
});

test("a move follows the pointer and stops at the edge", () => {
  const el = picture({ x: 0.5, y: 0.5, ratio: 2, size: 20 });
  const box = pictureBox(el, feed);
  const frame = elementFrame(el, box, feed);
  const moved = elementFrame({ ...el, ...moveElement(el, frame, 37, -120, feed) }, box, feed);
  near(moved.left, frame.left + 37);
  near(moved.top, frame.top - 120);
  assert.deepEqual(moveElement(el, frame, 9999, -9999, feed), { x: 1, y: 0 });
});

test("an element as wide as the poster keeps its place when moved", () => {
  const el = picture({ x: 0.3, ratio: 2, size: 100 });
  const frame = elementFrame(el, pictureBox(el, feed), feed);
  assert.equal(moveElement(el, frame, 50, 0, feed).x, 0.3);
});

test("resizing keeps the top left corner and the proportions", () => {
  const el = picture({ x: 0.2, y: 0.3, ratio: 2, size: 20 });
  const frame = elementFrame(el, pictureBox(el, feed), feed);
  const bigger = { ...el, ...resizeElement(el, frame, 108, 54, feed) };
  assert.equal(bigger.size, 30);
  const after = elementFrame(bigger, pictureBox(bigger, feed), feed);
  near(after.left, frame.left);
  near(after.top, frame.top);
  near(after.width / after.height, 2);
});

test("resizing stops at the limits", () => {
  const el = newPosterElement("badge", { size: 40 });
  const frame = elementFrame(el, { width: 300, height: 80 }, feed);
  assert.equal(resizeElement(el, frame, -5000, -5000, feed).size, 16);
  // 3.6 times as wide fills the poster.
  assert.equal(resizeElement(el, frame, 5000, 5000, feed).size, 144);
});

test("layers move one step and stop at the ends", () => {
  const list = ["a", "b", "c"].map((id) => ({ id }));
  const ids = (l) => l.map((el) => el.id).join("");
  assert.equal(ids(shiftElement(list, "a", 1)), "bac");
  assert.equal(ids(shiftElement(list, "c", -1)), "acb");
  assert.equal(shiftElement(list, "c", 1), list);
  assert.equal(shiftElement(list, "a", -1), list);
});

test("a duplicate sits above the original with its own id and place", () => {
  const list = [picture({ x: 1, y: 0.5 }), newPosterElement("badge")];
  const next = duplicateElement(list, list[0].id);
  assert.equal(next.length, 3);
  assert.equal(next[1].picture, "p");
  assert.notEqual(next[1].id, list[0].id);
  assert.ok(next[1].x < 1 && next[1].y !== 0.5);
});

test("the watermark covers a tilted tile, and is empty without text", () => {
  const lines = watermarkText({ text: " Shop ", size: 20, tile: 200 }).split("\n");
  assert.ok(lines.length * 20 * 2.4 >= 200 * Math.SQRT2);
  assert.ok(lines.every((line) => line.startsWith("Shop") && line.endsWith("Shop")));
  assert.equal(watermarkText({ text: "  ", size: 20, tile: 200 }), "");
  assert.equal(watermarkText({ text: "Shop", size: 20, tile: 0 }), "");
});
