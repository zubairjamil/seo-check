import { expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
export const distUrl = pathToFileURL(resolve('dist/index.html')).href;
export const fixture = (name) => readFileSync(resolve('tests/fixtures/paste', name), 'utf8');

/** Collects console errors, page errors and any request that would leave the machine. */
export function watch(page, { stubImages = false } = {}) {
  const out = { errors: [], requests: [] };
  // Pasted articles may link to web images. A browser loads those like any page
  // would (only the image URL is requested, never the text), so tests serve a stub.
  if (stubImages)
    page.route(/^https?:/, (route) =>
      route.request().resourceType() === 'image'
        ? route.fulfill({ status: 200, contentType: 'image/png', body: PNG })
        : route.abort(),
    );
  page.on('console', (m) => m.type() === 'error' && out.errors.push(m.text()));
  page.on('pageerror', (e) => out.errors.push(e.message));
  page.on('request', (r) => {
    const url = r.url();
    if (stubImages && r.resourceType() === 'image') return;
    if (!/^(file|blob|data):/.test(url)) out.requests.push(url);
  });
  return out;
}

export async function open(page) {
  await page.goto(distUrl);
  await page.waitForFunction(() => window.__seo?.analysis);
}

/** Simulates a real clipboard paste into the editor with the given data. */
export async function paste(page, data) {
  await page.locator('.ProseMirror').click();
  await page.evaluate((d) => {
    const dt = new DataTransfer();
    for (const [type, value] of Object.entries(d)) dt.setData(type, value);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    document.querySelector('.ProseMirror').dispatchEvent(ev);
  }, data);
}

/** Waits until the analysis for the latest edit has arrived. */
export async function settled(page) {
  await page.waitForTimeout(50); // let the editor's update event fire
  await page.waitForFunction(() => window.__seo.analysis && !window.__seo.pending, null, {
    timeout: 5000,
  });
}

export const check = (page, id) =>
  page.evaluate((i) => window.__seo.analysis.checks.find((c) => c.id === i), id);

export async function noErrors(w) {
  expect(w.errors).toEqual([]);
  expect(w.requests).toEqual([]);
}
