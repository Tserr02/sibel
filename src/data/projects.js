import entries from "./projects.json";

export const projects = entries.map((project) => ({
  ...project,
  yearLabel: project.year ? `${project.year} г.` : "",
}));

export const getProjectBySlug = (slug) =>
  projects.find((project) => project.slug === slug);
