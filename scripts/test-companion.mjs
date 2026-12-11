import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { mountEncyclopedia } from '../companion.js';

const window = new Window({ url: 'https://etherlog.test/' });
const root = window.document.createElement('main');
window.document.body.append(root);
const originalDocument = globalThis.document;
const originalFetch = globalThis.fetch;
const originalMiniSearch = globalThis.MiniSearch;
const chunkRequests = [];

function restoreGlobal(name, original) {
  if (original === undefined) delete globalThis[name];
  else globalThis[name] = original;
}
async function waitFor(check, description) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(`Timed out waiting for ${description}`);
}
function enterSearch(input, value) {
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

try {
  globalThis.document = window.document;
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(input);
    assert.equal(url.protocol, 'file:', 'companion data stays local to the packaged store');
    const file = fileURLToPath(url);
    if (file.includes('/chunks/')) chunkRequests.push(file);
    const data = JSON.parse(await fs.readFile(file, 'utf8'));
    if (file.endsWith('/chunks/preop-optimization.json')) {
      const target = data.articles.find((article) => article.id === 'glp1-gastric-risk');
      target.html = '<script>window.compromised = true</script><p onclick="run()" style="color:red"><a href="javascript:alert(1)">unsafe link text</a> <a href="https://example.org/reference">safe test link</a></p>' + target.html;
    }
    return { ok: true, status: 200, json: async () => data };
  };

  await mountEncyclopedia(root);
  assert.equal(root.querySelector('[data-ency-domains]').querySelectorAll('[data-ency-action="domain"]').length, 14, 'all 14 domains are available in navigation');
  assert.match(root.textContent, /educational drafts[\s\S]*HMC validation/i, 'the clinical/HMC validation warning is visible');
  assert.match(root.textContent, /never included in resident JSON, CSV, or print\/PDF portfolio exports/i, 'resident-export separation is visible');
  assert.equal(chunkRequests.length, 0, 'initial route load does not fetch any article bodies');

  const search = root.querySelector('[data-ency-search]');
  enterSearch(search, 'sepsis');
  assert.ok(root.querySelector('[data-ency-action="article"][data-article-id="shock-vasopressors-sepsis"]'), 'search results include the sepsis draft');
  root.querySelector('[data-ency-action="article"][data-article-id="shock-vasopressors-sepsis"]').click();
  await waitFor(() => root.querySelector('.ency-monograph h2'), 'the search result article to open');
  assert.equal(root.querySelector('.ency-monograph h2').textContent, 'Shock, vasopressors & sepsis resuscitation');
  assert.ok(root.querySelectorAll('.ency-source-list a[href^="https://"]').length > 0, 'article view contains safe HTTPS source links');
  assert.equal(new Set(chunkRequests).size, 1, 'opening a search result loads only its single domain chunk');
  root.querySelector('[data-ency-action="back"]').click();
  await waitFor(() => root.querySelector('[data-ency-action="article"][data-article-id="shock-vasopressors-sepsis"]'), 'the global search results to return');
  assert.match(root.querySelector('.ency-results-head .ency-eyebrow').textContent, /Search results/);
  assert.equal(search.value, 'sepsis', 'global search query survives article back navigation');
  assert.equal(root.querySelector('.ency-clear-search').hidden, false, 'global clear-search control remains available after article navigation');

  root.querySelector('[data-ency-action="domain"][data-domain-id="preop-optimization"]').click();
  await waitFor(() => root.querySelector('.ency-results-head h2')?.textContent === 'Pre-op optimization', 'the selected domain list');
  assert.ok(root.querySelector('[data-ency-action="article"][data-article-id="glp1-gastric-risk"]'), 'domain list contains its article cards');
  enterSearch(search, 'GLP-1');
  assert.ok(root.querySelector('[data-ency-action="article"][data-article-id="glp1-gastric-risk"]'), 'search filters to a matching result within the selected domain');
  root.querySelector('[data-ency-action="article"][data-article-id="glp1-gastric-risk"]').click();
  await waitFor(() => root.querySelector('.ency-monograph h2'), 'the domain-search article to open');
  assert.equal(root.querySelector('.ency-monograph h2').textContent, 'GLP-1/GIP therapy & aspiration-risk planning');
  assert.equal(root.querySelector('.ency-monograph-body script'), null, 'article sanitizer removes script elements');
  assert.equal(root.querySelector('.ency-monograph-body [onclick]'), null, 'article sanitizer removes inline event handlers');
  assert.equal(root.querySelector('.ency-monograph-body a[href^="javascript:"]'), null, 'article sanitizer strips unsafe link protocols');
  const safeBodyLink = root.querySelector('.ency-monograph-body a[href="https://example.org/reference"]');
  assert.ok(safeBodyLink, 'article sanitizer preserves HTTPS links');
  assert.equal(safeBodyLink.getAttribute('rel'), 'noopener noreferrer', 'safe article links receive opener protections');
  root.querySelector('[data-ency-action="back"]').click();
  await waitFor(() => root.querySelector('[data-ency-action="article"][data-article-id="glp1-gastric-risk"]'), 'the filtered domain results to return');
  assert.equal(root.querySelector('.ency-results-head .ency-eyebrow').textContent, 'Search results in Pre-op optimization', 'back navigation restores the domain-filtered result view');
  assert.equal(search.value, 'GLP-1', 'domain search query survives article back navigation');
  assert.equal(root.querySelector('.ency-clear-search').hidden, false, 'domain clear-search control remains available after article navigation');
  assert.equal(new Set(chunkRequests).size, 2, 'selecting another domain loads only that additional chunk');

  console.log('Companion UI tests passed: warnings, lazy domain loading, global/domain search, safe article links, and back navigation.');
} finally {
  restoreGlobal('document', originalDocument);
  restoreGlobal('fetch', originalFetch);
  restoreGlobal('MiniSearch', originalMiniSearch);
  window.happyDOM.abort();
}
