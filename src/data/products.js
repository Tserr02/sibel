import entries from "./products.json";

export const products = entries;

export const getProductBySlug = (slug) =>
  products.find((product) => product.slug === slug);
