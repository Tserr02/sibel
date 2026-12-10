import { siteRoot, siteRoute } from "../visual-content.js";
import { mergeEdits, openRepository, sameCharacteristics } from "./github.js";

const byId = (id) => document.getElementById(id);
const frame = byId("website");
const pages = byId("pages");
const status = byId("status");
const modeButton = byId("mode");
const publishButton = byId("publish");
const addPhotoButton = byId("add-photo");
const characteristicsButton = byId("edit-characteristics");
const addRecordButton = byId("add-record");
const loginDialog = byId("login-dialog");
const editDialog = byId("edit-dialog");
const galleryDialog = byId("gallery-dialog");
const galleryProduct = byId("gallery-product");
const recordDialog = byId("record-dialog");
const recordFile = byId("record-file");
const characteristicsDialog = byId("characteristics-dialog");
const characteristicsRows = byId("characteristics-rows");
const textValue = byId("text-value");
const imageValue = byId("image-value");
const imagePreview = byId("image-preview");
const reset = byId("reset-field");
const removeGalleryPhoto = byId("remove-gallery-photo");

let content = null;
let activeRoute = null;
let repository = null;
let baseline = new Map();
const changes = new Map();
const assets = new Map();
const galleryPhotos = new Map();
const publishedPhotos = new Map();
const galleryRemovals = new Map();
const publishedGalleryRemovals = new Map();
const newRecords = new Map();
const publishedRecords = new Map();
const characteristicEdits = new Map();
const publishedCharacteristics = new Map();
const recordLabels = {
  products: "Добавить продукцию",
  projects: "Добавить проект",
  certificates: "Добавить сертификат",
};
const imageTypes = "image/png,image/jpeg,image/webp,image/gif";
let editing = false;
let publishing = false;
let activeTarget = null;
let activeGalleryPhoto = null;
let highlighted = null;
let selectedImageURL = null;
let characteristicSelection = null;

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

function currentCollection() {
  const section = activeRoute?.split("/")[0];
  if (section === "production") return "products";
  return Object.hasOwn(recordLabels, section) ? section : null;
}

const pendingCount = () => changes.size + galleryPhotos.size + galleryRemovals.size + newRecords.size + characteristicEdits.size;

function preview() {
  if (!repository) return;
  const entries = mergeEdits(baseline, baseline, changes);
  const inUse = new Set([...entries.values()].map(({ value }) => value));
  const gallery = [...publishedPhotos, ...galleryPhotos];
  const removals = new Map([...publishedGalleryRemovals, ...galleryRemovals]);
  const records = [...publishedRecords, ...newRecords];
  const characteristics = new Map(publishedCharacteristics);
  for (const [slug, { after }] of characteristicEdits) characteristics.set(slug, after);
  for (const [path] of gallery) inUse.add(path);
  for (const [path] of records) inUse.add(path);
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
  if (content && (records.length || characteristics.size || removals.size || frame.contentWindow.sibelCollectionPreview)) {
    const child = frame.contentWindow;
    const catalog = {};
    for (const [path, { collection, record }] of records) {
      (catalog[collection] ??= []).push({ ...record, previewUrl: urls.get(path) });
    }
    catalog.characteristics = [...characteristics].map(([slug, values]) => ({ slug, values }));
    catalog.galleryRemovals = [...removals.values()];
    child.sibelCollectionPreview = catalog;
    child.dispatchEvent(new Event("sibel-collection-preview"));
  }
  const count = pendingCount();
  const collection = currentCollection();
  const productDetail = activeRoute?.startsWith("products/");
  addPhotoButton.hidden = !productDetail;
  addPhotoButton.disabled = publishing;
  characteristicsButton.hidden = !productDetail;
  characteristicsButton.disabled = publishing;
  addRecordButton.hidden = !collection || productDetail;
  addRecordButton.disabled = publishing;
  if (collection) addRecordButton.textContent = recordLabels[collection];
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
  characteristicsButton.hidden = true;
  addRecordButton.hidden = true;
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
      const photo = event.target.matches?.("img") && event.target.closest("[data-gallery-image]");
      if (target || photo) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openField(target, photo);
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

function openField(target, photo) {
  activeTarget = target;
  activeGalleryPhoto = null;
  if (photo) {
    const { galleryImage: image, galleryTitle: title } = photo.dataset;
    const slug = activeRoute.slice("products/".length);
    const count = [...photo.parentElement.children].filter((sibling) =>
      sibling.dataset.galleryImage === image && sibling.dataset.galleryTitle === title,
    ).length;
    activeGalleryPhoto = { slug, image, title, count };
  }
  const image = Boolean(photo) || target.kind === "image";
  const saved = target && (changes.has(target.key) ? changes.get(target.key) : baseline.get(target.key));
  byId("edit-title").textContent = image ? (target ? "Заменить фотографию" : "Фото галереи") : "Редактировать текст";
  byId("text-field").hidden = image;
  byId("image-field").hidden = !image;
  byId("image-replacement").hidden = !target;
  byId("apply-edit").hidden = !target;
  removeGalleryPhoto.hidden = !activeGalleryPhoto;
  reset.hidden = !saved;
  setError(byId("edit-error"), null);
  if (image) {
    const thumbnail = target?.element || photo.querySelector("img");
    imagePreview.src = thumbnail.currentSrc || thumbnail.src;
    imageValue.value = "";
  } else {
    textValue.value = saved?.source === target.source ? saved.value : target.source;
  }
  editDialog.showModal();
  if (image) (target ? imageValue : removeGalleryPhoto).focus();
  else textValue.select();
}

function stage(record) {
  const { key } = activeTarget;
  const saved = baseline.get(key);
  if (saved?.value === record?.value && saved?.source === record?.source) changes.delete(key);
  else changes.set(key, record);
  editDialog.close();
  preview();
  const count = pendingCount();
  setStatus(count ? `Правок к публикации: ${count}.` : "Все видимые правки опубликованы.");
}

function releaseSelectedImage() {
  if (selectedImageURL) URL.revokeObjectURL(selectedImageURL);
  selectedImageURL = null;
}

async function prepareUpload(file, allowPdf = false) {
  if (!file) throw new Error("Выберите файл для загрузки.");
  if (file.size > 6 * 1024 * 1024) throw new Error("Максимальный размер файла — 6 МБ.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const signature = new TextDecoder("latin1").decode(bytes.subarray(0, 12));
  let format;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) format = "jpg";
  else if (bytes[0] === 137 && signature.slice(1, 8) === "PNG\r\n\x1a\n") format = "png";
  else if (signature.startsWith("GIF87a") || signature.startsWith("GIF89a")) format = "gif";
  else if (signature.startsWith("RIFF") && signature.endsWith("WEBP")) format = "webp";
  else if (allowPdf && signature.startsWith("%PDF-") && new TextDecoder("latin1").decode(bytes.subarray(-1024)).includes("%%EOF")) format = "pdf";
  else throw new Error(allowPdf ? "Загрузите PDF или изображение JPG, PNG, GIF, WebP." : "Загрузите фотографию в формате JPG, PNG, GIF или WebP.");

  const type = format === "pdf" ? "application/pdf" : `image/${format === "jpg" ? "jpeg" : format}`;
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  try {
    if (format !== "pdf") {
      const image = new Image();
      image.src = url;
      await image.decode();
    }
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Не удалось открыть выбранное изображение.");
  }
  const path = `visual-uploads/${crypto.randomUUID()}.${format}`;
  assets.set(path, { bytes, url });
  return path;
}

function createRecord(collection, form, path) {
  const read = (name) => String(form.get(name) ?? "").trim();
  const title = read("title");
  const image = new URL(path, siteRoot).pathname;
  if (collection === "certificates") return path.endsWith(".pdf") ? { title, document: image } : { title, image };

  const alphabet = "абвгдежзийклмнопрстуфхцчшщъыьэюяё";
  const latin = "a b v g d e zh z i y k l m n o p r s t u f kh ts ch sh shch - y - e yu ya yo".split(" ");
  const stem = [...title.toLowerCase()].map((letter) => latin[alphabet.indexOf(letter)] ?? letter).join("")
    .replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-|-$/g, "");
  const suffix = path.slice("visual-uploads/".length, "visual-uploads/".length + 8);
  const slug = `${stem || (collection === "products" ? "product" : "project")}-${suffix}`;
  const common = { slug, title, image, description: read("description") };
  if (collection === "projects") return {
    ...common,
    product: read("product"),
    customer: read("customer"),
    year: read("year"),
    detailImages: [image],
  };
  return {
    ...common,
    shortTitle: read("shortTitle") || title,
    heroImage: image,
    characteristics: read("characteristics").split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    note: "",
    gallery: [{ title, image }],
  };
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
      if (route.startsWith("products/") || route.startsWith("projects/")) group.dataset.collection = route.split("/")[0];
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

removeGalleryPhoto.addEventListener("click", () => {
  const photo = activeGalleryPhoto;
  if (!photo || publishing) return;
  const { slug, image, title, count } = photo;
  const stagedPhoto = [...galleryPhotos].find(([, item]) => item.slug === slug && item.image === image);
  if (stagedPhoto) {
    galleryPhotos.delete(stagedPhoto[0]);
    editDialog.close();
    preview();
    setStatus("Новое фото убрано из предпросмотра.");
    return;
  }

  const key = JSON.stringify([slug, image, title]);
  const previous = galleryRemovals.get(key);
  const removal = { slug, image, title, before: previous?.before ?? count, after: count - 1 };
  galleryRemovals.set(key, removal);
  editDialog.close();
  preview();
  setStatus("Фото убрано из предпросмотра. Нажмите «Опубликовать», чтобы удалить его из галереи сайта.");
  const undo = document.createElement("button");
  undo.type = "button";
  undo.textContent = "Отменить удаление";
  undo.addEventListener("click", () => {
    if (publishing || galleryRemovals.get(key) !== removal) return;
    if (previous) galleryRemovals.set(key, previous);
    else galleryRemovals.delete(key);
    preview();
    setStatus("Удаление отменено.");
  });
  status.append(" ", undo);
});

addPhotoButton.addEventListener("click", () => {
  byId("gallery-form").reset();
  galleryProduct.value = activeRoute?.startsWith("products/") ? activeRoute.slice("products/".length) : "";
  setError(byId("gallery-error"), null);
  galleryDialog.showModal();
});

function addCharacteristicRow(value = "") {
  const row = document.createElement("div");
  row.className = "characteristic-row";
  const input = document.createElement("textarea");
  input.rows = 2;
  input.value = value;
  input.setAttribute("aria-label", "Текст характеристики");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Удалить";
  remove.addEventListener("click", () => {
    const adjacent = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    (adjacent?.querySelector("textarea") || byId("add-characteristic")).focus();
  });
  row.append(input, remove);
  characteristicsRows.append(row);
  return input;
}

characteristicsButton.addEventListener("click", async () => {
  const slug = activeRoute?.startsWith("products/") && activeRoute.slice("products/".length);
  if (!slug) return;
  const selection = { slug, before: null };
  characteristicSelection = selection;
  characteristicsRows.replaceChildren();
  setError(byId("characteristics-error"), null);
  const add = byId("add-characteristic");
  const save = byId("characteristics-submit");
  const loading = byId("characteristics-loading");
  add.disabled = true;
  save.disabled = true;
  loading.hidden = false;
  characteristicsDialog.showModal();

  try {
    const staged = characteristicEdits.get(slug);
    const draft = [...newRecords.values()].find(({ collection, record }) => collection === "products" && record.slug === slug);
    let before = staged?.before ?? draft?.record.characteristics;
    if (!before) {
      const state = await repository.getState(new Set(["products"]));
      const product = state.catalog.get("products").find((item) => item.slug === slug);
      if (!product) throw new Error("Карточка продукции больше не найдена на GitHub.");
      before = product.characteristics ?? [];
    }
    if (characteristicSelection !== selection || !characteristicsDialog.open) return;
    selection.before = before;
    for (const value of staged?.after ?? before) addCharacteristicRow(value);
    add.disabled = false;
    save.disabled = false;
  } catch (error) {
    if (characteristicSelection === selection) setError(byId("characteristics-error"), error);
  } finally {
    if (characteristicSelection === selection) loading.hidden = true;
  }
});

byId("add-characteristic").addEventListener("click", () => addCharacteristicRow().focus());

byId("characteristics-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const { slug, before } = characteristicSelection ?? {};
  if (!before) return;
  const after = [...characteristicsRows.querySelectorAll("textarea")].map((input) => input.value.trim()).filter(Boolean);
  publishedCharacteristics.set(slug, before);
  if (sameCharacteristics(before, after)) characteristicEdits.delete(slug);
  else characteristicEdits.set(slug, { before, after });
  characteristicsDialog.close();
  preview();
  setStatus(pendingCount() ? "Правки видны в предпросмотре. Нажмите «Опубликовать», чтобы сохранить их на сайте." : "Нет изменений к публикации.");
});

addRecordButton.addEventListener("click", () => {
  const collection = currentCollection();
  if (!collection) return;
  const certificate = collection === "certificates";
  byId("record-form").reset();
  recordDialog.dataset.collection = collection;
  byId("record-title").textContent = recordLabels[collection];
  byId("record-description").hidden = certificate;
  byId("record-text").required = !certificate;
  byId("record-product-fields").hidden = collection !== "products";
  byId("record-project-fields").hidden = collection !== "projects";
  recordFile.accept = certificate ? `${imageTypes},application/pdf,.pdf` : imageTypes;
  byId("record-file-label").textContent = certificate ? "Изображение или PDF" : "Фотография";
  setError(byId("record-error"), null);
  recordDialog.showModal();
});

byId("record-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("record-submit");
  const collection = recordDialog.dataset.collection;
  const form = new FormData(event.currentTarget);
  button.disabled = true;
  setError(byId("record-error"), null);
  try {
    if (!String(form.get("title") ?? "").trim()) throw new Error("Введите название.");
    if (collection !== "certificates" && !String(form.get("description") ?? "").trim()) throw new Error("Введите описание.");
    const path = await prepareUpload(recordFile.files[0], collection === "certificates");
    if (!recordDialog.open) {
      preview();
      return;
    }
    const record = createRecord(collection, form, path);
    newRecords.set(path, { collection, record });
    if (record.slug) {
      const group = pages.querySelector(`optgroup[data-collection="${collection}"]`);
      group?.append(new Option(record.title, `${collection}/${record.slug}`));
      if (collection === "products") galleryProduct.append(new Option(record.title, record.slug));
    }
    recordDialog.close();
    preview();
    if (activeRoute !== collection) {
      pages.value = collection;
      frame.src = new URL(`${collection}/`, siteRoot).href;
    }
    setStatus("Запись добавлена в предпросмотр. Нажмите «Опубликовать», чтобы добавить её на сайт.");
  } catch (error) {
    setError(byId("record-error"), error);
  } finally {
    button.disabled = false;
  }
});

byId("gallery-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("gallery-submit");
  const slug = galleryProduct.value;
  const title = byId("gallery-caption").value.trim() || galleryProduct.selectedOptions[0].textContent;
  button.disabled = true;
  setError(byId("gallery-error"), null);
  try {
    const path = await prepareUpload(byId("gallery-file").files[0]);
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
  if (!target) return;
  button.disabled = true;
  setError(byId("edit-error"), null);
  try {
    const value = target.kind === "image" ? await prepareUpload(imageValue.files[0]) : textValue.value.trim();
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
  if (publishing || !pendingCount()) return;
  publishing = true;
  preview();
  setStatus("Отправляю правки на GitHub…");
  try {
    const { entries, commit } = await repository.publish(baseline, changes, assets, galleryPhotos, newRecords, characteristicEdits, galleryRemovals);
    baseline = entries;
    changes.clear();
    for (const [path, photo] of galleryPhotos) publishedPhotos.set(path, photo);
    galleryPhotos.clear();
    for (const [key, removal] of galleryRemovals) publishedGalleryRemovals.set(key, removal);
    galleryRemovals.clear();
    for (const [path, record] of newRecords) publishedRecords.set(path, record);
    newRecords.clear();
    for (const [slug, { after }] of characteristicEdits) publishedCharacteristics.set(slug, after);
    characteristicEdits.clear();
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
  if (!pendingCount()) return;
  event.preventDefault();
  event.returnValue = "";
});
