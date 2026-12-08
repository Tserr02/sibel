export const siteRoot = new URL("./", import.meta.url);
export const editsFile = "public/visual-edits.json";

const ignore = "[data-visual-ignore], script, style, svg, select, option, textarea, iframe";
const uploadPath = /^visual-uploads\/[a-f0-9-]+\.(?:png|jpg|webp|gif)$/;

export function readEdits(data) {
  if (data?.version !== 1 || !data.entries || Array.isArray(data.entries) || typeof data.entries !== "object") {
    throw new Error("Не удалось прочитать файл правок сайта.");
  }
  const entries = new Map(Object.entries(data.entries));
  for (const [key, record] of entries) {
    if (!record || typeof record.source !== "string" || typeof record.value !== "string") {
      throw new Error("В файле правок есть запись неизвестного формата.");
    }
    if (key.startsWith("image|") && !uploadPath.test(record.value)) {
      throw new Error("В файле правок есть неверный путь к фотографии.");
    }
  }
  return entries;
}

export function siteRoute(location) {
  const pathname = location.pathname;
  if (!pathname.startsWith(siteRoot.pathname)) return null;
  return pathname.slice(siteRoot.pathname.length).replace(/\/+$/, "");
}

function elementPath(element, scope) {
  const path = [];
  for (let current = element; current !== scope; current = current.parentElement) {
    let index = 0;
    for (let sibling = current.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.localName === current.localName) index++;
    }
    path.unshift(`${current.localName}:${index}`);
  }
  return path.join("/");
}

export function createVisualContent(root, route, base = siteRoot) {
  const { ownerDocument: doc } = root;
  const originalValues = new WeakMap();
  const modified = new Map();
  let published = new Map();
  let preview = null;
  let previewImages = new Map();
  let scheduled = false;

  function sourceFor(node, kind) {
    const raw = kind === "text" ? node.data : node.getAttribute(kind === "image" ? "src" : "placeholder");
    const previous = originalValues.get(node);
    if (previous?.rendered === raw) return previous;

    const current = { raw, rendered: raw };
    originalValues.set(node, current);
    return current;
  }

  function describe(node, kind) {
    const element = kind === "text" ? node.parentElement : node;
    if (!element || !root.contains(element) || element.closest(ignore)) return null;
    const state = sourceFor(node, kind);
    const source = state.raw?.trim();
    if (!source || (kind === "text" && /^[\s\p{P}\p{S}]+$/u.test(source))) return null;

    const field = element.getAttribute("data-visual-key");
    if (field) return { node, element, kind, source, key: `${kind}|field:${field}` };

    const scope = element.closest("[data-visual-scope]") || root;
    const scopeName = scope.getAttribute("data-visual-scope") || `page:${route === "production" ? "products" : route}`;
    let path = elementPath(element, scope);
    if (kind === "text") {
      const textNodes = [...element.childNodes].filter((child) => child.nodeType === 3 && sourceFor(child, "text").raw?.trim());
      path += `/#${textNodes.indexOf(node)}`;
    }
    return { node, element, kind, source, key: `${kind}|${scopeName}/${path}` };
  }

  function writeValue(target, value) {
    const { node, kind } = target;
    const state = sourceFor(node, kind);
    if (state.rendered === value) return;
    state.rendered = value;
    if (kind === "text") node.data = value;
    else node.setAttribute(kind === "image" ? "src" : "placeholder", value);
  }

  function applyTarget(target, entries) {
    if (!target) return;
    const { key, source, kind, node } = target;
    const record = entries.get(key);
    const state = sourceFor(node, kind);
    if (!record || record.source !== source) {
      if (modified.has(node)) writeValue(target, state.raw);
      modified.delete(node);
      return;
    }

    let value = record.value;
    if (kind === "image") {
      if (!uploadPath.test(value)) return;
      value = previewImages.get(value) || new URL(value, base).href;
    } else if (kind === "text") {
      value = state.raw.replace(state.raw.trim(), () => record.value);
    }
    writeValue(target, value);
    modified.set(node, target);
  }

  function render() {
    scheduled = false;
    const entries = preview || published;
    for (const [node, target] of modified) {
      if (!root.contains(node)) modified.delete(node);
      else if (!entries.has(target.key)) {
        writeValue(target, sourceFor(node, target.kind).raw);
        modified.delete(node);
      }
    }
    if (!entries.size) return;
    const texts = doc.createTreeWalker(root, 4);
    while (texts.nextNode()) applyTarget(describe(texts.currentNode, "text"), entries);
    for (const element of root.querySelectorAll("img[src], input[placeholder]")) {
      applyTarget(describe(element, element.localName === "img" ? "image" : "placeholder"), entries);
    }
  }

  function scheduleRender() {
    if (scheduled || (!(preview || published).size && !modified.size)) return;
    scheduled = true;
    doc.defaultView.requestAnimationFrame(render);
  }

  const observer = new doc.defaultView.MutationObserver(scheduleRender);
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["src", "placeholder"] });

  return {
    setPublished(entries) {
      published = entries;
      scheduleRender();
    },
    setPreview(entries, images = new Map()) {
      preview = entries;
      previewImages = images;
      scheduleRender();
    },
    targetAt(event) {
      const element = event.target;
      if (!element?.closest || element.closest(ignore)) return null;
      if (element.matches("img[src]")) return describe(element, "image");
      if (element.matches("input[placeholder]")) return describe(element, "placeholder");

      const caret = doc.caretPositionFromPoint?.(event.clientX, event.clientY)?.offsetNode ??
        doc.caretRangeFromPoint?.(event.clientX, event.clientY)?.startContainer;
      if (caret?.nodeType === 3 && element.contains(caret)) {
        const target = describe(caret, "text");
        if (target) return target;
      }
      for (const node of element.childNodes) {
        if (node.nodeType === 3) {
          const target = describe(node, "text");
          if (target) return target;
        }
      }
      return null;
    },
  };
}

const root = document.getElementById("root");
if (root) {
  const content = createVisualContent(root, siteRoute(window.location) ?? "");
  window.sibelVisualContent = content;
  fetch(new URL("visual-edits.json", siteRoot), { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((data) => content.setPublished(readEdits(data)))
    .catch((error) => console.warn("Не удалось загрузить правки сайта Сибэл.", error));
}
