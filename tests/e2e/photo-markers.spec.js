const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

test('Photo markers has working editor and guide links on the branch Demos page', async ({ page }) => {
  await page.goto('/demos/index.html');
  const version = await page.locator('.site-footer').getAttribute('data-version');
  const released = fs.existsSync(path.resolve(__dirname, '../../demos/photo-markers/index.html'));
  const card = page.locator('.toc-item').filter({ has: page.getByRole('heading', { name: 'Photo markers', exact: true }) });
  if (!released && version === 'main') {
    await expect(card).toHaveCount(0);
    return;
  }
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('JPEG');
  if (!released) await expect(card).toContainText('Preview');
  await card.getByRole('link', { name: 'User guide' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('chapters');
  await page.goBack();
  await card.getByRole('link', { name: 'Photo markers' }).click();
  await expect(page.locator('#runtime')).toContainText('Ready');
  await page.getByRole('link', { name: 'CSV batch' }).click();
  await expect(page.locator('#batch-runtime')).toContainText('Ready');
});
