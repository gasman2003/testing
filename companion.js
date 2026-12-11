const ENCYCLOPEDIA_BASE = new URL('./encyclopedia_ref_store/', import.meta.url);
const MINI_SEARCH_OPTIONS = {
  fields: ['title', 'summary', 'keywords', 'domainTitle'],
  storeFields: ['id', 'domain', 'domainTitle', 'title', 'summary', 'keywords', 'preparedDate', 'sourceGuideline'],
  searchOptions: { boost: { title: 4, keywords: 3, domainTitle: 2, summary: 1 }, prefix: true, fuzzy: 0.2 }
};
const SAFE_ARTICLE_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'UL', 'OL', 'LI', 'STRONG', 'EM', 'DEL',
  'CODE', 'PRE', 'BLOCKQUOTE', 'A', 'HR', 'BR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD'
]);

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function safeReferenceURL(value) {
  try {
    const url = new URL(String(value || ''), import.meta.url);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}
function domainAccent(value) {
  return /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : '#128b78';
}

/** A tiny repository that keeps the manifest/search list separate from article bodies. */
export function createReferenceRepository(fetcher = (...args) => fetch(...args)) {
  let manifestPromise = null;
  let searchIndexPromise = null;
  const domainPromises = new Map();

  async function readJSON(url) {
    const response = await fetcher(url, { credentials: 'same-origin' });
    if (!response || response.ok === false) {
      throw new Error(`Could not load reference data (${response?.status || 'network error'}).`);
    }
    return response.json();
  }
  function loadManifest() {
    if (!manifestPromise) {
      manifestPromise = readJSON(new URL('manifest.json', ENCYCLOPEDIA_BASE)).catch((error) => {
        manifestPromise = null;
        throw error;
      });
    }
    return manifestPromise;
  }
  function loadSearchIndex() {
    if (!searchIndexPromise) {
      searchIndexPromise = readJSON(new URL('search-index.json', ENCYCLOPEDIA_BASE)).catch((error) => {
        searchIndexPromise = null;
        throw error;
      });
    }
    return searchIndexPromise;
  }
  async function loadDomain(domainId) {
    if (domainPromises.has(domainId)) return domainPromises.get(domainId);
    const pending = (async () => {
      const manifest = await loadManifest();
      const domain = manifest.domains?.find((item) => item.id === domainId);
      if (!domain || typeof domain.chunk !== 'string') throw new Error('That reference domain is not in the manifest.');
      const url = new URL(domain.chunk, ENCYCLOPEDIA_BASE);
      const chunk = await readJSON(url);
      if (chunk.domain !== domainId || !Array.isArray(chunk.articles)) {
        throw new Error('The reference domain file did not match its manifest entry.');
      }
      return chunk;
    })();
    domainPromises.set(domainId, pending);
    try {
      return await pending;
    } catch (error) {
      domainPromises.delete(domainId);
      throw error;
    }
  }
  return {
    loadManifest,
    loadSearchIndex,
    loadDomain,
    cachedDomainCount: () => domainPromises.size
  };
}

function sanitizeArticleHTML(markup, articleTitle = '') {
  const template = document.createElement('template');
  template.innerHTML = typeof markup === 'string' ? markup : '';
  const nodes = [...template.content.querySelectorAll('*')];
  for (const node of nodes) {
    if (!SAFE_ARTICLE_TAGS.has(node.tagName)) {
      node.remove();
      continue;
    }
    const href = node.tagName === 'A' ? safeReferenceURL(node.getAttribute('href')) : null;
    for (const attribute of [...node.attributes]) node.removeAttribute(attribute.name);
    if (node.tagName === 'A') {
      if (!href) {
        node.replaceWith(...node.childNodes);
        continue;
      }
      node.setAttribute('href', href);
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  }
  const firstHeading = template.content.querySelector('h1');
  if (firstHeading && firstHeading.textContent.trim().toLowerCase() === String(articleTitle).trim().toLowerCase()) {
    firstHeading.remove();
  }
  return template.innerHTML;
}

function searchIcon() {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>';
}
function bookIcon() {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20"/><path d="M8 7h8M8 10h8"/></svg>';
}
function warningIcon() {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 4.3 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/></svg>';
}
function domainButton(domain, selected = false) {
  const accent = domainAccent(domain.accent);
  return `<button class="ency-domain-link ${selected ? 'is-active' : ''}" type="button" data-ency-action="domain" data-domain-id="${escapeHTML(domain.id)}" aria-current="${selected ? 'true' : 'false'}" style="--ency-accent:${accent}">
    <span class="ency-domain-dot" aria-hidden="true"></span><span class="ency-domain-copy"><strong>${escapeHTML(domain.title)}</strong><small>${Number(domain.count) || 0} references</small></span>
  </button>`;
}
function articleCard(article, actionLabel = 'Open reference') {
  return `<article class="ency-article-card">
    <div class="ency-article-card-meta"><span>${escapeHTML(article.domainTitle || article.domain || '')}</span><span class="ency-draft-chip">Draft · validation pending</span></div>
    <h3>${escapeHTML(article.title)}</h3><p>${escapeHTML(article.summary)}</p>
    <button class="ency-open-btn" type="button" data-ency-action="article" data-article-id="${escapeHTML(article.id)}">${escapeHTML(actionLabel)} <span aria-hidden="true">→</span></button>
  </article>`;
}

/** Mounts the companion into EtherLog's route container. Article chunks load only when selected. */
export async function mountEncyclopedia(root) {
  if (!root) return;
  const repository = createReferenceRepository();
  const state = {
    manifest: null,
    searchEngine: null,
    searchDocs: [],
    query: '',
    view: 'overview',
    domainId: null,
    article: null,
    returnView: 'overview',
    returnDomainId: null,
    returnQuery: ''
  };

  root.innerHTML = `
    <section class="ency-app" aria-label="Static clinical reference companion">
      <div class="ency-warning" role="note">
        <span class="ency-warning-icon">${warningIcon()}</span>
        <div><strong>Educational drafts — awaiting clinical and HMC validation</strong>
          <p>Not a care standard, treatment order, prescribing aid, or emergency protocol. Verify each item against current HMC policy, the applicable jurisdiction, and your supervising clinician. Use approved local crisis cards and dosing references for urgent care.</p>
        </div>
      </div>
      <div class="ency-search-row">
        <label class="ency-search-box">${searchIcon()}<span class="visually-hidden">Search clinical references</span><input type="search" data-ency-search autocomplete="off" placeholder="Search topics, drugs, procedures, or keywords…" aria-label="Search clinical references" disabled></label>
        <button class="ency-clear-search" type="button" data-ency-action="clear-search" hidden>Clear</button>
      </div>
      <div class="ency-layout">
        <aside class="ency-domain-panel" aria-label="Reference domains">
          <div class="ency-domain-heading"><span>Browse</span><strong data-ency-domain-count>Loading domains…</strong></div>
          <button class="ency-domain-link is-active" type="button" data-ency-action="all" aria-current="true"><span class="ency-domain-dot" aria-hidden="true"></span><span class="ency-domain-copy"><strong>All references</strong><small>Search all domains</small></span></button>
          <div class="ency-domain-list" data-ency-domains><p class="ency-loading-copy">Loading domain list…</p></div>
          <p class="ency-offline-note">${bookIcon()} Offline-ready once this app shell is installed.</p>
        </aside>
        <section class="ency-content" data-ency-content aria-live="polite" aria-busy="true">
          <div class="ency-loading-state"><span class="ency-loading-spinner" aria-hidden="true"></span><p>Preparing the local search index…</p></div>
        </section>
      </div>
      <p class="ency-footnote">Reference data is kept separate from resident records and is never included in resident JSON, CSV, or print/PDF portfolio exports.</p>
    </section>`;

  const domainList = root.querySelector('[data-ency-domains]');
  const content = root.querySelector('[data-ency-content]');
  const searchInput = root.querySelector('[data-ency-search]');
  const clearButton = root.querySelector('[data-ency-action="clear-search"]');
  if (!domainList || !content || !searchInput) return;

  function setContent(markup, busy = false) {
    if (!root.isConnected) return;
    content.innerHTML = markup;
    content.setAttribute('aria-busy', String(busy));
  }
  function renderDomainNavigation() {
    if (!state.manifest || !root.isConnected) return;
    const selected = state.view === 'domain' ? state.domainId : null;
    root.querySelector('[data-ency-domain-count]').textContent = `${state.manifest.domainCount} domains · ${state.manifest.monographCount} drafts`;
    root.querySelector('[data-ency-action="all"]')?.classList.toggle('is-active', state.view === 'overview');
    root.querySelector('[data-ency-action="all"]')?.setAttribute('aria-current', state.view === 'overview' ? 'true' : 'false');
    domainList.innerHTML = state.manifest.domains.map((domain) => domainButton(domain, selected === domain.id)).join('');
  }
  function renderOverview() {
    const domains = state.manifest.domains;
    const cards = domains.map((domain) => {
      const accent = domainAccent(domain.accent);
      return `<button class="ency-domain-card" type="button" data-ency-action="domain" data-domain-id="${escapeHTML(domain.id)}" style="--ency-accent:${accent}">
        <span class="ency-domain-card-top"><span class="ency-domain-dot" aria-hidden="true"></span><span>${Number(domain.count) || 0} drafts</span></span>
        <strong>${escapeHTML(domain.title)}</strong><small>${escapeHTML(domain.summary)}</small>
      </button>`;
    }).join('');
    setContent(`<div class="ency-overview">
      <div class="ency-overview-head"><div class="ency-overview-icon">${bookIcon()}</div><div><span class="ency-eyebrow">Offline reference collection</span><h2>Clinical reference companion</h2><p>Search or browse ${state.manifest.monographCount} educational draft monographs across ${state.manifest.domainCount} domains. Article bodies load only when you open a domain or result.</p></div></div>
      <div class="ency-stats"><div><strong>${state.manifest.monographCount}</strong><span>draft monographs</span></div><div><strong>${state.manifest.domainCount}</strong><span>lazy-loaded domains</span></div><div><strong>0</strong><span>resident records affected</span></div></div>
      <div class="ency-domain-grid">${cards}</div>
    </div>`);
  }
  function renderSearchResults() {
    const query = state.query.trim();
    if (!query) {
      if (state.view === 'domain' && state.domainId) { showDomain(state.domainId); return; }
      return renderOverview();
    }
    const results = state.searchEngine.search(query).filter((item) => !state.domainId || item.domain === state.domainId);
    const domainLabel = state.domainId ? ` in ${escapeHTML(state.manifest.domains.find((domain) => domain.id === state.domainId)?.title || '')}` : '';
    if (!results.length) {
      setContent(`<div class="ency-empty"><div class="ency-empty-icon">${searchIcon()}</div><h2>No matches found</h2><p>Try a broader term, a common abbreviation, or another domain.</p><button class="ency-open-btn" type="button" data-ency-action="clear-search">Clear search</button></div>`);
      return;
    }
    setContent(`<div class="ency-results-head"><div><span class="ency-eyebrow">Search results${domainLabel}</span><h2>${results.length} match${results.length === 1 ? '' : 'es'}</h2><p>Results are matched against titles, summaries, keywords, and domain names.</p></div></div><div class="ency-result-list">${results.slice(0, 40).map((item) => articleCard(item)).join('')}</div>${results.length > 40 ? '<p class="ency-results-limit">Showing the 40 highest-ranked matches.</p>' : ''}`);
  }
  async function showDomain(domainId) {
    const domain = state.manifest.domains.find((item) => item.id === domainId);
    if (!domain) return;
    state.view = 'domain';
    state.domainId = domainId;
    state.article = null;
    state.query = '';
    searchInput.value = '';
    clearButton.hidden = true;
    renderDomainNavigation();
    setContent(`<div class="ency-loading-state"><span class="ency-loading-spinner" aria-hidden="true"></span><p>Loading ${escapeHTML(domain.title)}…</p></div>`, true);
    try {
      const chunk = await repository.loadDomain(domainId);
      if (!root.isConnected) return;
      const cards = chunk.articles.map((article) => articleCard({ ...article, domainTitle: domain.title })).join('');
      setContent(`<div class="ency-results-head"><div><span class="ency-eyebrow">Reference domain</span><h2>${escapeHTML(domain.title)}</h2><p>${escapeHTML(domain.summary)} · ${chunk.articles.length} draft monographs</p></div></div><div class="ency-result-list">${cards}</div>`);
    } catch (error) {
      setContent(`<div class="ency-error"><h2>Could not load this domain</h2><p>${escapeHTML(error.message || 'Reference files are unavailable.')}</p><button class="ency-open-btn" type="button" data-ency-action="retry-domain" data-domain-id="${escapeHTML(domainId)}">Try again</button></div>`);
    }
  }
  async function showArticle(articleId) {
    const doc = state.searchDocs.find((item) => item.id === articleId);
    if (!doc) return;
    const priorView = state.view === 'article' ? state.returnView : state.view;
    state.returnView = priorView;
    state.returnDomainId = state.domainId;
    state.returnQuery = state.query;
    state.article = null;
    setContent(`<div class="ency-loading-state"><span class="ency-loading-spinner" aria-hidden="true"></span><p>Opening draft reference…</p></div>`, true);
    try {
      const chunk = await repository.loadDomain(doc.domain);
      if (!root.isConnected) return;
      const article = chunk.articles.find((item) => item.id === articleId);
      if (!article) throw new Error('This monograph is not present in its domain file.');
      state.view = 'article';
      state.domainId = article.domain;
      state.article = article;
      renderDomainNavigation();
      const sourceLinks = (article.sources || []).map((source) => {
        const url = safeReferenceURL(source.url);
        return `<li>${url ? `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.title)}</a>` : escapeHTML(source.title)}</li>`;
      }).join('');
      const body = sanitizeArticleHTML(article.html, article.title);
      setContent(`<article class="ency-monograph">
        <button class="ency-back-btn" type="button" data-ency-action="back">← <span>Back to results</span></button>
        <div class="ency-monograph-header"><div class="ency-article-card-meta"><span>${escapeHTML(article.domainTitle || doc.domainTitle)}</span><span class="ency-draft-chip">Draft · awaiting clinical validation</span></div><h2>${escapeHTML(article.title)}</h2><p class="ency-monograph-summary">${escapeHTML(article.summary)}</p><div class="ency-monograph-meta"><span>Prepared ${escapeHTML(article.preparedDate || 'date not supplied')}</span><span>${escapeHTML(article.audience || 'Anesthesia trainees and perioperative clinicians')}</span></div></div>
        <div class="ency-inline-warning" role="note">Educational content only. Do not use as a treatment order, dose source, validated decision rule, or replacement for current HMC policy and supervision.</div>
        <section class="ency-source-meta"><h3>Source framework</h3><p>${escapeHTML(article.sourceGuideline || 'See the linked source list; metadata may be incomplete.')}</p></section>
        <div class="ency-monograph-body">${body}</div>
        <section class="ency-source-list"><h3>References and source links</h3><ul>${sourceLinks || '<li>No source links were supplied.</li>'}</ul></section>
      </article>`);
    } catch (error) {
      setContent(`<div class="ency-error"><h2>Could not open this monograph</h2><p>${escapeHTML(error.message || 'Reference files are unavailable.')}</p><button class="ency-open-btn" type="button" data-ency-action="article" data-article-id="${escapeHTML(articleId)}">Try again</button></div>`);
    }
  }
  function backToResults() {
    state.article = null;
    state.view = state.returnView || 'overview';
    state.domainId = state.returnDomainId;
    state.query = state.returnQuery;
    searchInput.value = state.query;
    clearButton.hidden = !state.query;
    renderDomainNavigation();
    if (state.view === 'domain' && state.domainId) {
      if (state.query.trim()) renderSearchResults();
      else showDomain(state.domainId);
    } else if (state.query.trim()) renderSearchResults();
    else renderOverview();
  }

  root.addEventListener('input', (event) => {
    if (event.target !== searchInput) return;
    state.query = searchInput.value;
    clearButton.hidden = !state.query;
    if (state.view === 'article') state.view = state.domainId ? 'domain' : 'overview';
    if (state.view === 'domain') {
      // Search within the selected domain when the query is entered from its listing.
      state.query = searchInput.value;
      renderSearchResults();
      return;
    }
    state.view = state.query.trim() ? 'search' : 'overview';
    if (!state.query.trim()) state.domainId = null;
    renderDomainNavigation();
    renderSearchResults();
  });
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-ency-action]');
    if (!button) return;
    event.preventDefault();
    const action = button.dataset.encyAction;
    if (action === 'all') {
      state.view = 'overview'; state.domainId = null; state.article = null; state.query = '';
      searchInput.value = ''; clearButton.hidden = true; renderDomainNavigation(); renderOverview();
    } else if (action === 'domain' || action === 'retry-domain') {
      showDomain(button.dataset.domainId);
    } else if (action === 'article') {
      showArticle(button.dataset.articleId);
    } else if (action === 'clear-search') {
      state.query = ''; state.domainId = null; state.article = null; state.view = 'overview';
      searchInput.value = ''; clearButton.hidden = true; renderDomainNavigation(); renderOverview(); searchInput.focus();
    } else if (action === 'back') {
      backToResults();
    } else if (action === 'reload') {
      location.reload();
    }
  });

  try {
    const [manifest, searchData] = await Promise.all([repository.loadManifest(), repository.loadSearchIndex()]);
    if (!root.isConnected) return;
    if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.domains) || !Array.isArray(searchData.documents) || typeof searchData.index !== 'string') {
      throw new Error('The local reference manifest or search index has an unsupported format.');
    }
    const miniSearchModule = await import('./vendor/minisearch.js');
    const MiniSearch = globalThis.MiniSearch || miniSearchModule.default;
    if (typeof MiniSearch?.loadJSON !== 'function') throw new Error('The offline search library did not initialize.');
    state.manifest = manifest;
    state.searchDocs = searchData.documents;
    state.searchEngine = MiniSearch.loadJSON(searchData.index, MINI_SEARCH_OPTIONS);
    searchInput.disabled = false;
    renderDomainNavigation();
    renderOverview();
  } catch (error) {
    if (!root.isConnected) return;
    setContent(`<div class="ency-error"><h2>Reference library unavailable</h2><p>${escapeHTML(error.message || 'Could not load the local reference index.')}</p><p>Check that the EtherLog package is complete and try reopening this screen.</p><button class="ency-open-btn" type="button" data-ency-action="reload">Reload EtherLog</button></div>`);
  }
}
