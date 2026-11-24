import { lazy } from "react";

export function isDynamicImportError(error) {
  const message = String(error?.message || error || "").toLowerCase();
  return (
    message.includes("failed to fetch dynamically imported module") ||
    message.includes("failed to load dynamically imported module") ||
    message.includes("importing a module script failed") ||
    message.includes("error loading dynamically imported module") ||
    message.includes("unable to preload css") ||
    message.includes("chunkloaderror")
  );
}

export function lazyWithRetry(importer, name) {
  return lazy(async () => {
    try {
      const moduleObject = await importer();
      if (
        !moduleObject ||
        typeof moduleObject !== "object" ||
        !("default" in moduleObject) ||
        !moduleObject.default
      ) {
        throw new Error(`Failed to load dynamically imported module: ${name}`);
      }
      return moduleObject;
    } catch (error) {
      if (isDynamicImportError(error) && typeof window !== "undefined") {
        const storageKey = `schoolSmisChunkReload:${name}`;
        const lastReload = Number(
          window.sessionStorage.getItem(storageKey) || 0,
        );
        if (!Number.isFinite(lastReload) || Date.now() - lastReload > 15_000) {
          window.sessionStorage.setItem(storageKey, String(Date.now()));
          window.location.reload();
          return new Promise(() => {});
        }
      }
      throw error;
    }
  });
}
