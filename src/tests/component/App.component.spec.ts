import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '@/App.vue';
import {
  byId,
  click,
  exists,
  mountInPage,
  press,
  submit,
  type,
} from '@tests/component/helpers/mount';
import { setMobile } from '@tests/component/helpers/viewport';
import { fakePdf } from '@tests/helpers/pdf';
import { InvalidPDFException, tasks } from '@tests/helpers/pdfjs';
import { viewers } from '@tests/helpers/pdfViewer';

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => import('@tests/helpers/pdfjs'));
vi.mock('pdfjs-dist/legacy/web/pdf_viewer.mjs', () => import('@tests/helpers/pdfViewer'));
const pickPdf = vi.hoisted(() => vi.fn());
vi.mock('@/services/nasShell', () => ({ pickPdf }));

const outline = [
  {
    title: 'Heating',
    dest: 'heating',
    url: null,
    count: 0,
    items: [{ title: 'Boiler', dest: 'boiler', url: null, items: [] }],
  },
  { title: 'Site', dest: null, url: 'https://example.org/', items: [] },
];
let wrapper: VueWrapper;

beforeEach(() => {
  tasks.length = 0;
  localStorage.clear();
  pickPdf.mockReset().mockResolvedValue('/disk/docs/guide.pdf');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('[]')),
  );
});
afterEach(() => wrapper.unmount());

async function openDocument(pdf = fakePdf({ outline, pages: 5 })) {
  wrapper = mountInPage(App);
  await flushPromises();
  await click('open_document');
  await vi.waitFor(() => expect(tasks[0]).toBeDefined());
  tasks[0]?.resolve(pdf);
  await vi.waitFor(() => byId('pages'));
  await flushPromises();
  return pdf;
}

const shownPage = () => (byId('page') as HTMLInputElement).value;

it('opens a document, remembers it and closes it', async () => {
  await openDocument();
  expect(wrapper.find('h1').text()).toBe('guide.pdf');
  expect(byId('page_count').textContent).toBe('/ 5');
  await click('close');
  expect(byId('recent_document').textContent).toContain('guide.pdf');
  await click('forget_recent');
  expect(exists('recent_document')).toBe(false);
});

it('opens a recent document and clears the list', async () => {
  await openDocument();
  await click('close');
  await click('open_recent');
  await vi.waitFor(() => expect(tasks[1]).toBeDefined());
  expect(exists('loading')).toBe(true);
  tasks[1]?.reject(new InvalidPDFException());
  await flushPromises();
  expect(byId('open_error').textContent).toContain('danneggiato');
  await click('clear_recent');
  expect(exists('recent_document')).toBe(false);
});

it('asks for the password of a protected document', async () => {
  wrapper = mountInPage(App);
  press('o', { ctrlKey: true });
  await vi.waitFor(() => expect(tasks[0]).toBeDefined());
  tasks[0]?.ask(1);
  await flushPromises();
  expect(exists('password_error')).toBe(false);
  expect(document.activeElement).toBe(byId('password'));
  expect((byId('unlock') as HTMLButtonElement).disabled).toBe(true);
  await submit('unlock');
  await type('password', 'secret');
  await submit('unlock');
  tasks[0]?.ask(2);
  await flushPromises();
  expect(exists('password_error')).toBe(true);
  expect(tasks[0]?.passwords).toEqual(['secret']);
  document.querySelector<HTMLElement>('.password_modal .app_button')?.click();
  await flushPromises();
  expect(exists('password')).toBe(false);
  expect(exists('home')).toBe(true);
});

it('moves through the pages with buttons, field, thumbnails and keys', async () => {
  await openDocument();
  await click('next_page');
  expect(shownPage()).toBe('2');
  await click('previous_page');
  expect(shownPage()).toBe('1');

  const field = byId('page') as HTMLInputElement;
  const write = async (text: string) => {
    field.dispatchEvent(new Event('focus'));
    await type('page', text);
    field.dispatchEvent(new Event('change'));
    await flushPromises();
  };
  await write('4');
  expect(viewers.at(-1)?.currentPageNumber).toBe(4);
  await write('99');
  expect(field.value).toBe('4');
  await type('page', '3');
  press('Escape', {}, field);
  await flushPromises();
  expect(field.value).toBe('4');

  await click('thumbnail');
  expect(shownPage()).toBe('1');
  for (const [key, page] of [
    ['ArrowRight', '2'],
    ['ArrowLeft', '1'],
    ['End', '5'],
    ['Home', '1'],
  ]) {
    press(key ?? '');
    await flushPromises();
    expect(shownPage()).toBe(page);
  }
  press('ArrowRight', {}, field);
  press('ArrowRight', { altKey: true });
  press('x');
  await flushPromises();
  expect(shownPage()).toBe('1');
});

it('follows the table of contents', async () => {
  await openDocument();
  await click('tab_outline');
  expect(wrapper.text()).not.toContain('Boiler');
  await click('outline_toggle');
  expect(wrapper.find('a.outline_entry').attributes('href')).toBe('https://example.org/');
  wrapper.findAll('[data-testid="outline_entry"]')[1]?.element.dispatchEvent(new Event('click'));
  expect(viewers.at(-1)?.linkService.goToDestination).toHaveBeenCalledWith('boiler');
});

it('changes the zoom', async () => {
  await openDocument();
  const zoom = byId('zoom') as HTMLSelectElement;
  expect(zoom.value).toBe('auto');
  await click('zoom_in');
  expect(zoom.selectedOptions[0]?.textContent?.trim()).toBe('110%');
  zoom.value = '2';
  zoom.dispatchEvent(new Event('change'));
  await flushPromises();
  expect(viewers.at(-1)?.currentScale).toBe(2);
  await click('zoom_out');
  expect(viewers.at(-1)?.currentScale).toBeCloseTo(1.8);
  press('+', { ctrlKey: true });
  press('=', { ctrlKey: true });
  press('-', { metaKey: true });
  expect(viewers.at(-1)?.updateScale).toHaveBeenCalledTimes(5);
  press('0', { ctrlKey: true });
  await flushPromises();
  expect(zoom.value).toBe('auto');
});

it('searches the document', async () => {
  await openDocument();
  press('f', { ctrlKey: true });
  await flushPromises();
  const bus = viewers.at(-1)?.eventBus;
  const answer = async (state: number, current: number, total: number) => {
    bus?.dispatch('updatefindcontrolstate', { state, matchesCount: { current, total } });
    await flushPromises();
  };
  const last = () => bus?.sent.filter(([name]) => name === 'find').at(-1)?.[1];
  await type('search_field', 'boiler');
  await answer(0, 1, 3);
  expect(byId('search_status').textContent).toBe('1 di 3');
  await click('search_next');
  expect(last()).toMatchObject({ type: 'again', findPrevious: false });
  await click('search_previous');
  expect(last()).toMatchObject({ findPrevious: true });
  press('Enter', { shiftKey: true }, byId('search_field'));
  expect(last()).toMatchObject({ findPrevious: true });
  await answer(1, 0, 0);
  expect(byId('search_status').textContent).toBe('Nessun risultato');
  press('Escape', {}, byId('search_field'));
  await flushPromises();
  expect(exists('search_field')).toBe(false);
  await click('search');
  expect(exists('search_field')).toBe(true);
  await click('search');
  expect(exists('search_field')).toBe(false);
});

it('keeps the panel as it was left', async () => {
  await openDocument();
  await click('toggle_panel');
  expect(exists('panel')).toBe(false);
  wrapper.unmount();
  tasks.length = 0;
  await openDocument();
  expect(exists('panel')).toBe(false);
  await click('toggle_panel');
  expect(exists('panel')).toBe(true);
});

it('lays the panel over the pages of a phone', async () => {
  setMobile(true);
  await openDocument();
  expect(exists('panel')).toBe(false);
  await click('toggle_panel');
  await click('thumbnail');
  expect(exists('panel')).toBe(false);
  await click('toggle_panel');
  await click('tab_outline');
  await click('outline_entry');
  expect(exists('panel')).toBe(false);
  await click('toggle_panel');
  await click('panel_close');
  await click('toggle_panel');
  await click('panel_backdrop');
  expect(exists('panel')).toBe(false);
  await click('toggle_panel');
  press('Escape', {}, byId('panel'));
  await flushPromises();
  expect(exists('panel')).toBe(false);
  setMobile(false);
  await flushPromises();
  expect(exists('panel')).toBe(true);
});

it('shows a panel without tabs for a document without contents', async () => {
  setMobile(true);
  await openDocument(fakePdf());
  await click('toggle_panel');
  expect(exists('tab_outline')).toBe(false);
  expect(byId('panel').textContent).toContain('Pagine');
});

it('offers the other actions in the menu', async () => {
  const pdf = await openDocument();
  const saved = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await click('actions');
  await click('action_download');
  expect(saved).toHaveBeenCalledTimes(1);
  expect(exists('action_download')).toBe(false);

  await click('actions');
  await click('action_info');
  expect(byId('document_info').textContent).toContain('210 × 297 mm');
  expect(pdf.getMetadata).toHaveBeenCalledTimes(1);
  press('ArrowRight');
  expect(shownPage()).toBe('1');
  document.querySelector<HTMLElement>('dialog button')?.click();
  await flushPromises();
  expect(exists('document_info')).toBe(false);

  await click('actions');
  await click('action_print');
  expect(exists('print_from')).toBe(true);
  await click('print_cancel');
  press('p', { ctrlKey: true });
  await flushPromises();
  expect(exists('print_from')).toBe(true);
  await click('print_cancel');

  pickPdf.mockRejectedValueOnce(new Error('unavailable'));
  await click('actions');
  press('Escape', {}, byId('actions'));
  await flushPromises();
  expect(exists('action_open')).toBe(false);
  await click('actions');
  await click('action_open');
  expect(byId('open_error').textContent).toContain('Selezione dei file');
});
