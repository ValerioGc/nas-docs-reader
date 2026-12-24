import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { MAX_SCALE, MIN_SCALE, usePdfViewer, type Viewer } from '@/composables/usePdfViewer';
import { fakePdf } from '@tests/helpers/pdf';
import { touches } from '@tests/helpers/pdfjs';
import { FindState, viewers, type PDFViewer } from '@tests/helpers/pdfViewer';

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => import('@tests/helpers/pdfjs'));
vi.mock('pdfjs-dist/legacy/web/pdf_viewer.mjs', () => import('@tests/helpers/pdfViewer'));

const pdf = fakePdf({ pages: 5 });
let resize = () => {};
let wrapper: VueWrapper;
let found: Viewer;
let viewer: PDFViewer;
let width = 800;

beforeEach(() => {
  width = 800;
  window.ResizeObserver = class {
    constructor(callback: () => void) {
      resize = callback;
    }

    observe() {}

    unobserve() {}

    disconnect() {}
  } as never;
  wrapper = mount(
    defineComponent({
      setup() {
        const container = ref<HTMLDivElement | null>(null);
        found = usePdfViewer(pdf, container);
        return () => h('div', { ref: container });
      },
    }),
  );
  Object.defineProperty(wrapper.element, 'clientWidth', { get: () => width });
  wrapper.element.getBoundingClientRect = () => ({ left: 100, top: 50 }) as DOMRect;
  viewer = viewers.at(-1) as PDFViewer;
});
afterEach(() => wrapper.unmount());

const send = (name: string, event: Record<string, unknown> = {}) =>
  viewer.eventBus.dispatch(name, event);
const searches = () => viewer.eventBus.sent.filter(([name]) => name.startsWith('find'));

it('shows the document and lets it go at the end', () => {
  expect(viewer.setDocument).toHaveBeenCalledWith(pdf);
  wrapper.unmount();
  expect(viewer.setDocument).toHaveBeenLastCalledWith(null);
  expect(viewer.linkService.setDocument).toHaveBeenLastCalledWith(null);
});

it('goes only to the pages of the document', () => {
  found.goTo(4);
  expect(found.page.value).toBe(4);
  found.goTo(0);
  found.goTo(6);
  expect(found.page.value).toBe(4);
});

it('follows the window until a zoom is chosen', () => {
  send('pagesinit');
  expect(found.fit.value).toBe('auto');
  found.setZoom('page-fit');
  resize();
  expect(found.fit.value).toBe('page-fit');
  expect(viewer.update).toHaveBeenCalledTimes(1);
  found.setZoom('1.5');
  resize();
  expect([found.fit.value, found.scale.value]).toEqual([null, 1.5]);
  width = 0;
  resize();
  expect(viewer.update).toHaveBeenCalledTimes(2);
});

it('keeps the zoom between its limits', () => {
  found.zoomBy({ steps: 1 });
  expect(found.scale.value).toBeCloseTo(1.1);
  found.zoomBy({ scaleFactor: 100 });
  expect(found.scale.value).toBe(MAX_SCALE);
  found.zoomBy({ steps: 1 });
  expect(viewer.updateScale).toHaveBeenCalledTimes(2);
  found.zoomBy({ scaleFactor: 0.001 });
  expect(found.scale.value).toBe(MIN_SCALE);
  found.zoomBy({ steps: -1 });
  expect(viewer.updateScale).toHaveBeenCalledTimes(3);
});

it('zooms around the pointer with the wheel and the fingers', () => {
  const wheel = (init: WheelEventInit) => {
    const event = new WheelEvent('wheel', { cancelable: true, ...init });
    wrapper.element.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(wheel({ deltaY: 1 })).toBe(false);
  expect(wheel({ deltaY: -1, ctrlKey: true, clientX: 300, clientY: 250 })).toBe(true);
  expect(viewer.updateScale).toHaveBeenLastCalledWith(
    expect.objectContaining({ steps: 1, origin: [200, 200] }),
  );
  wheel({ deltaY: 1, metaKey: true });
  expect(viewer.updateScale).toHaveBeenLastCalledWith(expect.objectContaining({ steps: -1 }));

  touches.at(-1)?.onPinching([150, 100], 100, 120, 3, 4);
  expect(viewer.updateScale).toHaveBeenLastCalledWith(
    expect.objectContaining({ scaleFactor: 1.2, origin: [50, 50], pan: [3, 4] }),
  );
  touches.at(-1)?.onPanning(5, 6);
  expect(viewer.panBy).toHaveBeenCalledWith(5, 6);
});

it('follows the entries that lead inside the document', () => {
  const entry = { title: 'a', url: null, open: false, entries: [] };
  found.follow({ ...entry, target: null });
  expect(viewer.linkService.goToDestination).not.toHaveBeenCalled();
  found.follow({ ...entry, target: 'name' });
  expect(viewer.linkService.goToDestination).toHaveBeenCalledWith('name');
});

it('searches the document and goes through the results', () => {
  found.find('boiler');
  send('updatefindcontrolstate', {
    state: FindState.PENDING,
    matchesCount: { current: 0, total: 0 },
  });
  expect(found.search.value.state).toBe('searching');
  send('updatefindcontrolstate', {
    state: FindState.FOUND,
    matchesCount: { current: 1, total: 1 },
  });
  send('updatefindmatchescount', { matchesCount: { current: 1, total: 9 } });
  expect(found.search.value).toEqual({ state: 'found', current: 1, total: 9 });
  found.find('boiler', true);
  expect(searches().map(([, event]) => [event.type, event.findPrevious])).toEqual([
    ['', false],
    ['again', true],
  ]);
  send('updatefindcontrolstate', {
    state: FindState.NOT_FOUND,
    matchesCount: { current: 0, total: 0 },
  });
  expect(found.search.value.state).toBe('none');
});

it('forgets a search that is over', () => {
  found.find('boiler');
  found.find('');
  expect(searches().at(-1)?.[0]).toBe('findbarclose');
  send('updatefindmatchescount', { matchesCount: { current: 1, total: 9 } });
  send('updatefindcontrolstate', {
    state: FindState.FOUND,
    matchesCount: { current: 1, total: 9 },
  });
  expect(found.search.value).toEqual({ state: 'idle', current: 0, total: 0 });
});
