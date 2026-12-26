const { execFileSync } = require('node:child_process');
const { readFileSync, existsSync } = require('node:fs');
const { basename, join } = require('node:path');

// Generate the same pages as a build, but outside gh-pages. Neither the local
// Git repositories nor their synthetic releases are part of the published site.
async function routeCatalog(page, root, scratch, selection) {
  execFileSync('python3', ['-B', 'initiatives/skills-library/lib/test_catalog_samples.py',
    '--prepare', scratch]);
  const template = join(scratch, 'template.html');
  execFileSync('bash', ['scripts/toc_page.sh', template]);
  execFileSync(process.execPath, ['scripts/skills_catalog.mjs', join(scratch, 'skills'), template,
    join(scratch, selection + '.json'), join(scratch, 'source')]);

  const expected = JSON.parse(readFileSync(join(scratch, 'expected.json'), 'utf8'));
  const downloads = new Set(Object.values(expected).map(row => row.zipUrl));
  const unexpected = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (downloads.has(url.href)) {
      return route.fulfill({
        path: join(scratch, 'downloads', basename(url.pathname)),
        contentType: 'application/zip',
        headers: { 'Content-Disposition': 'attachment' }
      });
    }
    // Block unexpected external requests and links escaping the branch.
    if (!url.href.startsWith(root.href)) {
      unexpected.push(url.href);
      return route.abort();
    }
    const file = url.pathname.slice(root.pathname.length);
    const path = join(file.startsWith('skills/') ? scratch : 'gh-pages', file);
    if (!existsSync(path)) return route.fulfill({ status: 404 });
    return route.fulfill({ path });
  });
  return { expected, unexpected };
}

module.exports = { routeCatalog };
