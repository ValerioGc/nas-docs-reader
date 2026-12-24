import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { usePrint } from '@/composables/usePrint';
import type { Pdf } from '@/services/pdf';
import { fakePdf } from '@tests/helpers/pdf';

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => import('@tests/helpers/pdfjs'));

const print = vi.fn();
const revoke = vi.fn();
let blob: Blob | null;
let format: string | undefined;
/** What happens to a picture once it has an address. */
let outcome: 'load' | 'error';
let wrapper: VueWrapper;

beforeEach(() => {
  blob = new Blob(['page']);
  print.mockReset();
  revoke.mockReset();
  window.print = print;
  URL.createObjectURL = () => 'blob:page';
  URL.revokeObjectURL = revoke;
  outcome = 'load';
  vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (
    this: HTMLImageElement,
  ) {
    this.dispatchEvent(new Event(outcome));
  });
  HTMLCanvasElement.prototype.toBlob = (done, type) => {
    format = type;
    done(blob);
  };
});
afterEach(() => {
  wrapper.unmount();
  vi.restoreAllMocks();
});

function start(pdf: Pdf) {
  let found!: ReturnType<typeof usePrint>;
  wrapper = mount(
    defineComponent({
      setup() {
        found = usePrint(pdf);
        return () => null;
      },
    }),
  );
  return found;
}

const sheets = () => document.querySelectorAll('.print_sheet');

it('prints the chosen pages and keeps them until the end', async () => {
  const pdf = fakePdf();
  const { ready, print: printPages, stop } = start(pdf);
  const printed = printPages(2, 3);
  expect(ready.value).toBe(0);
  expect(await printed).toBe(true);
  expect(pdf.drawn).toEqual([2, 3]);
  expect(format).toBe('image/jpeg');
  expect(print).toHaveBeenCalledTimes(1);
  expect(ready.value).toBeNull();
  expect(sheets()).toHaveLength(1);
  expect(sheets()[0]?.querySelectorAll('img')).toHaveLength(2);
  expect(sheets()[0]?.querySelector('style')?.textContent).toContain('595pt 842pt');
  stop();
  expect(sheets()).toHaveLength(0);
  expect(revoke).toHaveBeenCalledTimes(2);
});

it('prints nothing when it is stopped', async () => {
  const { failed, ready, print: printPages, stop } = start(fakePdf());
  const printed = printPages(1, 3);
  stop();
  expect(await printed).toBe(false);
  expect([failed.value, ready.value]).toEqual([false, null]);
  expect(print).not.toHaveBeenCalled();
});

it.each(['drawn', 'read'])('tells when a page cannot be %s', async (step) => {
  blob = step === 'drawn' ? null : blob;
  outcome = 'error';
  const { failed, print: printPages } = start(fakePdf());
  expect(await printPages(1, 1)).toBe(false);
  expect(failed.value).toBe(true);
  expect(sheets()).toHaveLength(0);
});
