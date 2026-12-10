import { editsFile, readEdits } from "../visual-content.js";

const repositoryName = "Tserr02/sibel";
const branch = "main";
const productsFile = "src/data/products.json";

const stateQuery = `query EditorState($path: String!, $includeProducts: Boolean!) {
  repository(owner: "Tserr02", name: "sibel") {
    viewerPermission
    ref(qualifiedName: "refs/heads/main") {
      target {
        oid
        ... on Commit {
          file(path: $path) { object { ... on Blob { text } } }
          products: file(path: "${productsFile}") @include(if: $includeProducts) {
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

  async function getState(includeProducts = false) {
    const { repository } = await graphQL(stateQuery, { path: editsFile, includeProducts });
    if (!repository || !["ADMIN", "MAINTAIN", "WRITE"].includes(repository.viewerPermission)) {
      throw new Error("У аккаунта нет доступа на запись в Tserr02/sibel.");
    }
    const commit = repository.ref?.target;
    const text = commit?.file?.object?.text;
    if (!commit?.oid || typeof text !== "string") {
      throw new Error("GitHub не вернул файл правок. Проверьте доступ токена к содержимому Tserr02/sibel.");
    }
    const products = includeProducts ? JSON.parse(commit.products?.object?.text ?? "null") : null;
    if (includeProducts && !Array.isArray(products)) throw new Error("Не удалось прочитать список продукции на GitHub.");
    return { oid: commit.oid, entries: readEdits(JSON.parse(text)), products };
  }

  return {
    getState,
    async publish(baseline, changes, assets, galleryPhotos = new Map()) {
      const current = await getState(galleryPhotos.size > 0);
      const entries = mergeEdits(current.entries, baseline, changes);
      const additions = [];
      function addJson(path, data) {
        const json = `${JSON.stringify(data, null, 2)}\n`;
        additions.push({ path, contents: encode(new TextEncoder().encode(json)) });
      }
      if (changes.size) addJson(editsFile, { version: 1, entries: Object.fromEntries(entries) });
      const uploads = new Set([...changes.values()].filter(Boolean).map(({ value }) => value));

      if (galleryPhotos.size) {
        for (const [path, { slug, image, title }] of galleryPhotos) {
          const product = current.products.find((item) => item.slug === slug);
          if (!product) throw new Error(`Карточка продукции «${slug}» больше не найдена на GitHub.`);
          if (!assets.has(path)) throw new Error("Фотография недоступна. Выберите её ещё раз.");
          product.gallery ??= [];
          if (!product.gallery.some((item) => item.image === image)) product.gallery.push({ title, image });
          uploads.add(path);
        }
        addJson(productsFile, current.products);
      }

      let totalBytes = 0;
      for (const path of uploads) {
        const asset = assets.get(path);
        if (!asset) continue;
        totalBytes += asset.bytes.length;
        if (totalBytes > 16 * 1024 * 1024) throw new Error("Размер фотографий в одной публикации превышает 16 МБ.");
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
