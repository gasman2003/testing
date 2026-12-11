import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { Window } from 'happy-dom';
import {
  TOOLKIT_TABS,
  SOURCE_CHECK_DATE,
  calculateClinicalTool,
  handleClinicalToolChange,
  renderClinicalTools,
  restoreClinicalToolDrafts
} from '../clinical-tools.js';
import {
  companionSessionStore,
  clearClinicalToolSession,
  getClinicalToolDraft,
  saveClinicalToolDraft,
  setClinicalToolTab
} from '../companion_session_store/index.js';

const window = new Window({ url: 'https://etherlog.test/' });
const originalFormData = globalThis.FormData;
globalThis.FormData = window.FormData;
const allPointOnePpossum = Object.fromEntries([
  'phys_age','phys_cardiac','phys_respiratory','phys_sbp','phys_pulse','phys_gcs',
  'phys_hb','phys_wbc','phys_urea','phys_sodium','phys_potassium','phys_ecg',
  'op_severity','op_count','op_bloodloss','op_contamination','op_malignancy','op_urgency'
].map((key) => [key,'1']));
function visibleText(html) {
  const node = window.document.createElement('div');
  node.innerHTML = html;
  return node.textContent.replace(/\s+/g,' ').trim();
}
function assertContains(html, pattern, message) {
  assert.match(visibleText(html), pattern, message);
}

try {
  assert.equal(SOURCE_CHECK_DATE, '2026-12-10', 'source stamp reflects the actual review date in the current session');
  assert.deepEqual(TOOLKIT_TABS.map(([key]) => key), ['risk','liver-neuro','pediatric','medications','hemostasis','crisis']);

  const sort = calculateClinicalTool('sort', { age:'80', asa:'V', urgency:'immediate', specialty:'yes', severity:'xmajor', cancer:'yes' });
  assertContains(sort, /Risk score\s*9\.884/);
  assertContains(sort, /92\.54%/);
  assertContains(calculateClinicalTool('sort', {}), /Age is required/);

  const possum = calculateClinicalTool('ppossum', allPointOnePpossum);
  assertContains(possum, /Physiological score\s*12/);
  assertContains(possum, /Operative severity score\s*6/);
  assertContains(possum, /0\.22%/);
  assertContains(calculateClinicalTool('ppossum', {}), /all 12 physiological and 6 operative variables/i);
  assertContains(calculateClinicalTool('ppossum', { ...allPointOnePpossum, phys_age:'3' }), /valid 1 \/ 2 \/ 4 \/ 8 point category/i);

  assertContains(calculateClinicalTool('ariscat', { age:'50', spo2:'98', infection:'no', hb:'12', incision:'peripheral', duration:'lt2', emergency:'no' }), /ARISCAT points\s*0[\s\S]*1\.6%/);
  assertContains(calculateClinicalTool('rcri', {}), /RCRI\s*0[\s\S]*0\.4%/);
  assertContains(calculateClinicalTool('apfel', {}), /Apfel factors\s*0\/4[\s\S]*10%/);
  assertContains(calculateClinicalTool('osmrs', { bmi:'50', age:'45', male:'yes', hypertension:'yes', pe:'yes' }), /OS-MRS\s*5\/5[\s\S]*Bariatric class\s*C/);
  assertContains(calculateClinicalTool('osmrs', { bmi:'50', age:'45', male:'maybe', hypertension:'yes', pe:'yes' }), /valid sex criterion/i);
  assertContains(calculateClinicalTool('cfs', { cfs:'5', cfsAge:'under65' }), /generally not validated/i);
  assertContains(calculateClinicalTool('cfs', { cfs:'5.5', cfsAge:'65plus' }), /must be an integer/i);

  assertContains(calculateClinicalTool('child', { bilirubin:'low', albumin:'high', inr:'low', ascites:'none', encephalopathy:'none' }), /Child–Pugh total\s*5\/15[\s\S]*Class\s*A/);
  assertContains(calculateClinicalTool('meld3', { bilirubin:'1', creatinine:'1', inr:'1', sodium:'137', albumin:'3.5', female:'0', adult:'adult' }), /MELD 3\.0\s*6/);
  assertContains(calculateClinicalTool('meld3', { bilirubin:'1', creatinine:'1', inr:'1', sodium:'137', albumin:'3.5', female:'0', adult:'under12' }), /use the official age-appropriate OPTN adolescent formula or PELD/i);
  assertContains(calculateClinicalTool('meldna', { bilirubin:'1', creatinine:'1', inr:'1', sodium:'137' }), /MELD-Na · historical\s*6/);

  assertContains(calculateClinicalTool('gcs', { eye:'nt', verbal:'5', motor:'6' }), /Enter the reason for each component marked not testable/);
  assertContains(calculateClinicalTool('gcs', { eye:'nt', eyeReason:'swelling', verbal:'5', motor:'6' }), /Sum\s*Not calculated/);
  assertContains(calculateClinicalTool('gcs', { eye:'4', verbal:'5', motor:'6' }), /GCS total\s*15\/15/);
  assertContains(calculateClinicalTool('gcs', { eye:'bad', verbal:'5', motor:'6' }), /Select valid eye, verbal, and motor components/i);
  assertContains(calculateClinicalTool('airway', { age:'3.5', tubeType:'both' }), /Cuffed ETT ID estimate\s*4\.5 mm[\s\S]*Uncuffed ETT ID estimate\s*5\.0 mm/);
  assertContains(calculateClinicalTool('airway', { age:'1', tubeType:'cuffed' }), /not formula-estimated/i);
  assertContains(calculateClinicalTool('fluids', { weight:'20' }), /4–2–1 hourly estimate\s*60 mL\/h[\s\S]*1500 mL\/day/);

  assertContains(calculateClinicalTool('pals', { weight:'20', drug:'epi' }), /0\.2 mg[\s\S]*2 mL/);
  assertContains(calculateClinicalTool('pals', { weight:'120', drug:'adenosineSecond' }), /12 mg/);
  assertContains(calculateClinicalTool('pals', { weight:'100', drug:'amioSubsequent' }), /150 mg/);
  assertContains(calculateClinicalTool('pediatric-anaphylaxis', { ageGroup:'6moTo6', concentration:'1' }), /0\.15 mg[\s\S]*0\.15 mL/);
  assertContains(calculateClinicalTool('pediatric-anaphylaxis', { ageGroup:'under6mo', concentration:'1' }), /0\.1–0\.15 mg[\s\S]*0\.1–0\.15 mL/);
  assertContains(calculateClinicalTool('custom-dose', { weight:'10', dosePerKg:'0.1', doseUnit:'mg', maxDose:'0.8', concentration:'0.2' }), /0\.8 mg[\s\S]*4 mL/);

  assertContains(calculateClinicalTool('concentration', { format:'percent', labelValue:'1', volume:'10' }), /10 mg\/mL[\s\S]*100 mg/);
  assertContains(calculateClinicalTool('concentration', { format:'ratio', labelValue:'1000', volume:'1' }), /1 mg\/mL/);
  assertContains(calculateClinicalTool('medication-record', { medication:'Test med', dose:'5 mg', route:'IV', strength:'1 mg/mL', source:'Local policy 1', checkedDate:'2026-12-10' }), /Not marked · verify before use/);
  assert.doesNotMatch(calculateClinicalTool('medication-record', { medication:'<img src=x onerror=alert(1)>', dose:'1', route:'IV', strength:'1', source:'x', checkedDate:'2026-12-10' }), /<img/i, 'free text is HTML-escaped');
  assertContains(calculateClinicalTool('la', { weight:'70', basis:'actual', volume_lidoPlain:'10' }), /Combined fraction\s*33\.3%/);
  assertContains(calculateClinicalTool('la', { weight:'70', basis:'actual', volume_lidoPlain:'10', conc_lidoPlain:'0' }), /positive prepared concentration/i);
  assertContains(calculateClinicalTool('infusion', { weight:'70', concentration:'0.1', dose:'0.1', unit:'mcgkgmin' }), /Pump rate\s*4\.2 mL\/h/);
  assertContains(calculateClinicalTool('opioid', { from:'morphinePO', to:'oxycodonePO', daily:'30', reduction:'25' }), /Arithmetic after selected reduction\s*15 mg\/24 h/);
  assertContains(calculateClinicalTool('pca', { concentration:'1', bolus:'1', lockout:'15', basal:'0', clinicianBoluses:'0', clinicianDose:'0' }), /Theoretical maximum access\s*4 mg\/h/);
  assertContains(calculateClinicalTool('rotem', { platform:'rotem', bleeding:'yes', initiation:'prolonged', propagation:'notKnown', fibrin:'notKnown', strength:'notKnown', lysis:'notKnown' }), /prioritize source control/i);
  assertContains(calculateClinicalTool('rotem', { platform:'unknown', bleeding:'yes', initiation:'prolonged', propagation:'notKnown', fibrin:'notKnown', strength:'notKnown', lysis:'notKnown' }), /valid platform/i);

  const riskHTML = renderClinicalTools('risk');
  assert.match(riskHTML, /Prytherch et al\. POSSUM and Portsmouth POSSUM for predicting mortality/i, 'P-POSSUM lists the corrected paper');
  assert.match(riskHTML, /href="https:\/\/doi\.org\/10\.1046\/j\.1365-2168\.1998\.00840\.x"/, 'P-POSSUM links to the corrected DOI');
  assert.match(riskHTML, /pmc\.ncbi\.nlm\.nih\.gov\/articles\/PMC6714938/);
  assert.match(riskHTML, /CC BY-NC 4\.0/);
  assert.doesNotMatch(riskHTML, /data-clinical-tool="caprini"/, 'Caprini questions remain link-only pending license compatibility');
  assert.match(riskHTML, /STOP-Bang[\s\S]*official link only/);
  assert.match(riskHTML, /Clinical Frailty Scale[\s\S]*numeric entry only/);
  const riskRoot = window.document.createElement('div');
  riskRoot.innerHTML = riskHTML;
  const allIds = [...riskRoot.querySelectorAll('[id]')].map((element) => element.id);
  assert.equal(new Set(allIds).size, allIds.length, 'tool form IDs are scoped and unique on the page');
  for (const label of riskRoot.querySelectorAll('label[for]')) assert.ok(riskRoot.querySelector(`[id="${label.htmlFor}"]`), `label target ${label.htmlFor} exists`);
  for (const link of riskRoot.querySelectorAll('a[href]')) assert.match(link.href, /^https:\/\//, 'external references use HTTPS');
  for (const [tabKey] of TOOLKIT_TABS) {
    const tabRoot = window.document.createElement('div');
    tabRoot.innerHTML = renderClinicalTools(tabKey);
    const ids = [...tabRoot.querySelectorAll('[id]')].map((element) => element.id);
    assert.equal(new Set(ids).size, ids.length, `${tabKey} tab has unique IDs`);
    for (const label of tabRoot.querySelectorAll('label[for]')) assert.ok(tabRoot.querySelector(`[id="${label.htmlFor}"]`), `${tabKey} label target ${label.htmlFor} exists`);
  }

  const pediatricHTML = renderClinicalTools('pediatric');
  assert.match(pediatricHTML, /Adenosine · first dose for tachycardia/);
  assert.match(pediatricHTML, /Pediatric anaphylaxis · age-based IM reference/);
  assert.match(pediatricHTML, /2025 AHA\/AAP/);
  const crisisHTML = renderClinicalTools('crisis');
  const crisisKeys = [...crisisHTML.matchAll(/data-checklist="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(crisisKeys.length, 11, 'all eleven clinical crisis buttons render');
  const appSource = await fs.readFile(new URL('../app.js', import.meta.url), 'utf8');
  for (const key of crisisKeys) {
    const definition = key.includes('-') ? `'${key}': {` : `${key}: {`;
    assert.ok(appSource.includes(definition), `crisis button ${key} has a CHECKLISTS definition`);
  }
  const serviceWorker = await fs.readFile(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(serviceWorker, /clinical-tools\.js/);
  assert.match(serviceWorker, /clinical-tools\.css/);
  assert.match(serviceWorker, /companion_session_store\/index\.js/);

  clearClinicalToolSession();
  const original = { weight:'22', checks:['1'] };
  saveClinicalToolDraft('pediatric-test', original);
  original.weight = '99';
  assert.equal(getClinicalToolDraft('pediatric-test').weight, '22', 'store clones drafts on write');
  const copy = getClinicalToolDraft('pediatric-test');
  copy.checks.push('2');
  assert.deepEqual(getClinicalToolDraft('pediatric-test').checks, ['1'], 'store clones drafts on read');
  setClinicalToolTab('pediatric');
  assert.equal(companionSessionStore.activeToolTab, 'pediatric');

  clearClinicalToolSession();
  const root = window.document.createElement('div');
  root.innerHTML = renderClinicalTools('pediatric');
  const palsForm = root.querySelector('form[data-clinical-tool="pals"]');
  palsForm.elements.namedItem('weight').value = '20';
  palsForm.elements.namedItem('drug').value = 'adenosineFirst';
  handleClinicalToolChange(palsForm);
  assert.equal(root.querySelector('form[data-clinical-tool="pals"] [data-result]').textContent.includes('2 mg'), true, 'input changes calculate in place');
  assert.equal(getClinicalToolDraft('pals').weight, '20', 'pediatric values are saved only to the in-memory session store');

  root.innerHTML = renderClinicalTools('risk');
  restoreClinicalToolDrafts(root);
  root.innerHTML = renderClinicalTools('pediatric');
  restoreClinicalToolDrafts(root);
  const restoredPals = root.querySelector('form[data-clinical-tool="pals"]');
  assert.equal(restoredPals.elements.namedItem('weight').value, '20', 'form values survive an in-app tab render');
  assert.equal(restoredPals.elements.namedItem('drug').value, 'adenosineFirst');
  assert.match(restoredPals.querySelector('[data-result]').textContent, /2 mg/);

  const storeSource = await fs.readFile(new URL('../companion_session_store/index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(storeSource, /localStorage\.(getItem|setItem)|sessionStorage\.(getItem|setItem)|indexedDB\.|fetch\(/i, 'clinical tool session store has no persistent or network storage calls');
  assert.match(storeSource, /memory-only/i);
  clearClinicalToolSession();
  assert.equal(getClinicalToolDraft('pals'), null, 'clearing the session removes in-memory drafts');
  assert.equal(companionSessionStore.activeToolTab, 'risk');

  console.log('Clinical-tools tests passed: risk/dose math, input validation, licensing gates, crisis routes, memory-only drafts, and UI form restoration.');
} finally {
  clearClinicalToolSession();
  if (originalFormData === undefined) delete globalThis.FormData;
  else globalThis.FormData = originalFormData;
  window.happyDOM.abort();
}
