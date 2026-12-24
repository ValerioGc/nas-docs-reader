import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const GUIDE = '/disk/docs/guide.pdf';
const LOCKED = '/disk/docs/locked.pdf';

const fixture = (name: string) => readFileSync(new URL(`fixtures/${name}`, import.meta.url));
const FILES: Record<string, Buffer> = {
  [GUIDE]: fixture('guide.pdf'),
  [LOCKED]: fixture('locked.pdf'),
  '/disk/docs/broken.pdf': Buffer.from('not a document'),
};

/** Launcher page with the reader in its frame, a picker that answers at once, and File Manager. */
async function openInShell(page: Page, location = '', picked = GUIDE) {
  let recent: unknown = [];
  await page.route('**/api/documents/recent', async (route) => {
    if (route.request().method() === 'PUT') {
      recent = route.request().postDataJSON();
    }
    await route.fulfill({ json: recent });
  });
  await page.route('**/apps/nas-file-manager/api/downloads?*', (route) => {
    const path = new URL(route.request().url()).searchParams.get('path');
    const body = FILES[`/${path}`];
    return body
      ? route.fulfill({ body, contentType: 'application/octet-stream' })
      : route.fulfill({ status: 404 });
  });
  await page.route('**/shell.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><iframe src="/${location}" title="app" style="width:100%;height:95vh;border:0"></iframe>
<script>
  addEventListener('message', ({ data, source }) => {
    if (data?.nas !== 1 || data.type !== 'pick-files') return;
    source.postMessage(
      { nas: 1, type: 'pick-files-result', requestId: data.requestId, files: [{ name: 'file', path: ${JSON.stringify(picked)} }], cancelled: false },
      location.origin,
    );
  });
</script>`,
    }),
  );
  await page.goto('/shell.html');
  return page.frameLocator('iframe');
}

test('a document is opened, read page by page and found among the recent ones', async ({
  page,
}) => {
  const app = await openInShell(page);
  await app.getByRole('button', { name: 'Apri documento' }).click();
  await expect(app.getByRole('heading', { name: 'guide.pdf' })).toBeVisible();
  await expect(app.getByText('Chapter 1', { exact: true })).toBeVisible();
  await expect(app.getByTestId('page_count')).toHaveText('/ 12');

  await app.getByRole('button', { name: 'Vai a pagina 3' }).click();
  await expect(app.getByText('Chapter 3', { exact: true })).toBeInViewport();
  await app.getByRole('textbox', { name: 'Pagina' }).fill('12');
  await app.getByRole('textbox', { name: 'Pagina' }).press('Enter');
  await expect(app.getByText('Chapter 12', { exact: true })).toBeInViewport();

  await app.getByRole('button', { name: 'Chiudi il documento' }).click();
  await app.getByRole('button', { name: 'guide.pdf' }).first().click();
  await expect(app.getByText('Chapter 1', { exact: true })).toBeVisible();
});

test('links and table of contents lead to their page', async ({ page }) => {
  const app = await openInShell(page, `?path=${GUIDE}`);
  await app.locator('.linkAnnotation a').click();
  await expect(app.getByRole('textbox', { name: 'Pagina' })).toHaveValue('9');
  await app.getByRole('tab', { name: 'Indice' }).click();
  await app.getByRole('button', { name: 'Radiators' }).click();
  await expect(app.getByRole('textbox', { name: 'Pagina' })).toHaveValue('5');
});

test('a text is searched in the whole document', async ({ page }) => {
  const app = await openInShell(page, `?path=${GUIDE}`);
  await app.getByTestId('pages').press('Control+f');
  const field = app.getByRole('searchbox', { name: 'Cerca nel documento' });
  await field.fill('boiler');
  await expect(app.getByTestId('search_status')).toHaveText('1 di 12');
  await field.press('Enter');
  await expect(app.getByTestId('search_status')).toHaveText('2 di 12');
  await field.fill('lavender');
  await expect(app.locator('.highlight.selected')).toHaveText('Lavender');
  await expect(app.getByRole('textbox', { name: 'Pagina' })).toHaveValue('9');
  await field.fill('nowhere');
  await expect(app.getByTestId('search_status')).toHaveText('Nessun risultato');
});

test('a protected document is opened with its password', async ({ page }) => {
  const app = await openInShell(page, `?path=${LOCKED}`);
  const dialog = app.getByRole('dialog', { name: 'Documento protetto' });
  await dialog.getByLabel('Password').fill('wrong');
  await dialog.getByRole('button', { name: 'Apri' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('La password non è corretta.');
  await dialog.getByLabel('Password').fill('garden');
  await dialog.getByLabel('Password').press('Enter');
  await expect(app.getByText('Chapter 1', { exact: true })).toBeVisible();

  await app.getByRole('button', { name: 'Altre azioni' }).click();
  await app.getByRole('button', { name: 'Informazioni' }).click();
  await expect(app.getByTestId('document_info')).toContainText('Household guide');
  await expect(app.getByTestId('document_permissions')).toContainText('Non consentito');
});

test('the chosen pages are printed and the file is downloaded', async ({ page }) => {
  const app = await openInShell(page, `?path=${GUIDE}`);
  await expect(app.getByText('Chapter 1', { exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await app.getByRole('button', { name: 'Altre azioni' }).click();
  await app.getByRole('button', { name: 'Download' }).click();
  expect((await download).suggestedFilename()).toBe('guide.pdf');

  await app.locator('body').evaluate(() => {
    window.print = () => document.body.setAttribute('data-printed', 'yes');
  });
  await app.getByTestId('pages').press('Control+p');
  await app.getByRole('spinbutton', { name: 'A pagina', exact: true }).fill('3');
  await app.getByRole('button', { name: 'Stampa', exact: true }).click();
  await expect(app.locator('body')).toHaveAttribute('data-printed', 'yes');
  await expect(app.locator('.print_sheet img')).toHaveCount(3);
  await page.emulateMedia({ media: 'print' });
  await expect(app.locator('.print_sheet img').first()).toBeVisible();
  await expect(app.locator('.reader')).toBeHidden();
  await page.emulateMedia({ media: null });
  await app.getByTestId('print_cancel').click();
  await expect(app.locator('.print_sheet')).toHaveCount(0);
});

test('a file that cannot be read leaves the open document in place', async ({ page }) => {
  const app = await openInShell(page, `?path=${GUIDE}`, '/disk/docs/broken.pdf');
  await expect(app.getByText('Chapter 1', { exact: true })).toBeVisible();
  await app.getByTestId('pages').press('Control+o');
  await expect(app.getByRole('alert')).toHaveText('Il file è danneggiato o non è un PDF.');
  await expect(app.getByRole('heading', { name: 'guide.pdf' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the pages fill the screen and the panel leaves with the choice', async ({ page }) => {
    const app = await openInShell(page, `?path=${GUIDE}`);
    await expect(app.getByText('Chapter 1', { exact: true })).toBeVisible();
    await expect(app.getByTestId('panel')).toHaveCount(0);
    const width = await app
      .getByTestId('pages')
      .evaluate((pages) => [pages.scrollWidth, pages.clientWidth]);
    expect(width[0]).toBeLessThanOrEqual(width[1] ?? 0);
    await app.getByRole('button', { name: 'Pagine e indice' }).tap();
    await app.getByRole('button', { name: 'Vai a pagina 4' }).tap();
    await expect(app.getByTestId('panel')).toHaveCount(0);
    await expect(app.getByText('Chapter 4', { exact: true })).toBeInViewport();
  });
});
