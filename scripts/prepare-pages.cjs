const { copyFileSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const products = require("../src/data/products.json");
const projects = require("../src/data/projects.json");

const build = join(__dirname, "..", "build");
const index = join(build, "index.html");
const pages = {
  "": "Главная",
  about: "О компании",
  products: "Продукция",
  certificates: "Сертификаты",
  projects: "Реализованные проекты",
  contacts: "Контакты",
  search: "Поиск",
  "privacy-policy": "Политика конфиденциальности",
  "user-agreement": "Пользовательское соглашение",
};
const sections = [
  { name: "Страницы", routes: Object.entries(pages) },
  { name: "Карточки продукции", routes: products.map(({ slug, title }) => [`products/${slug}`, title]) },
  { name: "Карточки проектов", routes: projects.map(({ slug, title }) => [`projects/${slug}`, title]) },
];
const routes = ["production", ...sections.flatMap((section) => section.routes.map(([route]) => route)).filter(Boolean)];

for (const route of routes) {
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(route)) {
    throw new Error(`Invalid page route: ${route}`);
  }
  const directory = join(build, route);
  mkdirSync(directory, { recursive: true });
  copyFileSync(index, join(directory, "index.html"));
}

copyFileSync(index, join(build, "404.html"));
writeFileSync(join(build, "admin", "pages.json"), `${JSON.stringify(sections)}\n`);
