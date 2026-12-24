// Named poster styles, and which stored pictures are still needed. Pure JS
// with no Nuxt imports so node can test it.
//
// A "work" is everything a style holds: { fields, look, elements }. The picked
// products and their price labels are not part of it.
import {
  checkPosterElements,
  checkPosterFields,
  checkPosterStyle,
} from "./posterStyle.js";

export const POSTER_STYLES_KEY = "ostore_poster_styles";

// Also makes a plain copy that shares nothing with the original.
export const checkPosterWork = (saved) => ({
  fields: checkPosterFields(saved?.fields),
  look: checkPosterStyle(saved?.look),
  elements: checkPosterElements(saved?.elements),
});

// The checks always write the keys in the same order.
export const samePosterWork = (a, b) =>
  JSON.stringify(checkPosterWork(a)) === JSON.stringify(checkPosterWork(b));

// { active, list }: `active` is the id of the style that was saved or applied
// last, list entries are { id, name, fields, look, elements }.
export const readPosterStyles = (json) => {
  let saved;
  try {
    saved = JSON.parse(json);
  } catch {
    saved = null;
  }
  const seen = new Set();
  const list = (Array.isArray(saved?.list) ? saved.list : [])
    .filter(
      (s) =>
        s &&
        typeof s.id === "string" &&
        typeof s.name === "string" &&
        !seen.has(s.id) &&
        seen.add(s.id),
    )
    .map((s) => ({ id: s.id, name: s.name, ...checkPosterWork(s) }));
  return { active: seen.has(saved?.active) ? saved.active : null, list };
};

// Changes to the styles. Each returns new styles and leaves the old ones alone.
export const addPosterStyle = ({ list }, id, name, work) => ({
  active: id,
  list: [...list, { id, name: name.trim(), ...checkPosterWork(work) }],
});
export const updatePosterStyle = ({ list }, id, work) => ({
  active: id,
  list: list.map((s) => (s.id === id ? { id, name: s.name, ...checkPosterWork(work) } : s)),
});
export const renamePosterStyle = ({ active, list }, id, name) => ({
  active,
  list: list.map((s) => (s.id === id ? { ...s, name: name.trim() } : s)),
});
export const removePosterStyle = ({ active, list }, id) => ({
  active: active === id ? null : active,
  list: list.filter((s) => s.id !== id),
});

export const findPosterStyle = ({ list }, name) =>
  list.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());

// Work that would be lost: it differs from every saved style and from a poster
// nobody has changed yet.
export const isPosterWorkUnsaved = (work, { list }) =>
  ![checkPosterWork(null), ...list].some((saved) => samePosterWork(work, saved));

// Ids of the stored pictures that a work or a saved style uses.
export const picturesIn = ({ look, elements }) => [
  ...new Set(
    [look.background.picture, ...elements.map((el) => el.picture)].filter(Boolean),
  ),
];

// Which of these picture ids none of the works uses.
export const unusedPictures = (ids, works) => {
  const used = new Set(works.flatMap(picturesIn));
  return [...new Set(ids)].filter((id) => id && !used.has(id));
};
