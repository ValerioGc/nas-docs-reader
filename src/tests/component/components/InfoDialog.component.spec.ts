import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import InfoDialog from '@/components/dialogs/InfoDialog.vue';
import { byId, exists, mountInPage } from '@tests/component/helpers/mount';
import { fakePdf } from '@tests/helpers/pdf';

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => import('@tests/helpers/pdfjs'));

let wrapper: VueWrapper;
afterEach(() => wrapper.unmount());

it('shows what a protected document says about itself', async () => {
  const info = { EncryptFilterName: 'Standard', Title: 'Guide', CreationDate: 'D:2024' };
  const pdf = fakePdf({ info, contentLength: 2048, permissions: new Set([0x04]) });
  wrapper = mountInPage(InfoDialog, { pdf, path: '/disk/docs/guide.pdf' });
  await flushPromises();
  const shown = byId('document_info').textContent;
  for (const text of ['guide.pdf', 'docs', '2,0 KB', 'Guide', '2024', 'Attiva']) {
    expect(shown).toContain(text);
  }
  expect(shown).not.toContain('Autore');
  const permissions = byId('document_permissions').textContent;
  expect(permissions).toContain('StampaConsentito');
  expect(permissions).toContain('ModificaNon consentito');
});

it('tells when the information cannot be read', async () => {
  const pdf = fakePdf();
  vi.mocked(pdf.getMetadata).mockRejectedValue(new Error('broken'));
  wrapper = mountInPage(InfoDialog, { pdf, path: '/disk/a.pdf' });
  await flushPromises();
  expect(exists('document_info')).toBe(false);
  expect(document.querySelector('[role="alert"]')).not.toBeNull();
});
