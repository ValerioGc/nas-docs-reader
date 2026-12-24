import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { useDocument } from '@/composables/useDocument';
import { fakePdf } from '@tests/helpers/pdf';
import { InvalidPDFException, tasks } from '@tests/helpers/pdfjs';

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => import('@tests/helpers/pdfjs'));
const pickPdf = vi.hoisted(() => vi.fn());
vi.mock('@/services/nasShell', () => ({ pickPdf }));

const onOpened = vi.fn();
let close = () => {};

beforeEach(() => {
  tasks.length = 0;
  onOpened.mockReset();
  pickPdf.mockReset();
});
afterEach(() => {
  close();
  window.history.replaceState(null, '', '/');
});

function start() {
  let found!: ReturnType<typeof useDocument>;
  const wrapper = mount(
    defineComponent({
      setup() {
        found = useDocument(onOpened);
        return () => null;
      },
    }),
  );
  close = () => wrapper.unmount();
  return found;
}

/** Waits for the document to be asked for, then answers. */
async function answer(index: number, pdf = fakePdf()) {
  await vi.waitFor(() => expect(tasks[index]).toBeDefined());
  tasks[index]?.resolve(pdf);
  await flushPromises();
  return pdf;
}

it('opens the document of the address', async () => {
  window.history.replaceState(null, '', '?path=/disk/a.pdf');
  const { path, pdf, loading } = start();
  expect(loading.value).toBe(true);
  const read = await answer(0);
  expect(pdf.value).toBe(read);
  expect([path.value, loading.value]).toEqual(['/disk/a.pdf', false]);
  expect(onOpened).toHaveBeenCalledWith('/disk/a.pdf');
});

it('replaces the document only when the next one can be read', async () => {
  const { path, error, choose } = start();
  pickPdf.mockResolvedValueOnce('/disk/a.pdf');
  void choose();
  await answer(0);

  pickPdf.mockResolvedValueOnce('/disk/broken.pdf');
  void choose();
  await vi.waitFor(() => expect(tasks[1]).toBeDefined());
  tasks[1]?.reject(new InvalidPDFException());
  await flushPromises();
  expect([path.value, error.value]).toEqual(['/disk/a.pdf', 'invalid']);
  expect(tasks[0]?.destroyed).toBe(false);

  pickPdf.mockResolvedValueOnce('/disk/b.pdf');
  void choose();
  await answer(2);
  expect([path.value, error.value]).toEqual(['/disk/b.pdf', null]);
  expect(tasks[0]?.destroyed).toBe(true);
  expect(pickPdf.mock.calls).toEqual([[undefined], ['/disk'], ['/disk']]);
});

it('changes nothing when the choice is cancelled or not available', async () => {
  const { error, choose } = start();
  pickPdf.mockResolvedValueOnce(null);
  await choose();
  expect(error.value).toBeNull();
  pickPdf.mockRejectedValueOnce(new Error('unavailable'));
  await choose();
  expect(error.value).toBe('picker');
  expect(tasks).toHaveLength(0);
});

it('refuses a file of another kind without asking for it', async () => {
  const { error, open } = start();
  await open('/disk/a.txt');
  expect(error.value).toBe('not_pdf');
  expect(tasks).toHaveLength(0);
});

it('asks for the password and gives up when it is cancelled', async () => {
  const { path, error, password, loading, open, unlock, cancel } = start();
  void open('/disk/a.pdf');
  await vi.waitFor(() => expect(tasks[0]).toBeDefined());
  tasks[0]?.ask(1);
  expect(password.value).toEqual({ wrong: false });
  unlock('no');
  tasks[0]?.ask(2);
  expect(password.value).toEqual({ wrong: true });
  expect(tasks[0]?.passwords).toEqual(['no']);

  cancel();
  await flushPromises();
  expect(tasks[0]?.destroyed).toBe(true);
  expect([password.value, loading.value, error.value, path.value]).toEqual([
    null,
    false,
    null,
    null,
  ]);
});

it('drops the answer to a request replaced by another', async () => {
  const { path, open } = start();
  void open('/disk/a.pdf');
  await vi.waitFor(() => expect(tasks[0]).toBeDefined());
  void open('/disk/b.pdf');
  await answer(1);
  expect(path.value).toBe('/disk/b.pdf');
  expect(tasks[0]?.destroyed).toBe(true);
  void open('/disk/c.pdf');
  void open('/disk/d.pdf');
  await answer(2);
  expect(path.value).toBe('/disk/d.pdf');
});

it('closes the document', async () => {
  const { path, pdf, open, close: closeDocument } = start();
  void open('/disk/a.pdf');
  await answer(0);
  closeDocument();
  await flushPromises();
  expect([path.value, pdf.value]).toEqual([null, null]);
  expect(tasks[0]?.destroyed).toBe(true);
});
