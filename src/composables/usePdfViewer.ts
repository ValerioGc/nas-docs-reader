import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';
import { TouchManager } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  EventBus,
  FindState,
  LinkTarget,
  PDFFindController,
  PDFLinkService,
  PDFViewer,
} from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import type { Pdf } from '@/services/pdf';
import type { OutlineEntry, SearchResult } from '@/types/documents';

export const MIN_SCALE = 0.25;
export const MAX_SCALE = 4;

/** Time without a new zoom step after which the pages are drawn again at full detail. */
const DRAWING_DELAY = 400;

/** Annotations are drawn with their links, while the fields of a form cannot be filled in. */
const ANNOTATIONS_WITHOUT_FORMS = 1;

const NO_SEARCH: SearchResult = { state: 'idle', current: 0, total: 0 };

interface Zoom {
  steps?: number;
  scaleFactor?: number;
  origin?: number[];
  /** Movement of the fingers while they change the zoom. */
  pan?: number[];
}

interface Matches {
  current: number;
  total: number;
}

/** The pages of a document in a scrolling element, with zoom, search and links. */
export function usePdfViewer(pdf: Pdf, container: Ref<HTMLDivElement | null>) {
  const page = ref(1);
  const scale = ref(1);
  /** Zoom that follows the window, such as `auto`, or `null` for a fixed one. */
  const fit = ref<string | null>('auto');
  const search = ref<SearchResult>({ ...NO_SEARCH });

  const ending = new AbortController();
  const { signal } = ending;
  let viewer: PDFViewer | null = null;
  let links: PDFLinkService | null = null;
  let bus: EventBus | null = null;
  let touches: TouchManager | null = null;
  let searched = '';

  function setZoom(value: string) {
    if (viewer) {
      viewer.currentScaleValue = value;
    }
  }

  /** Changes the zoom around `origin`, a point of the window that stays under the pointer. */
  function zoomBy({ steps = 0, scaleFactor = 1, origin, pan }: Zoom) {
    const growing = steps > 0 || scaleFactor > 1;
    if (!viewer || (growing ? scale.value >= MAX_SCALE : scale.value <= MIN_SCALE)) {
      return;
    }
    // PDF.js expects the point as if the pages started where their positioned ancestor does.
    const { left = 0, top = 0 } = container.value?.getBoundingClientRect() ?? {};
    viewer.updateScale({
      steps,
      scaleFactor,
      origin: origin && [origin[0] - left, origin[1] - top],
      pan,
      drawingDelay: DRAWING_DELAY,
    });
    if (scale.value > MAX_SCALE || scale.value < MIN_SCALE) {
      viewer.currentScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale.value));
    }
  }

  function goTo(number: number) {
    if (viewer && number >= 1 && number <= pdf.numPages) {
      viewer.currentPageNumber = number;
    }
  }

  function follow({ target }: OutlineEntry) {
    if (target) {
      void links?.goToDestination(target);
    }
  }

  /** Looks for a text, or goes to the next place of the one just looked for. */
  function find(query: string, backwards = false) {
    if (!query) {
      endSearch();
      return;
    }
    bus?.dispatch('find', {
      source: null,
      type: query === searched ? 'again' : '',
      query,
      caseSensitive: false,
      entireWord: false,
      highlightAll: true,
      findPrevious: backwards,
      matchDiacritics: false,
    });
    searched = query;
  }

  function endSearch() {
    searched = '';
    search.value = { ...NO_SEARCH };
    bus?.dispatch('findbarclose', { source: null });
  }

  function showMatches({ current, total }: Matches) {
    search.value = { ...search.value, current, total };
  }

  function listen(events: EventBus) {
    events.on('pagesinit', () => setZoom('auto'));
    events.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
      page.value = pageNumber;
    });
    events.on('scalechanging', (change: { scale: number; presetValue?: string }) => {
      scale.value = change.scale;
      fit.value = change.presetValue ?? null;
    });
    events.on('updatefindmatchescount', ({ matchesCount }: { matchesCount: Matches }) => {
      if (searched) {
        showMatches(matchesCount);
      }
    });
    events.on(
      'updatefindcontrolstate',
      ({ state, matchesCount }: { state: number; matchesCount: Matches }) => {
        if (!searched) {
          return;
        }
        showMatches(matchesCount);
        if (state === FindState.PENDING) {
          search.value.state = 'searching';
        } else {
          search.value.state = state === FindState.NOT_FOUND ? 'none' : 'found';
        }
      },
    );
  }

  function listenToGestures(element: HTMLDivElement) {
    element.addEventListener(
      'wheel',
      (event) => {
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          zoomBy({ steps: event.deltaY < 0 ? 1 : -1, origin: [event.clientX, event.clientY] });
        }
      },
      { passive: false, signal },
    );
    touches = new TouchManager({
      container: element,
      signal,
      onPinching: (origin: number[], before: number, now: number, x: number, y: number) =>
        zoomBy({ scaleFactor: now / before, origin, pan: [x, y] }),
      onPanning: (x: number, y: number) => viewer?.panBy(x, y),
    });
  }

  const resizing = new ResizeObserver(() => {
    // Hidden, as while printing, there is no size to fit the pages to.
    if (!container.value?.clientWidth) {
      return;
    }
    if (fit.value) {
      setZoom(fit.value);
    }
    viewer?.update();
  });

  onMounted(() => {
    const element = container.value;
    if (!element) {
      return;
    }
    // The keys scroll the pages only when these can have the focus.
    element.tabIndex = 0;
    bus = new EventBus();
    listen(bus);
    links = new PDFLinkService({
      eventBus: bus,
      externalLinkTarget: LinkTarget.BLANK,
      externalLinkRel: 'noopener noreferrer',
      ignoreDestinationZoom: true,
    });
    const finder = new PDFFindController({ linkService: links, eventBus: bus });
    viewer = new PDFViewer({
      container: element,
      eventBus: bus,
      linkService: links,
      findController: finder,
      annotationMode: ANNOTATIONS_WITHOUT_FORMS,
      enableSelectionRendering: false,
      removePageBorders: true,
      abortSignal: signal,
    } as ConstructorParameters<typeof PDFViewer>[0]);
    links.setViewer(viewer);
    viewer.setDocument(pdf);
    links.setDocument(pdf);
    listenToGestures(element);
    resizing.observe(element);
  });

  onBeforeUnmount(() => {
    resizing.disconnect();
    touches?.destroy();
    ending.abort();
    // PDF.js accepts no document to let go of the present one, unlike its types.
    (viewer?.setDocument as ((none: null) => void) | undefined)?.call(viewer, null);
    links?.setDocument(null);
  });

  return { page, scale, fit, search, setZoom, zoomBy, goTo, follow, find, endSearch };
}

export type Viewer = ReturnType<typeof usePdfViewer>;
