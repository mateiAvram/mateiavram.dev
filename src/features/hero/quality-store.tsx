"use client";

import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DEFAULT_QUALITY, isQualityName, type QualityName } from "./quality";

const STORAGE_KEY = "hero-quality";

/** Holds the chosen quality level for one page: read from `?q=`, else storage, else the default. */
interface QualityStore {
  get: () => QualityName;
  set: (quality: QualityName) => void;
  subscribe: (listener: () => void) => () => void;
}

/** Reads a saved level; storage can be unavailable (e.g. blocked by privacy settings), then there is none. */
function readSaved(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Saves a level; if storage is unavailable the choice simply lasts until the page is closed. */
function save(quality: QualityName): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, quality);
  } catch {
    // Nothing to do: the in-memory choice still applies.
  }
}

/** Creates the store; it reads the browser only when first asked, so it is safe to create during prerendering. */
function createQualityStore(): QualityStore {
  let current: QualityName | null = null;
  const listeners = new Set<() => void>();
  const initial = (): QualityName => {
    const fromUrl = new URLSearchParams(window.location.search).get("q");
    if (isQualityName(fromUrl)) return fromUrl;
    const saved = readSaved();
    return isQualityName(saved) ? saved : DEFAULT_QUALITY;
  };
  return {
    get: () => (current ??= initial()),
    set: (quality) => {
      current = quality;
      save(quality);
      listeners.forEach((listener) => {
        listener();
      });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const QualityContext = createContext<QualityStore | null>(null);

/** Shares one quality choice between the control and the scene. */
export function QualityProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createQualityStore);
  return <QualityContext value={store}>{children}</QualityContext>;
}

/** The current quality level and a setter; must be used inside QualityProvider. */
export function useQuality(): readonly [
  QualityName,
  (quality: QualityName) => void,
] {
  const store = useContext(QualityContext);
  if (store === null)
    throw new Error("useQuality must be used inside QualityProvider");
  const quality = useSyncExternalStore(
    store.subscribe,
    store.get,
    () => DEFAULT_QUALITY,
  );
  return [quality, store.set];
}
