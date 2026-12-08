import { editsFile, readEdits } from "../visual-content.js";

const repositoryName = "Tserr02/sibel";
const branch = "main";

const stateQuery = `query EditorState($path: String!) {
  repository(owner: "Tserr02", name: "sibel") {
    viewerPermission
    ref(qualifiedName: "refs/heads/main") {
      target {
        oid
        ... on Commit { file(path: $path) { object { ... on Blob { text } } } }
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

  async function getState() {
    const { repository } = await graphQL(stateQuery, { path: editsFile });
    if (!repository || !["ADMIN", "MAINTAIN", "WRITE"].includes(repository.viewerPermission)) {
      throw new Error("У аккаунта нет доступа на запись в Tserr02/sibel.");
    }
    const commit = repository.ref?.target;
    const text = commit?.file?.object?.text;
    if (!commit?.oid || typeof text !== "string") {
      throw new Error("GitHub не вернул файл правок. Проверьте доступ токена к содержимому Tserr02/sibel.");
    }
    return { oid: commit.oid, entries: readEdits(JSON.parse(text)) };
  }

  return {
    getState,
    async publish(baseline, changes, assets) {
      const current = await getState();
      const entries = mergeEdits(current.entries, baseline, changes);
      const json = JSON.stringify({ version: 1, entries: Object.fromEntries(entries) }, null, 2);
      const additions = [{ path: editsFile, contents: encode(new TextEncoder().encode(`${json}\n`)) }];
      const uploads = new Set([...changes.values()].filter(Boolean).map(({ value }) => value));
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
