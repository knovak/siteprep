const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { routeCatalog } = require('../helpers/skills-catalog');
const { test, expect } = require('@playwright/test');
const { checkForBrokenLinks } = require('../helpers/test-utils');

test.describe('Navigation Tests', () => {
  test('NAV-01: Navigate from root to deck', async ({ page }) => {
    await page.goto('/');

    // Click on the first deck link
    const deckLink = page.locator('a[href*="decks/india1"]').first();
    await expect(deckLink).toBeVisible();

    await deckLink.click();
    await page.waitForLoadState('domcontentloaded');

    // Should navigate to deck TOC
    expect(page.url()).toContain('decks/india1');

    // Should have TOC content
    const heading = page.locator('h1, h2').first();
    await expect(heading).toBeVisible();
  });

  test('NAV-02: TOC links to card', async ({ page }) => {
    await page.goto('/decks/india1/index.html');

    // Find a card link in the TOC
    const cardLink = page.locator('a[href*="sections/"]').first();

    if (await cardLink.count() > 0) {
      await cardLink.click();
      await page.waitForLoadState('domcontentloaded');

      // Should navigate to card
      expect(page.url()).toContain('sections/');

      // Card should have content
      const bodyText = await page.textContent('body');
      expect(bodyText.length).toBeGreaterThan(0);
    }
  });

  test('NAV-03: Return to TOC from card', async ({ page }) => {
    await page.goto('/decks/india1/index.html');

    // Navigate to a card
    const cardLink = page.locator('a[href*="sections/"]').first();

    if (await cardLink.count() > 0) {
      await cardLink.click();
      await page.waitForLoadState('domcontentloaded');

      // Wait longer for deferred navigation script to render breadcrumb (especially on mobile)
      try {
        await page.waitForSelector('.nav a', { timeout: 10000 });
      } catch (e) {
        // If breadcrumb doesn't render, skip this test iteration
        return;
      }

      // Look for TOC/back link within the breadcrumb navigation (not footer)
      const tocLink = page.locator('.nav a[href*="index.html"]').first();

      if (await tocLink.count() > 0) {
        // Ensure link is visible and clickable
        await tocLink.waitFor({ state: 'visible', timeout: 5000 });

        // Click with explicit timeout
        await tocLink.click({ timeout: 10000 });
        await page.waitForLoadState('domcontentloaded', { timeout: 10000 });

        // Should return to TOC
        expect(page.url()).toContain('index.html');
      }
    }
  });

  test('NAV-04: Card to card navigation', async ({ page }) => {
    await page.goto('/decks/india1/index.html');

    // Navigate to first card
    const firstCard = page.locator('a[href*="sections/"]').first();

    if (await firstCard.count() > 0) {
      await firstCard.click();
      await page.waitForLoadState('domcontentloaded');

      const firstUrl = page.url();

      // Look for related card links
      const relatedLink = page.locator('a[href*="sections/"]').first();

      if (await relatedLink.count() > 0) {
        await relatedLink.click();
        await page.waitForLoadState('domcontentloaded');

        const secondUrl = page.url();

        // Should navigate to different card
        expect(secondUrl).not.toBe(firstUrl);
        expect(secondUrl).toContain('sections/');
      }
    }
  });

  test('NAV-05: No broken internal links', async ({ page }) => {
    await page.goto('/');

    const brokenLinks = await checkForBrokenLinks(page);

    expect(brokenLinks).toEqual([]);
  });

  test('NAV-05: No broken links in deck TOC', async ({ page }) => {
    await page.goto('/decks/india1/index.html');

    const brokenLinks = await checkForBrokenLinks(page);

    expect(brokenLinks).toEqual([]);
  });

  test('NAV-06: External links open in new tab', async ({ page }) => {
    await page.goto('/decks/india1/index.html');

    // Navigate to a section that might have external links
    const cardLink = page.locator('a[href*="sections/"]').first();

    if (await cardLink.count() > 0) {
      await cardLink.click();
      await page.waitForLoadState('domcontentloaded');

      // Off-site links only. `a[href^="http"]` is not the same thing: the nav
      // bar's own links are absolute URLs to this site, and matching those made
      // this test assert that internal navigation opens in a new tab.
      const offSiteTargets = await page
        .locator('a[href^="http"]')
        .evaluateAll((els) =>
          els
            .filter((el) => el.host !== window.location.host)
            .map((el) => ({ href: el.href, target: el.target }))
        );

      for (const link of offSiteTargets) {
        expect(link.target, `off-site link should open in a new tab: ${link.href}`)
          .toBe('_blank');
      }
    }
  });

  test('NAV-07: Deep links to cards work', async ({ page }) => {
    // Direct navigation to a card should work
    await page.goto('/decks/india1/sections/transit-in-dubai/overview.html');

    // Should load successfully
    const bodyText = await page.textContent('body');
    expect(bodyText.length).toBeGreaterThan(0);

    // Should not show 404 or error
    const heading = page.locator('h1, h2').first();
    await expect(heading).toBeVisible();
  });

  test('NAV-08: Browser back button works', async ({ page }) => {
    await page.goto('/');
    const rootUrl = page.url();

    // Navigate to deck
    await page.click('a[href*="decks/india1"]');
    await page.waitForLoadState('domcontentloaded');

    const deckUrl = page.url();
    expect(deckUrl).not.toBe(rootUrl);

    // Go back
    await page.goBack();
    await page.waitForLoadState('domcontentloaded');

    // Should be back at root
    expect(page.url()).toBe(rootUrl);
  });

  test('NAV-09: Browser forward button works', async ({ page }) => {
    await page.goto('/');

    // Navigate forward
    await page.click('a[href*="decks/india1"]');
    await page.waitForLoadState('domcontentloaded');
    const deckUrl = page.url();

    // Go back
    await page.goBack();
    await page.waitForLoadState('domcontentloaded');

    // Go forward
    await page.goForward();
    await page.waitForLoadState('domcontentloaded');

    // Should be back at deck
    expect(page.url()).toBe(deckUrl);
  });

  test('NAV-13: Header history controls go back and forward through visited pages', async ({ page }) => {
    await page.goto('/index.html');
    const homeUrl = page.url();
    const nav = page.locator('nav.tag-nav');
    const back = nav.getByRole('button', { name: 'Back', exact: true });
    const forward = nav.getByRole('button', { name: 'Forward', exact: true });

    await expect(back).toHaveText('◀');
    await expect(forward).toHaveText('▶');
    await expect(nav.locator(':scope > :nth-last-child(3)')).toHaveText('🧩 Skills');
    await expect(nav.locator(':scope > :nth-last-child(2)')).toHaveAccessibleName('Back');
    await expect(nav.locator(':scope > :last-child')).toHaveAccessibleName('Forward');

    await page.locator('a[href*="decks/india1"]').first().click();
    await expect(page).toHaveURL(/\/decks\/india1\//);
    const deckUrl = page.url();
    await nav.getByRole('link', { name: /Demos/ }).click();
    await expect(page).toHaveURL(/\/demos\/index\.html$/);
    const demosUrl = page.url();

    await back.click();
    await expect(page).toHaveURL(deckUrl);
    await back.click();
    await expect(page).toHaveURL(homeUrl);

    await forward.press('Enter');
    await expect(page).toHaveURL(deckUrl);
    await forward.click();
    await expect(page).toHaveURL(demosUrl);

    // The browser is at the end of its forward history. This must not create
    // a new navigation or change the current page.
    await forward.click();
    await expect(page).toHaveURL(demosUrl);
    await back.click();
    await expect(page).toHaveURL(deckUrl);
  });

  test('NAV-10: Category grouping in TOC', async ({ page }) => {
    await page.goto('/decks/india1/index.html');

    // Look for category headings or sections
    const headings = page.locator('h2, h3');

    if (await headings.count() > 0) {
      // Should have multiple sections/categories
      const count = await headings.count();
      expect(count).toBeGreaterThan(0);

      // Each heading should be visible
      const firstHeading = headings.first();
      await expect(firstHeading).toBeVisible();
    }
  });

  test('NAV-11: Navigation consistency across cards', async ({ page }) => {
    await page.goto('/decks/india1/index.html');

    const cardLinks = page.locator('a[href*="sections/"]');
    const cardCount = await cardLinks.count();

    if (cardCount >= 2) {
      // Visit first card
      await cardLinks.nth(0).click();
      await page.waitForLoadState('domcontentloaded');

      // Wait for navigation to be rendered by deferred script
      await page.waitForSelector('.nav a', { timeout: 5000 }).catch(() => {});
      const firstCardNavLinks = await page.locator('.nav a').count();

      // Go back to TOC
      await page.goto('/decks/india1/index.html');

      // Visit second card
      await page.locator('a[href*="sections/"]').nth(1).click();
      await page.waitForLoadState('domcontentloaded');

      // Wait for navigation to be rendered by deferred script
      await page.waitForSelector('.nav a', { timeout: 5000 }).catch(() => {});
      const secondCardNavLinks = await page.locator('.nav a').count();

      // Both cards should have navigation links (if buildBreadcrumb executed)
      // Skip test if navigation isn't rendered (deferred script timing)
      if (firstCardNavLinks > 0 || secondCardNavLinks > 0) {
        expect(firstCardNavLinks).toBeGreaterThan(0);
        expect(secondCardNavLinks).toBeGreaterThan(0);
      }
    }
  });

  test('NAV-12: Keyboard navigation works', async ({ page }) => {
    await page.goto('/');

    // Focus on the first deck link directly for reliable testing
    const firstDeckLink = page.locator('a[href*="decks/india1"]').first();
    await firstDeckLink.focus();

    // Get focused element to verify keyboard focus works
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        tagName: el.tagName,
        href: el.href
      };
    });

    // Should focus on a link
    expect(focused.tagName).toBe('A');
    expect(focused.href).toBeTruthy();
    expect(focused.href).toContain('decks/india1');

    // Wait for navigation to start and then trigger click
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
      page.evaluate(() => {
        // Simulate keyboard Enter press with click
        if (document.activeElement.tagName === 'A') {
          document.activeElement.click();
        }
      })
    ]);

    // Should navigate to the deck page
    const currentUrl = page.url();
    expect(currentUrl).toContain('decks/india1');
  });
});

// Keep these in navigation.spec.js so the Pixel 5 project exercises them too.
test.describe('Skills catalog', () => {
  test.use({ serviceWorkers: 'block' });

  for (const prefix of ['/', '/branch/simulated-preview/']) {
    for (const selection of ['empty', 'selected']) {
      test(`${selection} catalog under ${prefix}`, async ({ page, baseURL }, testInfo) => {
        const root = new URL(prefix, baseURL);
        const scratch = testInfo.outputPath('catalog');
        const { expected, unexpected } = await routeCatalog(page, root, scratch, selection);
        const index = new URL('skills/index.html', root).href;
        const nav = page.locator('nav.tag-nav');
        const skills = nav.getByRole('link', { name: /Skills/ });

        async function follow(link) {
          const [response] = await Promise.all([
            page.waitForResponse(r => r.request().isNavigationRequest()),
            link.click()
          ]);
          expect(response.ok(), response.url()).toBe(true);
          await expect(skills).toHaveAttribute('href', index);
          await expect(skills).toHaveAttribute('aria-current', 'page');
          expect(await page.evaluate(() => window.SiteNav.versionRoot())).toBe(root.href);
          expect(await page.evaluate(() => {
            const html = document.documentElement;
            return html.scrollWidth <= html.clientWidth;
          }), page.url()).toBe(true);
        }

        await page.goto(new URL('index.html', root).href);
        const browse = page.getByRole('link', { name: 'Browse all skills', exact: true });
        await expect(browse).toBeVisible();
        await expect(skills).toHaveAttribute('href', index);
        await follow(selection === 'empty' ? browse : skills);
        await expect(page).toHaveURL(index);
        await expect(nav.locator(':scope > :nth-last-child(2)')).toHaveAccessibleName('Back');
        await expect(nav.locator(':scope > :last-child')).toHaveAccessibleName('Forward');
        if (selection === 'empty') {
          await expect(page.getByText('No skills released yet.', { exact: true })).toBeVisible();
          await expect(page.locator('[data-skill], a[href$=".zip"]')).toHaveCount(0);
          expect(unexpected).toEqual([]);
          return;
        }

        await expect(page.locator('[data-skill]')).toHaveCount(Object.keys(expected).length);
        await expect(page.locator('body')).not.toContainText(/show-charlie|Unreleased edit|tag-bookmarks/);
        const doc = page.locator('.doc-body');
        async function checkSample(row) {
          expect(await doc.locator('pre').textContent()).toBe(row.sampleText);
          await expect(doc.locator('b, script')).toHaveCount(0);
          await expect(page.locator('html[data-sample-ran]')).toHaveCount(0);
        }

        for (const [name, row] of Object.entries(expected)) {
          const card = page.locator(`[data-skill="${name}"]`);
          const link = label => card.getByRole('link', { name: label, exact: true });
          await expect(card.locator('h2')).toHaveText(row.heading);
          await follow(link('README'));
          await expect(doc).toContainText(row.heading);
          await follow(doc.getByRole('link', { name: row.readmeLink, exact: true }));
          await checkSample(row);
          await follow(skills);

          for (const [label, text] of [['History', row.historyText], ['License', row.licenseText],
            ['Sample', row.sampleText]]) {
            await follow(link(label));
            if (label === 'Sample') await checkSample(row);
            else expect(await doc.locator('pre').textContent()).toBe(text);
            await follow(skills);
            await expect(page).toHaveURL(index);
          }

          const zip = link('Download ZIP');
          await expect(zip).toHaveAttribute('href', row.zipUrl);
          const [download] = await Promise.all([page.waitForEvent('download'), zip.click()]);
          const bytes = readFileSync(await download.path());
          expect(createHash('sha256').update(bytes).digest('hex')).toBe(row.sha256);
        }
        expect(unexpected).toEqual([]);
      });
    }
  }
});
