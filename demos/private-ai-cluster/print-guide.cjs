// Run from a full repository checkout with its local Playwright installation.
const checkBrowserLaunch = require('../../scripts/check_browser_launch.cjs');
checkBrowserLaunch();
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { writeFile } = require('node:fs/promises');

async function printGuide() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    await page.emulateMedia({ media: 'print' });
    await page.goto(pathToFileURL(path.join(__dirname, 'guide.html')).href);
    const expected = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, image => image.decode()));
      // Avoid embedding a local filesystem path in links to the browser exercises.
      for (const a of Array.from(document.links)) {
        if (a.protocol === 'file:' && !a.getAttribute('href').startsWith('#')) {
          a.replaceWith(...a.childNodes);
        }
      }
      const articles = Array.from(document.querySelectorAll('.leaf'));
      for (const link of document.querySelectorAll('.print-toc a')) {
        const index = articles.findIndex(article => link.hash === '#' + article.id);
        if (index < 0 || index + 3 !== Number(link.querySelector('strong').textContent)) {
          throw Error('Check contents entry ' + link.hash);
        }
      }
      return articles.length + 2;
    });
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
    // The repository's Chromium build emits one uncompressed Page dictionary per sheet.
    const count = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    if (count !== expected) throw Error('Expected ' + expected + ' pages. Found ' + count + '. Check the page breaks.');
    if (pdf.includes('file:///')) throw Error('Local file link in the exported PDF.');
    await writeFile(path.join(__dirname, 'guide.pdf'), pdf);
    console.log('Saved guide.pdf with ' + count + ' pages.');
  } finally {
    await browser.close();
  }
}

printGuide().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
