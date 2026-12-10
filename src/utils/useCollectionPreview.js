import { useEffect, useState } from "react";

const empty = [];

export function useCollectionPreview(collection) {
  const [preview, setPreview] = useState(empty);

  useEffect(() => {
    const update = () => setPreview(window.sibelCollectionPreview?.[collection] ?? empty);
    window.addEventListener("sibel-collection-preview", update);
    update();
    return () => window.removeEventListener("sibel-collection-preview", update);
  }, [collection]);

  return preview;
}
