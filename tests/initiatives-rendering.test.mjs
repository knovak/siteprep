/**
 * Initiative TOC and Markdown rendering regressions.
 *
 * Run with `node --test tests/initiatives-rendering.test.mjs`, or via
 * `scripts/build_tests.sh` as part of `npm run build`.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, renderToc } from '../scripts/initiatives.mjs';

test('each TOC group puts ranked entries first, then newest activity, keeping folder order for ties', () => {
  const older = '2026-12-19T11:00:00+02:00'; // 09:00 UTC
  const newer = '2026-12-19T10:00:00Z';
  const entries = [
    [undefined, older], [10, older], [2, older], [10, newer],
    [undefined, null], [0, null], [undefined, newer], [undefined, '2026-12-19T11:00:00+01:00']
  ];
  const records = [
    ['active', { stage: 'building' }],
    ['resting', { stage: 'dormant' }],
    ['selected', { stage: 'dormant', display_group: 'stable' }]
  ].flatMap(([prefix, fields]) =>
    entries.map(([display_order, lastActivity], i) => ({
      slug: `${prefix}-${i}`, lastActivity, data: { ...fields, display_order }
    }))
  );
  const html = renderToc(records);
  const groups = [...html.matchAll(/<main class="card" aria-labelledby="initiatives-(\w+)">([\s\S]*?)<\/main>/g)];
  assert.deepEqual(groups.map(m => m[1]), ['about', 'stable', 'active', 'dormant']);
  for (const [index, prefix] of ['selected', 'active', 'resting'].entries()) {
    const links = [...groups[index + 1][2].matchAll(/href="\.\/([^/]+)\/index.html"/g)];
    assert.deepEqual(links.map(m => m[1]), [5, 2, 1, 3, 6, 7, 0, 4].map(i => `${prefix}-${i}`));
  }
});

test('an archived initiative stays under Dormant and empty groups are omitted', () => {
  const html = renderToc([{ slug: 'retired', data: { stage: 'archived' } }]);
  assert.match(html, /initiatives-dormant/);
  assert.doesNotMatch(html, /initiatives-(stable|active)/);
});

test('keeps wrapped ordered-list items in one list', () => {
  const html = renderMarkdown(`1. First line
   continues with **detail**.
2. Second line
   continues too.`);

  assert.equal((html.match(/<ol>/g) || []).length, 1);
  assert.equal((html.match(/<li>/g) || []).length, 2);
  assert.match(html, /<li>First line continues with <strong>detail<\/strong>\.<\/li>/);
  assert.match(html, /<li>Second line continues too\.<\/li>/);
  assert.doesNotMatch(html, /<\/ol>\s*<p>/);
});

test('keeps wrapped unordered-list items in one list', () => {
  const html = renderMarkdown(`- A linked item
  continues on the next source line.
- Another item.`);

  assert.equal((html.match(/<ul>/g) || []).length, 1);
  assert.equal((html.match(/<li>/g) || []).length, 2);
  assert.match(html, /<li>A linked item continues on the next source line\.<\/li>/);
});

test('preserves nested lists instead of flattening them', () => {
  const html = renderMarkdown(`1. Parent item:
   - Nested one
   - Nested two
2. Next parent.`);

  assert.equal((html.match(/<ol>/g) || []).length, 1);
  assert.equal((html.match(/<ul>/g) || []).length, 1);
  assert.match(html, /<li>Parent item:\n<ul><li>Nested one<\/li><li>Nested two<\/li><\/ul><\/li>/);
  assert.match(html, /<li>Next parent\.<\/li>/);
});

test('renders standard angle-bracket URL autolinks', () => {
  const html = renderMarkdown('<https://example.com/path?one=1&two=2>');

  assert.equal(
    html,
    '<p><a href="https://example.com/path?one=1&amp;two=2">https://example.com/path?one=1&amp;two=2</a></p>'
  );
});

test('renders four-space indented code blocks as code', () => {
  const html = renderMarkdown(`Package shape:

    {
      "format": "example/v1"
    }

After the example.`);

  assert.equal(
    html,
    '<p>Package shape:</p>\n<pre><code>{\n  &quot;format&quot;: &quot;example/v1&quot;\n}</code></pre>\n<p>After the example.</p>'
  );
});
