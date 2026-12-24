// Placing pictures and badges on the poster. Pure JS with no Nuxt imports so
// node can test it. All lengths are pixels on the full-size poster. See
// ELEMENT_RULES in posterStyle.js for what x, y and size mean.
import { POSTER_RANGES, newPosterId } from "./posterStyle.js";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Share of the free space for an edge at `start`. No free space: keep `old`.
const place = (start, free, old) => (free > 0 ? clamp(start / free, 0, 1) : old);

// Size of a picture: never larger than the poster, proportions kept.
export const pictureBox = ({ size, ratio }, poster) => {
  const width = Math.min((size / 100) * poster.width, poster.height * ratio);
  return { width, height: width / ratio };
};

// A badge with a lot of text can be higher than the poster: shrink it to fit.
export const elementFit = (box, poster) =>
  box ? Math.min(1, poster.width / box.width, poster.height / box.height) : 1;

// Where an element with the measured size `box` shows on the poster.
export const elementFrame = (el, box, poster) => {
  const fit = elementFit(box, poster);
  const width = box.width * fit;
  const height = box.height * fit;
  return {
    left: el.x * (poster.width - width),
    top: el.y * (poster.height - height),
    width,
    height,
    fit,
  };
};

// New x and y after moving the element by dx, dy from `frame`.
export const moveElement = (el, frame, dx, dy, poster) => ({
  x: place(frame.left + dx, poster.width - frame.width, el.x),
  y: place(frame.top + dy, poster.height - frame.height, el.y),
});

// New size, x and y after dragging the bottom right corner by dx, dy. The top
// left corner stays where it is until the element reaches the poster's edge.
export const resizeElement = (el, frame, dx, dy, poster) => {
  const { width, height } = frame;
  const wanted = 1 + (dx * width + dy * height) / (width ** 2 + height ** 2);
  const { min, max, step = 1 } = POSTER_RANGES[el.type];
  // The size that shows now, which can be less than the chosen one.
  const picture = el.type === "picture";
  const shown = picture ? (width / poster.width) * 100 : el.size * frame.fit;
  const limit = Math.min(poster.width / width, poster.height / height);
  const size = clamp(Math.round((shown * Math.min(wanted, limit)) / step) * step, min, max);
  const by = size / shown;
  return {
    size,
    x: place(frame.left, poster.width - width * by, el.x),
    y: place(frame.top, poster.height - height * by, el.y),
  };
};

// The list is ordered from the bottom layer to the top one.
export const shiftElement = (list, id, delta) => {
  const from = list.findIndex((el) => el.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

// A copy just above the original, moved a little so both can be seen.
export const duplicateElement = (list, id) => {
  const i = list.findIndex((el) => el.id === id);
  if (i < 0) return list;
  const beside = (v) => (v > 0.9 ? v - 0.05 : v + 0.05);
  const el = list[i];
  const copy = { ...el, id: newPosterId(), x: beside(el.x), y: beside(el.y) };
  return [...list.slice(0, i + 1), copy, ...list.slice(i + 1)];
};
