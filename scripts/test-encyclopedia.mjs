import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MiniSearch from 'minisearch';
import { createReferenceRepository } from '../companion.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE = path.join(ROOT, 'encyclopedia_ref_store');
const YEAR_RE = /\b(?:19|20)\d{2}\b/;
const miniSearchOptions = {
  fields: ['title', 'summary', 'keywords', 'domainTitle'],
  storeFields: ['id', 'domain', 'domainTitle', 'title', 'summary', 'keywords', 'preparedDate', 'sourceGuideline'],
  searchOptions: { boost: { title: 4, keywords: 3, domainTitle: 2, summary: 1 }, prefix: true, fuzzy: 0.2 }
};

const manifest = JSON.parse(await fs.readFile(path.join(STORE, 'manifest.json'), 'utf8'));
const searchData = JSON.parse(await fs.readFile(path.join(STORE, 'search-index.json'), 'utf8'));
assert.equal(manifest.schemaVersion, 1, 'manifest schema');
assert.equal(manifest.domainCount, 14, '14 domains are present');
assert.equal(manifest.domains.length, 14, 'manifest lists all domains');
assert.equal(manifest.monographCount, 56, '56 draft monographs are present');
assert.equal(searchData.monographCount, 56, 'search index has all 56 documents');
assert.equal(searchData.documents.length, 56, 'document list has all 56 records');
assert.equal(typeof searchData.index, 'string', 'serialized MiniSearch index exists');

const articleById = new Map();
const sourceCounts = { monographs: 0, sources: 0 };
for (const domain of manifest.domains) {
  assert.match(domain.chunk, /^chunks\/[a-z0-9-]+\.json$/, `${domain.id}: chunk is local and well formed`);
  const chunk = JSON.parse(await fs.readFile(path.join(STORE, domain.chunk), 'utf8'));
  assert.equal(chunk.domain, domain.id, `${domain.id}: chunk domain id`);
  assert.equal(chunk.domainTitle, domain.title, `${domain.id}: chunk title`);
  assert.equal(chunk.articles.length, domain.count, `${domain.id}: monograph count`);
  for (const article of chunk.articles) {
    sourceCounts.monographs++;
    assert.equal(article.domain, domain.id, `${article.id}: domain id`);
    assert.ok(!articleById.has(article.id), `${article.id}: unique monograph ID`);
    articleById.set(article.id, article);
    assert.match(article.contentStatus, /draft/i, `${article.id}: visible draft status`);
    assert.match(article.contentStatus, /validation/i, `${article.id}: validation is pending`);
    assert.match(article.preparedDate, /^\d{4}-\d{2}-\d{2}$/, `${article.id}: prepared date`);
    assert.ok(article.html.length > 700, `${article.id}: compiled article body is present`);
    assert.doesNotMatch(article.html, /<script\b|\son[a-z]+\s*=|javascript:/i, `${article.id}: no executable inline HTML`);
    assert.doesNotMatch(article.html, /http:\/\//i, `${article.id}: no insecure inline links`);
    assert.ok(Array.isArray(article.sources) && article.sources.length > 0, `${article.id}: sources exist`);
    assert.ok(YEAR_RE.test([article.sourceGuideline, ...article.sources.map((source) => source.title)].join(' ')), `${article.id}: source metadata includes a year`);
    for (const source of article.sources) {
      sourceCounts.sources++;
      assert.ok(source.title && typeof source.title === 'string', `${article.id}: source title`);
      const url = new URL(source.url);
      assert.equal(url.protocol, 'https:', `${article.id}: HTTPS source URL`);
    }
  }
}
assert.equal(articleById.size, 56, 'all monograph IDs are unique');

const indexedIds = new Set(searchData.documents.map((document) => document.id));
assert.equal(indexedIds.size, 56, 'search document IDs are unique');
assert.deepEqual(indexedIds, new Set(articleById.keys()), 'search index and domain chunks contain the same IDs');
const searchEngine = MiniSearch.loadJSON(searchData.index, miniSearchOptions);
assert.ok(searchEngine.search('sepsis').some((result) => result.id === 'shock-vasopressors-sepsis'), 'sepsis search finds the sepsis draft');
assert.ok(searchEngine.search('GLP-1').some((result) => result.id === 'glp1-gastric-risk'), 'GLP-1 search finds the aspiration-risk draft');
assert.ok(searchEngine.search('workstation').some((result) => result.id === 'workstation-preuse-check'), 'equipment search finds the workstation draft');

// Known citation-reconciliation safeguards.
const shock = articleById.get('shock-vasopressors-sepsis');
assert.match(shock.sourceGuideline, /2026/);
assert.ok(shock.sources.some((source) => source.url.includes('10.1097/CCM.0000000000007075')));
assert.match(shock.html, /not been reconciled against all 2026 statements/i);
const aki = articleById.get('aki-crrt-acid-base');
assert.match(aki.sourceGuideline, /public-review draft \(not final\)/i);
assert.match(aki.html, /not a final guideline/i);
const valvular = articleById.get('valvular-lesion-hemodynamic-goals');
assert.ok(valvular.sources.some((source) => source.url.includes('10.1093/eurheartj/ehaf194')));
assert.ok(valvular.sources.some((source) => source.url.includes('10.1093/eurheartj/ehag625')));
const glp1 = articleById.get('glp1-gastric-risk');
assert.ok(glp1.sources.some((source) => source.url.includes('PMC12597468')));
assert.ok(glp1.sources.some((source) => source.url.includes('PMC11885194')));
assert.match(glp1.html, /consensus statements differ/i);
const ecmo = articleById.get('mcs-ecmo-mediastinal-mass');
assert.ok(ecmo.sources.some((source) => source.url.includes('0000000000001432')));
assert.ok(ecmo.sources.some((source) => source.url.includes('0000000000001510')));
const mh = articleById.get('crisis-aids-last-mh-fire');
assert.ok(mh.sources.some((source) => source.url.includes('10.1016/j.bja.2024.09.022')));
assert.ok(![...articleById.values()].some((article) => article.sources.some((source) => source.url.includes('0000000000001472'))), 'no 2026 perioperative DOI is presented as a new recommendation set');

// Exercise the actual repository loader with a local test fetcher: article chunks remain unloaded until requested.
const requests = [];
const localFetcher = async (input) => {
  const url = new URL(input);
  requests.push(url.pathname);
  const marker = '/encyclopedia_ref_store/';
  const markerIndex = url.pathname.lastIndexOf(marker);
  assert.ok(markerIndex >= 0, 'repository requests stay inside the local encyclopedia folder');
  const relative = url.pathname.slice(markerIndex + marker.length);
  const body = await fs.readFile(path.join(STORE, relative), 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(body) };
};
const repository = createReferenceRepository(localFetcher);
await repository.loadManifest();
assert.equal(repository.cachedDomainCount(), 0, 'manifest does not load article chunks');
await repository.loadSearchIndex();
assert.equal(repository.cachedDomainCount(), 0, 'search index does not load article chunks');
assert.equal(requests.length, 2, 'manifest and search index load separately from domain data');
const firstDomain = manifest.domains[0];
const firstChunk = await repository.loadDomain(firstDomain.id);
assert.equal(firstChunk.domain, firstDomain.id);
assert.equal(repository.cachedDomainCount(), 1, 'only the selected domain is loaded');
const afterFirstLoad = requests.length;
await repository.loadDomain(firstDomain.id);
assert.equal(requests.length, afterFirstLoad, 'reopening a loaded domain uses its in-memory cache');
await repository.loadDomain(manifest.domains[1].id);
assert.equal(repository.cachedDomainCount(), 2, 'a second domain loads only when selected');

// Route integration, cache coverage, licensing, and strict resident-export separation.
const app = await fs.readFile(path.join(ROOT, 'app.js'), 'utf8');
const companion = await fs.readFile(path.join(ROOT, 'companion.js'), 'utf8');
const serviceWorker = await fs.readFile(path.join(ROOT, 'sw.js'), 'utf8');
assert.match(app, /'encyclopedia'/, 'clinical reference route is registered');
assert.match(app, /\['encyclopedia', 'Clinical reference', 'book'\]/, 'clinical reference is reachable from primary navigation');
assert.match(app, /import\('\.\/companion\.js'\)/, 'companion code is dynamically loaded by its route');
assert.match(companion, /loadDomain\(domainId\)/, 'domain loader is explicit and lazy');
for (const domain of manifest.domains) {
  assert.ok(serviceWorker.includes(`./encyclopedia_ref_store/${domain.chunk}`), `${domain.id}: precached for offline use`);
}
assert.ok(serviceWorker.includes("'./companion.js'"));
assert.ok(serviceWorker.includes("'./vendor/minisearch.js'"));
const exportStart = app.indexOf('function makeExportPayload(');
const exportEnd = app.indexOf('\n}', exportStart) + 2;
assert.ok(exportStart >= 0 && exportEnd > exportStart, 'resident export function found');
const exportFunction = app.slice(exportStart, exportEnd);
assert.doesNotMatch(exportFunction, /encyclopedia|monographs|sourceGuideline/i, 'resident JSON payload does not include reference content');
const csvStart = app.indexOf('function recordsToCSV(');
const csvEnd = app.indexOf('\n}', csvStart) + 2;
assert.ok(csvStart >= 0 && csvEnd > csvStart, 'resident CSV export function found');
assert.doesNotMatch(app.slice(csvStart, csvEnd), /encyclopedia|monographs|sourceGuideline/i, 'resident CSV export does not include reference content');
const printStart = app.indexOf('function showResidentPrintReport(');
const printEnd = app.indexOf('\nfunction openImportChoice', printStart);
assert.ok(printStart >= 0 && printEnd > printStart, 'resident print/PDF report function found');
assert.doesNotMatch(app.slice(printStart, printEnd), /encyclopedia|monographs|sourceGuideline/i, 'resident print/PDF report does not include reference content');
const pdCsvStart = app.indexOf('function exportCohortCSV(');
const pdCsvEnd = app.indexOf('\nfunction addWorkbookSheet', pdCsvStart);
assert.ok(pdCsvStart >= 0 && pdCsvEnd > pdCsvStart, 'PD CSV export function found');
assert.doesNotMatch(app.slice(pdCsvStart, pdCsvEnd), /encyclopedia|monographs|sourceGuideline/i, 'PD CSV export does not include reference content');
const pdReportStart = app.indexOf('function buildPDPrintReport(');
const pdReportEnd = app.indexOf('\nfunction exportPDCohortPDF', pdReportStart);
assert.ok(pdReportStart >= 0 && pdReportEnd > pdReportStart, 'PD print/PDF report function found');
assert.doesNotMatch(app.slice(pdReportStart, pdReportEnd), /encyclopedia|monographs|sourceGuideline/i, 'PD print/PDF report does not include reference content');
const vendoredLicense = await fs.readFile(path.join(ROOT, 'vendor/LICENSE-minisearch.txt'), 'utf8');
const sourceLicense = await fs.readFile(path.join(ROOT, 'node_modules/minisearch/LICENSE.txt'), 'utf8');
assert.equal(vendoredLicense, sourceLicense, 'MiniSearch vendor license matches package license');

console.log(`Reference tests passed: ${sourceCounts.monographs} draft monographs / ${manifest.domainCount} lazy-loaded domains / ${sourceCounts.sources} HTTPS source links.`);
console.log('Offline chunk caching, MiniSearch search, citation safeguards, and resident-export exclusion verified.');
