import { siteRoot, siteRoute } from "../visual-content.js";
import { mergeEdits, openRepository } from "./github.js";

const byId = (id) => document.getElementById(id);
const frame = byId("website");
const pages = byId("pages");
const status = byId("status");
const modeButton = byId("mode");
const publishButton = byId("publish");
const addPhotoButton = byId("add-photo");
const loginDialog = byId("login-dialog");
const editDialog = byId("edit-dialog");
const galleryDialog = byId("gallery-dialog");
const galleryProduct = byId("gallery-product");
const textValue = byId("text-value");
const imageValue = byId("image-value");
const imagePreview = byId("image-preview");
const reset = byId("reset-field");

let content = null;
let activeRoute = null;
let repository = null;
let baseline = new Map();
const changes = new Map();
const assets = new Map();
const galleryPhotos = new Map();
const publishedPhotos = new Map();
let editing = false;
let publishing = false;
let activeTarget = null;
let highlighted = null;
let selectedImageURL = null;

function setStatus(message, error = false) {
  status.textContent = message;
  status.dataset.error = String(error);
}

function setError(element, error) {
  element.textContent = error?.message || "";
  element.hidden = !error;
}

function clearHighlight() {
  highlighted?.removeAttribute("data-visual-focus");
  highlighted = null;
}

function preview() {
  if (!repository) return;
  const entries = mergeEdits(baseline, baseline, changes);
  const inUse = new Set([...entries.values()].map(({ value }) => value));
  const gallery = [...publishedPhotos, ...galleryPhotos];
  for (const [path] of gallery) inUse.add(path);
  const urls = new Map();
  for (const [path, { url }] of assets) {
    if (inUse.has(path)) urls.set(path, url);
    else {
      URL.revokeObjectURL(url);
      assets.delete(path);
    }
  }
  content?.setPreview(entries, urls);
  if (content && activeRoute?.startsWith("products/")) {
    const child = frame.contentWindow;
    child.sibelGalleryPreview = gallery.map(([path, photo]) => ({ ...photo, previewUrl: urls.get(path) }));
    child.dispatchEvent(new Event("sibel-gallery-preview"));
  }
  const count = changes.size + galleryPhotos.size;
  addPhotoButton.hidden = !["production", "products"].includes(activeRoute) && !activeRoute?.startsWith("products/");
  addPhotoButton.disabled = publishing;
  publishButton.disabled = publishing || !count;
  publishButton.textContent = count ? `Опубликовать (${count})` : "Опубликовать";
}

function setMode(enabled) {
  editing = enabled;
  modeButton.setAttribute("aria-pressed", String(editing));
  clearHighlight();
  setStatus(editing ? "Нажмите на текст или фотографию, чтобы изменить их." : "Режим просмотра. Можно переходить по ссылкам сайта.");
}

function connectFrame() {
  clearHighlight();
  content = null;
  activeRoute = null;
  addPhotoButton.hidden = true;
  let child;
  try {
    child = frame.contentWindow;
    content = child.sibelVisualContent;
  } catch {
    return;
  }
  if (!content) return;

  activeRoute = siteRoute(child.location);
  const option = activeRoute === "production" ? "products" : activeRoute;
  if ([...pages.options].some(({ value }) => value === option)) pages.value = option;
  preview();
  if (child.location.hash === "#product-gallery") {
    child.requestAnimationFrame(() => child.document.getElementById("product-gallery")?.scrollIntoView());
  }

  const doc = child.document;
  if (doc.getElementById("visual-focus-style")) return;
  const style = doc.createElement("style");
  style.id = "visual-focus-style";
  style.textContent = '[data-visual-focus] { outline: 2px solid #e65100 !important; outline-offset: 3px; cursor: text !important; } img[data-visual-focus] { cursor: pointer !important; }';
  doc.head.append(style);
  doc.addEventListener("pointermove", (event) => {
    if (!editing || publishing) return;
    const element = content.targetAt(event)?.element;
    if (element === highlighted) return;
    clearHighlight();
    if (!element) return;
    highlighted = element;
    highlighted.setAttribute("data-visual-focus", "");
  });
  doc.addEventListener("pointerleave", clearHighlight);
  doc.addEventListener("click", (event) => {
    if (editing && !publishing) {
      const target = content.targetAt(event);
      if (target) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openField(target);
        return;
      }
    }
    const anchor = event.target.closest?.("a[href]");
    if (anchor?.origin && anchor.origin !== siteRoot.origin && /^https?:/.test(anchor.protocol)) {
      event.preventDefault();
      window.open(anchor.href, "_blank", "noopener,noreferrer");
    }
  }, true);
  doc.addEventListener("submit", (event) => {
    if (event.target.closest("#project-contact-form")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      setStatus("Форму заявки можно отправить с опубликованного сайта.");
    }
  }, true);
}

function openField(target) {
  activeTarget = target;
  const image = target.kind === "image";
  const saved = changes.has(target.key) ? changes.get(target.key) : baseline.get(target.key);
  byId("edit-title").textContent = image ? "Заменить фотографию" : "Редактировать текст";
  byId("text-field").hidden = image;
  byId("image-field").hidden = !image;
  reset.hidden = !saved;
  setError(byId("edit-error"), null);
  if (image) {
    imagePreview.src = target.element.currentSrc || target.element.src;
    imageValue.value = "";
  } else {
    textValue.value = saved?.source === target.source ? saved.value : target.source;
  }
  editDialog.showModal();
  if (image) imageValue.focus();
  else textValue.select();
}

function stage(record) {
  const { key } = activeTarget;
  const saved = baseline.get(key);
  if (saved?.value === record?.value && saved?.source === record?.source) changes.delete(key);
  else changes.set(key, record);
  editDialog.close();
  preview();
  const count = changes.size + galleryPhotos.size;
  setStatus(count ? `Правок к публикации: ${count}.` : "Все видимые правки опубликованы.");
}

function releaseSelectedImage() {
  if (selectedImageURL) URL.revokeObjectURL(selectedImageURL);
  selectedImageURL = null;
}

async function prepareImage(file) {
  if (!file) throw new Error("Выберите файл с фотографией.");
  if (file.size > 6 * 1024 * 1024) throw new Error("Максимальный размер фотографии — 6 МБ.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const signature = new TextDecoder("latin1").decode(bytes.subarray(0, 12));
  let format;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) format = "jpg";
  else if (bytes[0] === 137 && signature.slice(1, 8) === "PNG\r\n\x1a\n") format = "png";
  else if (signature.startsWith("GIF87a") || signature.startsWith("GIF89a")) format = "gif";
  else if (signature.startsWith("RIFF") && signature.endsWith("WEBP")) format = "webp";
  else throw new Error("Загрузите фотографию в формате JPG, PNG, GIF или WebP.");

  const url = URL.createObjectURL(new Blob([bytes], { type: `image/${format === "jpg" ? "jpeg" : format}` }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Не удалось открыть выбранное изображение.");
  }
  const path = `visual-uploads/${crypto.randomUUID()}.${format}`;
  assets.set(path, { bytes, url });
  return path;
}

frame.addEventListener("load", connectFrame);
connectFrame();
fetch("./pages.json").then((response) => {
  if (!response.ok) throw new Error("Не удалось загрузить список страниц.");
  return response.json();
}).then((sections) => {
  for (const { name, routes } of sections) {
    const group = document.createElement("optgroup");
    group.label = name;
    for (const [route, label] of routes) {
      group.append(new Option(label, route));
      if (route.startsWith("products/")) galleryProduct.append(new Option(label, route.slice("products/".length)));
    }
    pages.append(group);
  }
  pages.disabled = false;
  connectFrame();
}).catch((error) => setStatus(error.message, true));

pages.addEventListener("change", () => {
  frame.src = new URL(pages.value ? `${pages.value}/` : "./", siteRoot).href;
});

for (const button of document.querySelectorAll("[data-close]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}

byId("login-button").addEventListener("click", () => {
  setError(byId("login-error"), null);
  loginDialog.showModal();
});
byId("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const token = byId("token");
  const button = byId("login-submit");
  button.disabled = true;
  setError(byId("login-error"), null);
  try {
    const connection = openRepository(token.value.trim());
    const state = await connection.getState();
    token.value = "";
    repository = connection;
    baseline = state.entries;
    loginDialog.close();
    byId("login-button").hidden = true;
    modeButton.disabled = false;
    publishButton.hidden = false;
    setMode(true);
    preview();
  } catch (error) {
    setError(byId("login-error"), error);
  } finally {
    button.disabled = false;
  }
});

modeButton.addEventListener("click", () => setMode(!editing));
editDialog.addEventListener("close", releaseSelectedImage);
imageValue.addEventListener("change", () => {
  releaseSelectedImage();
  const [file] = imageValue.files;
  selectedImageURL = file && URL.createObjectURL(file);
  imagePreview.src = selectedImageURL || activeTarget.element.src;
});
reset.addEventListener("click", () => stage(null));

addPhotoButton.addEventListener("click", () => {
  byId("gallery-form").reset();
  galleryProduct.value = activeRoute?.startsWith("products/") ? activeRoute.slice("products/".length) : "";
  setError(byId("gallery-error"), null);
  galleryDialog.showModal();
});

byId("gallery-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("gallery-submit");
  const slug = galleryProduct.value;
  const title = byId("gallery-caption").value.trim() || galleryProduct.selectedOptions[0].textContent;
  button.disabled = true;
  setError(byId("gallery-error"), null);
  try {
    const path = await prepareImage(byId("gallery-file").files[0]);
    if (!galleryDialog.open) {
      preview();
      return;
    }
    galleryPhotos.set(path, { slug, title, image: new URL(path, siteRoot).pathname });
    galleryDialog.close();
    preview();
    const route = `products/${slug}`;
    if (activeRoute === route) frame.contentDocument.getElementById("product-gallery")?.scrollIntoView();
    else {
      pages.value = route;
      frame.src = new URL(`${route}/#product-gallery`, siteRoot).href;
    }
    setStatus("Фото добавлено в предпросмотр. Нажмите «Опубликовать», чтобы сохранить его на сайте.");
  } catch (error) {
    setError(byId("gallery-error"), error);
  } finally {
    button.disabled = false;
  }
});

byId("edit-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("apply-edit");
  const target = activeTarget;
  button.disabled = true;
  setError(byId("edit-error"), null);
  try {
    const value = target.kind === "image" ? await prepareImage(imageValue.files[0]) : textValue.value.trim();
    if (!value) throw new Error("Введите текст, который должен появиться на странице.");
    if (activeTarget === target && editDialog.open) stage(value === target.source ? null : { source: target.source, value });
    else preview();
  } catch (error) {
    setError(byId("edit-error"), error);
  } finally {
    button.disabled = false;
  }
});

publishButton.addEventListener("click", async () => {
  if (publishing || (!changes.size && !galleryPhotos.size)) return;
  publishing = true;
  preview();
  setStatus("Отправляю правки на GitHub…");
  try {
    const { entries, commit } = await repository.publish(baseline, changes, assets, galleryPhotos);
    baseline = entries;
    changes.clear();
    for (const [path, photo] of galleryPhotos) publishedPhotos.set(path, photo);
    galleryPhotos.clear();
    setStatus("Правки сохранены. GitHub Actions обновит сайт после сборки.");
    const link = document.createElement("a");
    link.href = commit.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Открыть коммит";
    status.append(" ", link);
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    publishing = false;
    preview();
  }
});

window.addEventListener("beforeunload", (event) => {
  if (!changes.size && !galleryPhotos.size) return;
  event.preventDefault();
  event.returnValue = "";
});
