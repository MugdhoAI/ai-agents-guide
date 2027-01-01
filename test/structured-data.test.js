const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const guides = ['concepts.html', 'codex.html', 'claude-code.html', 'hermes.html', 'freebuff.html'];

function readPage(file) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1, file + ' should have exactly one JSON-LD block');
  const data = JSON.parse(blocks[0][1]);
  assert.equal(data['@context'], 'https://schema.org', file + ' JSON-LD context');
  return {
    html,
    title: html.match(/<title>([^<]*)<\/title>/)[1],
    description: html.match(/<meta name="description" content="([^"]*)"/)[1],
    canonical: html.match(/<link rel="canonical" href="([^"]*)"/)?.[1],
    nodes: data['@graph'] || [data]
  };
}

function nodeOfType(page, type) {
  const node = page.nodes.find((entry) => entry['@type'] === type);
  assert.ok(node, 'missing ' + type + ' structured data');
  return node;
}

test('home page describes the website and web page', () => {
  const page = readPage('index.html');
  const website = nodeOfType(page, 'WebSite');
  const webpage = nodeOfType(page, 'WebPage');
  const itemList = nodeOfType(page, 'ItemList');
  assert.equal(website.name, 'AI Agents Guide');
  assert.equal(website.url, page.canonical);
  assert.equal(webpage.name, page.title);
  assert.equal(webpage.description, page.description);
  assert.equal(webpage.url, page.canonical);
  assert.equal(webpage.inLanguage, 'en');
  assert.deepEqual(
    itemList.itemListElement.map(({ position, url }) => ({ position, url })),
    [
      { position: 1, url: 'https://mugdhoai.github.io/ai-agents-guide/claude-code.html' },
      { position: 2, url: 'https://mugdhoai.github.io/ai-agents-guide/codex.html' },
      { position: 3, url: 'https://mugdhoai.github.io/ai-agents-guide/freebuff.html' },
      { position: 4, url: 'https://mugdhoai.github.io/ai-agents-guide/hermes.html' },
      { position: 5, url: 'https://mugdhoai.github.io/ai-agents-guide/gemini-cli.html' }
    ]
  );
});

for (const file of guides) {
  test(file + ' describes its guide and breadcrumb', () => {
    const page = readPage(file);
    const article = nodeOfType(page, 'TechArticle');
    const breadcrumb = nodeOfType(page, 'BreadcrumbList');
    assert.equal(article.headline, page.title);
    assert.equal(article.description, page.description);
    assert.equal(article.url, page.canonical);
    assert.equal(article.inLanguage, 'en');
    assert.deepEqual(
      breadcrumb.itemListElement.map(({ position, item }) => ({ position, item })),
      [
        { position: 1, item: 'https://mugdhoai.github.io/ai-agents-guide/' },
        { position: 2, item: page.canonical }
      ]
    );
  });
}

test('404 page has web page data and stays noindex', () => {
  const page = readPage('404.html');
  const webpage = nodeOfType(page, 'WebPage');
  assert.equal(webpage.name, page.title);
  assert.equal(webpage.description, page.description);
  assert.ok(webpage.url.endsWith('/404.html'));
  assert.match(page.html, /<meta name="robots" content="noindex"/);
});
