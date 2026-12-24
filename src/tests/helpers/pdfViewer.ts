/** Stands in for `pdfjs-dist/legacy/web/pdf_viewer.mjs`, which needs a real layout. */
import { vi } from 'vitest';

export const FindState = { FOUND: 0, NOT_FOUND: 1, WRAPPED: 2, PENDING: 3 };
export const LinkTarget = { BLANK: 2 };

type Listener = (event: never) => void;

export class EventBus {
  readonly listeners = new Map<string, Listener[]>();

  readonly sent: [string, Record<string, unknown>][] = [];

  on(name: string, listener: Listener) {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]);
  }

  dispatch(name: string, event: Record<string, unknown> = {}) {
    this.sent.push([name, event]);
    this.listeners.get(name)?.forEach((listener) => listener(event as never));
  }
}

export class PDFFindController {}

export class PDFLinkService {
  setViewer = vi.fn();

  setDocument = vi.fn();

  goToDestination = vi.fn();
}

/** Viewers made so far, the last one being the one on screen. */
export const viewers: PDFViewer[] = [];

export class PDFViewer {
  readonly eventBus: EventBus;

  readonly linkService: PDFLinkService;

  setDocument = vi.fn();

  update = vi.fn();

  panBy = vi.fn();

  private page = 1;

  private zoom = 1;

  constructor(options: { eventBus: EventBus; linkService: PDFLinkService }) {
    this.eventBus = options.eventBus;
    this.linkService = options.linkService;
    viewers.push(this);
  }

  updateScale = vi.fn(({ steps, scaleFactor }: { steps: number; scaleFactor: number }) => {
    this.currentScale = this.zoom * (steps ? 1 + steps / 10 : scaleFactor);
  });

  get currentPageNumber() {
    return this.page;
  }

  set currentPageNumber(pageNumber: number) {
    this.page = pageNumber;
    this.eventBus.dispatch('pagechanging', { pageNumber });
  }

  get currentScale() {
    return this.zoom;
  }

  set currentScale(scale: number) {
    this.zoom = scale;
    this.eventBus.dispatch('scalechanging', { scale });
  }

  set currentScaleValue(value: string) {
    const scale = Number(value);
    if (scale > 0) {
      this.currentScale = scale;
    } else {
      this.eventBus.dispatch('scalechanging', { scale: this.zoom, presetValue: value });
    }
  }
}
