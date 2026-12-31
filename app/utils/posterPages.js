// Splitting the picked products into poster pages. Pure JS with no Nuxt
// imports so node can test it.

// One page of the picks. Pages count from 1. A page outside the range gives the
// nearest one, and no picks give one empty page. `start` is the index of the
// page's first item.
export const posterPage = (items, page, perPage) => {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const n = Math.min(pages, Math.max(1, Math.trunc(page) || 1));
  const start = (n - 1) * perPage;
  return { page: n, pages, start, items: items.slice(start, start + perPage) };
};
