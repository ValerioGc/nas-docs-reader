import { storedDocument } from '@valeriogc/nas-base-app';
import type { RecentDocument } from '@/types/documents';
import { isPdfPath } from '@/utils/paths';

const MAX_RECENT = 10;

export function parseRecent(saved: unknown): RecentDocument[] {
  return (Array.isArray(saved) ? (saved as Partial<RecentDocument>[]) : [])
    .filter(
      (item): item is RecentDocument =>
        isPdfPath(item?.path) && Number.isFinite(new Date(item.openedAt ?? Number.NaN).getTime()),
    )
    .map(({ path, openedAt }) => ({ path, openedAt }))
    .slice(0, MAX_RECENT);
}

const stored = storedDocument('recent', { parse: parseRecent });

/** Documents opened last, kept by the backend and shared by every device. */
export function useRecent() {
  const loaded = stored.load();

  /** Puts a document first, once what is saved is known. */
  async function remember(path: string) {
    await loaded;
    stored.value.value = [
      { path, openedAt: Date.now() },
      ...stored.value.value.filter((item) => item.path !== path),
    ].slice(0, MAX_RECENT);
  }

  function forget(path: string) {
    stored.value.value = stored.value.value.filter((item) => item.path !== path);
  }

  function clear() {
    stored.value.value = [];
  }

  return { recent: stored.value, remember, forget, clear };
}
