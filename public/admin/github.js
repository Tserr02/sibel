import { editsFile, readEdits } from "../visual-content.js";

const repositoryName = "Tserr02/sibel";
const branch = "main";
const collectionFiles = {
  products: "src/data/products.json",
  projects: "src/data/projects.json",
  certificates: "src/data/certificates.json",
};

const stateQuery = `query EditorState($path: String!, $includeProducts: Boolean!, $includeProjects: Boolean!, $includeCertificates: Boolean!) {
  repository(owner: "Tserr02", name: "sibel") {
    viewerPermission
    ref(qualifiedName: "refs/heads/main") {
      target {
        oid
        ... on Commit {
          file(path: $path) { object { ... on Blob { text } } }
          products: file(path: "${collectionFiles.products}") @include(if: $includeProducts) {
            object { ... on Blob { text } }
          }
          projects: file(path: "${collectionFiles.projects}") @include(if: $includeProjects) {
            object { ... on Blob { text } }
          }
          certificates: file(path: "${collectionFiles.certificates}") @include(if: $includeCertificates) {
            object { ... on Blob { text } }
          }
        }
      }
    }
  }
}`;

export const commitMutation = `mutation PublishEdits($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) { commit { oid url } }
}`;

function encode(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
  }
  return btoa(binary);
}

export function mergeEdits(current, baseline, changes) {
  const updated = new Map(current);
  const same = (left, right) => left?.source === right?.source && left?.value === right?.value;
  for (const [key, record] of changes) {
    if (!same(current.get(key), baseline.get(key)) && !same(current.get(key), record)) {
      throw new Error("Этот фрагмент уже изменили на GitHub. Откройте свежую версию страницы перед повторной правкой.");
    }
    if (record) updated.set(key, record);
    else updated.delete(key);
  }
  return updated;
}

export const sameCharacteristics = (left, right) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

export function openRepository(token, request = fetch) {
  async function graphQL(query, variables) {
    const response = await request("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    });
    if (response.status === 401) throw new Error("GitHub не принял токен. Проверьте его и срок действия.");
    if (!response.ok) throw new Error(`GitHub вернул ошибку (${response.status}). Повторите попытку.`);
    const { data, errors } = await response.json();
    if (errors?.length) throw new Error(errors[0].message);
    return data;
  }

  async function getState(collections = new Set()) {
    const { repository } = await graphQL(stateQuery, {
      path: editsFile,
      includeProducts: collections.has("products"),
      includeProjects: collections.has("projects"),
      includeCertificates: collections.has("certificates"),
    });
    if (!repository || !["ADMIN", "MAINTAIN", "WRITE"].includes(repository.viewerPermission)) {
      throw new Error("У аккаунта нет доступа на запись в Tserr02/sibel.");
    }
    const commit = repository.ref?.target;
    const text = commit?.file?.object?.text;
    if (!commit?.oid || typeof text !== "string") {
      throw new Error("GitHub не вернул файл правок. Проверьте доступ токена к содержимому Tserr02/sibel.");
    }
    const catalog = new Map();
    for (const collection of collections) {
      const items = JSON.parse(commit[collection]?.object?.text ?? "null");
      if (!Array.isArray(items)) throw new Error(`Не удалось прочитать ${collectionFiles[collection]} на GitHub.`);
      catalog.set(collection, items);
    }
    return { oid: commit.oid, entries: readEdits(JSON.parse(text)), catalog };
  }

  return {
    getState,
    async publish(baseline, changes, assets, galleryPhotos = new Map(), newRecords = new Map(), characteristicEdits = new Map(), galleryRemovals = new Map()) {
      const collections = new Set([...newRecords.values()].map(({ collection }) => collection));
      if (galleryPhotos.size || characteristicEdits.size || galleryRemovals.size) collections.add("products");
      const current = await getState(collections);
      const entries = mergeEdits(current.entries, baseline, changes);
      const additions = [];
      function addJson(path, data) {
        const json = `${JSON.stringify(data, null, 2)}\n`;
        additions.push({ path, contents: encode(new TextEncoder().encode(json)) });
      }
      if (changes.size) addJson(editsFile, { version: 1, entries: Object.fromEntries(entries) });
      const uploads = new Set([...changes.values()].filter(Boolean).map(({ value }) => value));

      for (const [path, { collection, record }] of newRecords) {
        if (!assets.has(path)) throw new Error("Файл записи недоступен. Выберите его ещё раз.");
        const items = current.catalog.get(collection);
        const media = record.document || record.image;
        const existing = items.find((item) => record.slug ? item.slug === record.slug : (item.document || item.image) === media);
        if (existing && (existing.document || existing.image) !== media) {
          throw new Error("Карточка с таким адресом уже существует на GitHub.");
        }
        if (!existing) items.push(record);
        uploads.add(path);
      }

      for (const { slug, image, title, before, after } of galleryRemovals.values()) {
        const product = current.catalog.get("products").find((item) => item.slug === slug);
        if (!product) throw new Error(`Карточка продукции «${slug}» больше не найдена на GitHub.`);
        const gallery = product.gallery ?? [];
        const matches = (item) => item.image === image && item.title === title;
        const latest = gallery.filter(matches).length;
        if (latest !== before && latest !== after) {
          throw new Error(`Фото «${title}» уже изменилось на GitHub. Обновите редактор и повторите удаление.`);
        }
        let remaining = after;
        product.gallery = gallery.filter((item) => !matches(item) || remaining-- > 0);
      }

      if (galleryPhotos.size) {
        for (const [path, { slug, image, title }] of galleryPhotos) {
          const product = current.catalog.get("products").find((item) => item.slug === slug);
          if (!product) throw new Error(`Карточка продукции «${slug}» больше не найдена на GitHub.`);
          if (!assets.has(path)) throw new Error("Фотография недоступна. Выберите её ещё раз.");
          product.gallery ??= [];
          if (!product.gallery.some((item) => item.image === image)) product.gallery.push({ title, image });
          uploads.add(path);
        }
      }

      for (const [slug, { before, after }] of characteristicEdits) {
        const product = current.catalog.get("products").find((item) => item.slug === slug);
        if (!product) throw new Error(`Карточка продукции «${slug}» больше не найдена на GitHub.`);
        const latest = product.characteristics ?? [];
        if (!sameCharacteristics(latest, before) && !sameCharacteristics(latest, after)) {
          throw new Error(`Характеристики «${product.title}» уже изменились на GitHub. Обновите редактор и повторите правку.`);
        }
        product.characteristics = after;
      }
      for (const [collection, items] of current.catalog) addJson(collectionFiles[collection], items);

      let totalBytes = 0;
      for (const path of uploads) {
        const asset = assets.get(path);
        if (!asset) continue;
        totalBytes += asset.bytes.length;
        if (totalBytes > 16 * 1024 * 1024) throw new Error("Размер файлов в одной публикации превышает 16 МБ.");
        additions.push({ path: `public/${path}`, contents: encode(asset.bytes) });
      }

      const { createCommitOnBranch } = await graphQL(commitMutation, {
        input: {
          branch: { repositoryNameWithOwner: repositoryName, branchName: branch },
          expectedHeadOid: current.oid,
          message: { headline: "Обновить контент сайта Сибэл" },
          fileChanges: { additions },
        },
      });
      return { entries, commit: createCommitOnBranch.commit };
    },
  };
}
