import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const distUrl = pathToFileURL(resolve('dist/index.html')).href;

test('dist/index.html works offline by double-click', async ({ browser }) => {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith('file:') && !url.startsWith('blob:') && !url.startsWith('data:'))
      requests.push(url);
  });

  await page.goto(distUrl);
  await expect(page.locator('#engine-status')).toHaveText('Analysis engine ready');
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
  await context.close();
});
