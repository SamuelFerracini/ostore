// Which stored pictures are still needed. Pure JS with no Nuxt imports so node
// can test it.
//
// A "work" is a whole poster without its products: { fields, look, elements }.
import {
  checkPosterElements,
  checkPosterFields,
  checkPosterStyle,
} from "./posterStyle.js";

// Also makes a plain copy that shares nothing with the original.
export const checkPosterWork = (saved) => ({
  fields: checkPosterFields(saved?.fields),
  look: checkPosterStyle(saved?.look),
  elements: checkPosterElements(saved?.elements),
});

// Ids of the stored pictures that a work uses.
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
