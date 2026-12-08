const { copyFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const products = require("../src/data/products.json");
const projects = require("../src/data/projects.json");

const build = join(__dirname, "..", "build");
const index = join(build, "index.html");
const routes = [
  "about",
  "certificates",
  "contacts",
  "privacy-policy",
  "production",
  "products",
  "projects",
  "search",
  "user-agreement",
  ...products.map(({ slug }) => `products/${slug}`),
  ...projects.map(({ slug }) => `projects/${slug}`),
];

for (const route of routes) {
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(route)) {
    throw new Error(`Invalid page route: ${route}`);
  }
  const directory = join(build, route);
  mkdirSync(directory, { recursive: true });
  copyFileSync(index, join(directory, "index.html"));
}

copyFileSync(index, join(build, "404.html"));
