import test from "node:test";
import assert from "node:assert/strict";
import { posterFileName, posterPage } from "../app/utils/posterPages.js";

const picks = (n) => Array.from({ length: n }, (_, i) => i + 1);

test("an exact multiple fills every page", () => {
  assert.equal(posterPage(picks(24), 1, 12).pages, 2);
  assert.deepEqual(posterPage(picks(24), 2, 12).items, picks(24).slice(12));
});

test("the last page holds the remainder", () => {
  const sizes = [1, 2, 3].map((n) => posterPage(picks(30), n, 12).items.length);
  assert.deepEqual(sizes, [12, 12, 6]);
  assert.equal(posterPage(picks(30), 3, 12).start, 24);
});

test("no picks give one empty page", () => {
  assert.deepEqual(posterPage([], 1, 12), { page: 1, pages: 1, start: 0, items: [] });
});

test("a page out of range gives the nearest one", () => {
  for (const [asked, got] of [[0, 1], [-3, 1], [4, 3], [99, 3], [NaN, 1]]) {
    assert.equal(posterPage(picks(30), asked, 12).page, got);
  }
});

test("a file name has the page number only when there are several pages", () => {
  const file = { size: "feed", width: 1080, height: 1350, date: "2026-01-02" };
  assert.equal(posterFileName({ ...file, page: 1, pages: 1 }), "poster-feed-1080x1350-2026-01-02.png");
  assert.equal(posterFileName({ ...file, page: 3, pages: 23 }), "poster-feed-1080x1350-2026-01-02-page-03.png");
});
