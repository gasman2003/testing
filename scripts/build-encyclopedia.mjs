import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';
import MiniSearch from 'minisearch';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const STORE = path.join(ROOT, 'encyclopedia_ref_store');
const CHUNKS = path.join(STORE, 'chunks');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_RE = /\b(?:19|20)\d{2}\b/;
const DOMAIN_META = [
  ['preop-optimization','Pre-op optimization','#17b89a','Risk assessment, medication planning, and comorbidity optimization.'],
  ['equipment-physics-monitoring','Equipment, physics & monitoring','#3a9fdb','Workstation readiness, monitoring, signal quality, and procedural safety.'],
  ['pharmacology-comprehensive','Comprehensive pharmacology','#9169d7','Anesthetic drugs, analgesia, reversal, infusions, and toxicity prevention.'],
  ['airway-management','Airway management','#e37857','Airway assessment, oxygenation, intubation, extubation, and rescue planning.'],
  ['regional-neuraxial','Regional & neuraxial','#28a9b6','Neuraxial techniques, peripheral blocks, anticoagulation, and complications.'],
  ['pocus-perioperative','Perioperative POCUS','#23b9ad','Focused cardiac, lung, gastric, trauma, and vascular ultrasound.'],
  ['general-ortho-uro-ent-ophtho','General, ortho, uro, ENT & ophthalmic','#d59631','Procedure-specific planning across general, orthopedic, urologic, ENT, and eye surgery.'],
  ['obstetric-anesthesia','Obstetric anesthesia','#df668d','Labor, cesarean, hypertensive disorders, hemorrhage, and maternal emergencies.'],
  ['pediatric-neonatal','Pediatric & neonatal','#3fa6ce','Developmental physiology, pediatric airway, dosing, and neonatal risk.'],
  ['cardiothoracic-vascular','Cardiothoracic & vascular','#d35665','Cardiac surgery, valvular physiology, mechanical support, thoracic, and vascular care.'],
  ['neuroanesthesia-trauma-burns','Neuroanesthesia, trauma & burns','#7656cc','Brain injury, neurovascular surgery, trauma resuscitation, and burns.'],
  ['nora-ambulatory','NORA & ambulatory','#5876d8','MRI, interventional suites, endoscopy, ECT, and ambulatory recovery.'],
  ['sicu-critical-care','SICU & critical care','#cc5a71','Ventilation, shock, renal support, airway procedures, and neurologic death/donation.'],
  ['acute-chronic-pain-crisis','Acute, chronic pain & crisis','#a65fca','Analgesia, PCA, catheter troubleshooting, chronic pain, and crisis cognitive aids.']
].map(([id,title,accent,summary])=>({id,title,accent,summary}));
const miniSearchOptions = {
  fields:['title','summary','keywords','domainTitle'],
  storeFields:['id','domain','domainTitle','title','summary','keywords','preparedDate','sourceGuideline'],
  searchOptions:{boost:{title:4,keywords:3,domainTitle:2,summary:1},prefix:true,fuzzy:0.2}
};

function assert(condition, message) { if (!condition) throw new Error(message); }
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function safeHttpURL(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {}
  return null;
}
function plainText(markdown) {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1 ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g,'$1 ')
    .replace(/^\s{0,3}#{1,6}\s+/gm,'')
    .replace(/^[\s>*+-]+/gm,' ')
    .replace(/[`*_~]/g,'')
    .replace(/\s+/g,' ')
    .trim();
}
const safeMarkdownRenderer = new marked.Renderer();
safeMarkdownRenderer.html = ({text}) => escapeHTML(text);
safeMarkdownRenderer.link = ({href,title,text}) => {
  const url = safeHttpURL(href);
  if (!url) return escapeHTML(text);
  const titleAttribute = title ? ` title="${escapeHTML(title)}"` : '';
  return `<a href="${escapeHTML(url)}"${titleAttribute} target="_blank" rel="noopener noreferrer">${escapeHTML(text)}</a>`;
};
safeMarkdownRenderer.image = ({text}) => escapeHTML(text);

function validateArticle(file, frontmatter, body, expectedDomain, ids) {
  const p = frontmatter;
  for (const field of ['id','domain','title','summary','contentStatus','preparedDate','sourceGuideline']) {
    assert(typeof p[field] === 'string' && p[field].trim(), `${file}: missing required front matter field ${field}`);
  }
  assert(p.contentStatus.toLowerCase().includes('draft') && p.contentStatus.toLowerCase().includes('validation'), `${file}: contentStatus must visibly mark a draft awaiting validation`);
  assert(p.domain === expectedDomain, `${file}: domain must be ${expectedDomain}`);
  assert(!ids.has(p.id), `${file}: duplicate monograph id ${p.id}`);
  ids.add(p.id);
  assert(DATE_RE.test(p.preparedDate), `${file}: preparedDate must be YYYY-MM-DD`);
  const parsedDate = new Date(`${p.preparedDate}T00:00:00Z`);
  assert(!Number.isNaN(parsedDate.valueOf()) && parsedDate.toISOString().slice(0,10) === p.preparedDate, `${file}: invalid preparedDate`);
  assert(Array.isArray(p.keywords) && p.keywords.length >= 2, `${file}: add at least two keywords`);
  assert(Array.isArray(p.sources) && p.sources.length >= 1, `${file}: add at least one source`);
  const citationMetadata = [p.sourceGuideline, ...p.sources.map(source => source.title || '')].join(' ');
  assert(YEAR_RE.test(citationMetadata), `${file}: sourceGuideline or a source title must include a publication/amendment year`);
  for (const source of p.sources) {
    assert(typeof source.title === 'string' && source.title.trim(), `${file}: each source needs a title`);
    const safeURL = typeof source.url === 'string' ? safeHttpURL(source.url) : null;
    assert(safeURL && new URL(safeURL).protocol === 'https:', `${file}: source URLs must be absolute HTTPS URLs`);
  }
  for (const section of ['## Clinical frame','## Bedside workflow','## Safety and limitations','## Handoff and documentation','## Educational status']) {
    assert(body.includes(section), `${file}: missing required section ${section}`);
  }
  assert(body.trim().length >= 900, `${file}: monograph body is too short to be a complete reference`);
}

await fs.mkdir(CHUNKS,{recursive:true});
const ids = new Set();
const allSearchDocs = [];
const builtDomains = [];
let total = 0;

for (const {id,title,accent,summary} of DOMAIN_META) {
  const dir = path.join(STORE,id);
  const entries = await fs.readdir(dir).catch(()=>[]);
  const files = entries.filter(name=>name.endsWith('.md')).sort();
  assert(files.length >= 4, `${id}: expected at least four monographs, found ${files.length}`);
  const articles = [];
  for (const filename of files) {
    const file = path.join(dir,filename);
    const source = await fs.readFile(file,'utf8');
    const parsed = matter(source);
    validateArticle(file,parsed.data,parsed.content,id,ids);
    const html = await marked.parse(parsed.content,{gfm:true,breaks:false,renderer:safeMarkdownRenderer});
    const keywords = parsed.data.keywords.map(String);
    const article = {
      id: parsed.data.id,
      domain: id,
      domainTitle: title,
      title: parsed.data.title,
      summary: parsed.data.summary,
      keywords,
      contentStatus: parsed.data.contentStatus,
      preparedDate: parsed.data.preparedDate,
      sourceGuideline: parsed.data.sourceGuideline,
      sources: parsed.data.sources,
      audience: parsed.data.audience || 'Anesthesia trainees and perioperative clinicians',
      plainText: plainText(parsed.content),
      html
    };
    articles.push(article);
    allSearchDocs.push({
      id: article.id,
      domain: article.domain,
      domainTitle: article.domainTitle,
      title: article.title,
      summary: article.summary,
      keywords: keywords.join(' '),
      preparedDate: article.preparedDate,
      sourceGuideline: article.sourceGuideline
    });
  }
  const chunkFile = `chunks/${id}.json`;
  await fs.writeFile(path.join(STORE,chunkFile),JSON.stringify({schemaVersion:1,domain:id,domainTitle:title,generatedAt:new Date().toISOString(),articles},null,0),'utf8');
  builtDomains.push({id,title,accent,summary,count:articles.length,chunk:chunkFile,monographs:articles.map(({id,title,summary,keywords,preparedDate,sourceGuideline})=>({id,title,summary,keywords,preparedDate,sourceGuideline}))});
  total += articles.length;
}

assert(builtDomains.length === 14, `Expected 14 domains, found ${builtDomains.length}`);
const indexer = new MiniSearch(miniSearchOptions);
indexer.addAll(allSearchDocs);
const buildTimestamp = new Date().toISOString();
await fs.writeFile(path.join(STORE,'manifest.json'),JSON.stringify({schemaVersion:1,generatedAt:buildTimestamp,monographCount:total,domainCount:builtDomains.length,domains:builtDomains.map(({monographs,...domain})=>domain)},null,2),'utf8');
await fs.writeFile(path.join(STORE,'search-index.json'),JSON.stringify({schemaVersion:1,generatedAt:buildTimestamp,monographCount:total,documents:allSearchDocs,index:JSON.stringify(indexer)},null,0),'utf8');
console.log(`Encyclopedia built: ${total} draft monographs / ${builtDomains.length} lazy-loaded domain chunks / ${ids.size} unique IDs.`);
console.log(`Reference store: ${path.relative(ROOT,STORE)} · searchable documents: ${allSearchDocs.length}.`);
