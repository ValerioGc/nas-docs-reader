import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { pickPdf } from '@/services/nasShell';
import type { Opening, Pdf } from '@/services/pdf';
import type { DocumentError } from '@/types/documents';
import { folderOf, isPdfPath } from '@/utils/paths';

/** The document on screen, one at a time. Opening another replaces it once it can be read. */
export function useDocument(onOpened: (path: string) => void) {
  const path = ref<string | null>(null);
  const pdf = shallowRef<Pdf | null>(null);
  const loading = ref(false);
  const error = ref<DocumentError | null>(null);
  /** Set while the document waits for its password. */
  const password = ref<{ wrong: boolean } | null>(null);

  let shown: Opening | null = null;
  let pending: Opening | null = null;
  /** Changes with every request, so that a late answer to an old one is dropped. */
  let turn = 0;

  function stopPending() {
    turn += 1;
    void pending?.close();
    pending = null;
    password.value = null;
    loading.value = false;
  }

  /** Lets the reader leave the old document before closing it. */
  async function replace(next: Opening | null) {
    const old = shown;
    shown = next;
    await nextTick();
    await old?.close();
  }

  async function open(file: string) {
    stopPending();
    const asked = turn;
    error.value = null;
    if (!isPdfPath(file)) {
      error.value = 'not_pdf';
      return;
    }
    loading.value = true;
    let errorOf: (reason: unknown) => DocumentError = () => 'failed';
    try {
      const service = await import('@/services/pdf');
      errorOf = service.errorOf;
      if (asked !== turn) {
        return;
      }
      const next = service.openPdf(file, (wrong) => {
        password.value = { wrong };
      });
      pending = next;
      const read = await next.pdf;
      if (asked !== turn) {
        return;
      }
      pending = null;
      pdf.value = read;
      path.value = file;
      void replace(next);
      onOpened(file);
    } catch (reason) {
      if (asked === turn) {
        error.value = errorOf(reason);
      }
    }
    if (asked === turn) {
      stopPending();
    }
  }

  async function choose() {
    error.value = null;
    let file: string | null;
    try {
      file = await pickPdf(path.value ? folderOf(path.value) : undefined);
    } catch {
      error.value = 'picker';
      return;
    }
    if (file !== null) {
      await open(file);
    }
  }

  function unlock(text: string) {
    pending?.answer(text);
  }

  function close() {
    stopPending();
    error.value = null;
    pdf.value = null;
    path.value = null;
    void replace(null);
  }

  onMounted(() => {
    const linked = new URLSearchParams(window.location.search).get('path');
    if (linked !== null) {
      void open(linked);
    }
  });
  onBeforeUnmount(close);

  return { path, pdf, loading, error, password, choose, open, unlock, cancel: stopPending, close };
}
