import test from "node:test";
import assert from "node:assert/strict";
import { posterGrid } from "../app/utils/posterLayout.js";

const base = {
  width: 952,
  height: 924,
  count: 3,
  columns: 3,
  gapPct: 100,
  pricePct: 100,
  overlap: false,
  labelWidth: 150,
  labelLines: 1,
};

test("the default grid keeps the original tile sizes", () => {
  // Limited by width: three tiles and two 28px gaps.
  assert.equal(posterGrid(base).tile, (952 - 56) / 3);
  // Limited by height: 4 rows of 24px labels, 14px label margin, 20px gaps.
  const four = posterGrid({ ...base, count: 12 });
  assert.ok(Math.abs(four.tile - (924 - 4 * (24 * 1.2 + 14) - 3 * 20) / 4) < 1e-9);
  assert.equal(four.slot, four.tile);
  assert.equal(four.scale, 1);
});

test("every row and column fits, whatever the choices", () => {
  for (const height of [120, 640, 924, 1300])
    for (const columns of [2, 3, 4])
      for (const count of [0, 1, 5, 12, 30])
        for (const overlap of [false, true])
          for (const labelLines of [1, 2, 4])
            for (const gapPct of [0, 100, 250])
              for (const labelWidth of [0, 150, 952 / columns]) {
                const c = { ...base, height, columns, count, overlap, labelLines, gapPct, labelWidth };
                const g = posterGrid(c);
                const row = g.tile + g.captionHeight + g.captionMargin;
                const total = g.rows * row + (g.rows - 1) * g.gap;
                assert.ok(g.tile > 0, JSON.stringify(c));
                assert.ok(total <= height + 1e-6, JSON.stringify(c));
                assert.ok(g.gridWidth <= base.width + 1e-6, JSON.stringify(c));
              }
});

test("a label wider than a small tile widens the slot, not the photo", () => {
  const g = posterGrid({ ...base, height: 640, columns: 2, count: 12 });
  assert.ok(g.tile < 150);
  assert.ok(g.slot >= 150);
});
