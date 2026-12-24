import { onBeforeUnmount, ref } from 'vue';
import { drawPage, type Pdf } from '@/services/pdf';

/** Dots per inch of a printed page, against the 72 points of a PDF. */
const DPI = 150;
const POINTS = 72;
/** Quality of the pictures. On a scan, the lossless ones weigh seven times as much. */
const QUALITY = 0.92;

/**
 * Waits for a picture without decoding it. The browser decodes the pages one by one as it prints
 * them, while a decoded page takes about 9 MB until the end.
 */
function loaded(picture: HTMLImageElement, address: string): Promise<void> {
  return new Promise((resolve, reject) => {
    picture.onload = () => resolve();
    picture.onerror = () => reject(new Error('The page could not be read'));
    picture.src = address;
  });
}

/** Prints some pages as pictures, since no browser prints a document shown by a page. */
export function usePrint(pdf: Pdf) {
  /** Pages ready so far, `null` when nothing is being printed. */
  const ready = ref<number | null>(null);
  const failed = ref(false);

  let sheet: HTMLElement | null = null;
  let addresses: string[] = [];
  let running: AbortController | null = null;

  function clear() {
    addresses.forEach((address) => URL.revokeObjectURL(address));
    addresses = [];
    sheet?.remove();
    sheet = null;
  }

  function stop() {
    running?.abort();
    running = null;
    ready.value = null;
    clear();
  }

  async function pictureOf(number: number, signal: AbortSignal): Promise<HTMLImageElement> {
    const page = await pdf.getPage(number);
    const canvas = document.createElement('canvas');
    const width = (page.getViewport({ scale: 1 }).width * DPI) / POINTS;
    await drawPage(pdf, number, canvas, { width, print: true, signal });
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', QUALITY),
    );
    // Frees the memory of the page at once, instead of with the next collection.
    canvas.width = 0;
    signal.throwIfAborted();
    if (!blob) {
      throw new Error('The page could not be drawn');
    }
    const address = URL.createObjectURL(blob);
    addresses.push(address);
    const picture = new Image();
    await loaded(picture, address);
    return picture;
  }

  async function sheetFor(first: number): Promise<HTMLElement> {
    const { width, height } = (await pdf.getPage(first)).getViewport({ scale: 1 });
    const style = document.createElement('style');
    style.textContent = `@page { size: ${width}pt ${height}pt; margin: 0; }`;
    const element = document.createElement('div');
    element.className = 'print_sheet';
    element.append(style);
    return element;
  }

  /**
   * Tells whether the print dialog of the browser was opened. The pages stay until `stop`, because
   * a phone still reads them after this call.
   */
  async function print(first: number, last: number): Promise<boolean> {
    stop();
    const work = new AbortController();
    running = work;
    failed.value = false;
    ready.value = 0;
    try {
      const pages = await sheetFor(first);
      for (let number = first; number <= last; number += 1) {
        const picture = await pictureOf(number, work.signal);
        work.signal.throwIfAborted();
        pages.append(picture);
        ready.value += 1;
      }
      sheet = pages;
      document.body.append(pages);
      ready.value = null;
      window.print();
      return true;
    } catch {
      if (!work.signal.aborted) {
        failed.value = true;
        stop();
      }
      return false;
    }
  }

  onBeforeUnmount(stop);

  return { ready, failed, print, stop };
}
