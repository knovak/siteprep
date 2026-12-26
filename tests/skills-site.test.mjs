import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const site = new URL('../gh-pages/', import.meta.url);
const read = path => readFileSync(new URL(path, site), 'utf8');

test('the built reader catalog lists only selected releases', () => {
  const releases = JSON.parse(readFileSync(new URL('../skills/releases.json', import.meta.url)));
  const selected = Object.keys(releases).filter(name => releases[name].current != null).sort();
  const html = read('skills/index.html');
  const listed = [...html.matchAll(/data-skill="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(listed, selected);
  assert.deepEqual(readdirSync(new URL('skills/', site)).sort(), ['index.html', ...selected].sort());
  assert.equal(html.includes('No skills released yet.'), !selected.length);
  if (!selected.length) assert.doesNotMatch(html, /\.zip|tag-bookmarks|show-alpha/);
  assert.match(html, /name="siteprep-version-root" content="\.\.\/"/);
  assert.equal(html.match(/<footer class="site-footer"/g)?.length, 1);
});

test('a nested Skills page loads the service worker from its own deployment', () => {
  for (const base of ['https://example.org/', 'https://example.org/siteprep/branch/review/']) {
    const currentScript = {
      src: new URL('shared/site_base/site_base.js', base).href,
      getAttribute: key => key === 'data-nav-current' ? 'skills' : null
    };
    let registered, nav;
    runInNewContext(read('shared/site_base/site_base.js'), {
      URL,
      document: { currentScript, querySelector: () => true },
      window: {
        location: new URL('skills/example/sample.html', base),
        SiteNav: { render: options => { nav = options.current; } }
      },
      navigator: { serviceWorker: { register: async url => { registered = url; } } }
    });
    assert.equal(registered, new URL('sw.js', base).href);
    assert.equal(nav, 'skills');
  }
});
