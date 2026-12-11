/* EtherLog 1.3.0 clinical-tool layer.
 * Clinical calculator draft state is held only in companion_session_store memory;
 * it never enters IndexedDB, localStorage, backups, analytics, or reference exports.
 */
import {
  companionSessionStore as companion_session_store,
  clearClinicalToolSession,
  getClinicalToolDraft,
  saveClinicalToolDraft,
  setClinicalToolTab
} from './companion_session_store/index.js';

export { companion_session_store, clearClinicalToolSession, setClinicalToolTab };
export const SOURCE_CHECK_DATE = '2026-12-10';

export const TOOLKIT_TABS = [
  ['risk', 'Risk scores'],
  ['liver-neuro', 'Liver · neuro'],
  ['pediatric', 'Pediatric · emergency'],
  ['medications', 'Medication math'],
  ['hemostasis', 'ROTEM / TEG'],
  ['crisis', 'Crisis · transfer']
];

const SOURCES = {
  sort: [['Protopapa et al. Development and validation of SORT. Br J Surg. 2014.', 'https://www.ncepod.org.uk/pdf/publications/TheSurgicalOutcomeRiskTool.pdf'], ['SOuRCe / NCEPOD: SORT tool and model guidance', 'https://sortsurgery.com/']],
  ppossum: [['Copeland et al. POSSUM: a scoring system for surgical audit. Br J Surg. 1991.', 'https://pubmed.ncbi.nlm.nih.gov/2021856/'], ['Prytherch et al. POSSUM and Portsmouth POSSUM for predicting mortality. Br J Surg. 1998;85:1217–1220. DOI 10.1046/j.1365-2168.1998.00840.x.', 'https://doi.org/10.1046/j.1365-2168.1998.00840.x']],
  ariscat: [['Canet et al. Prediction of postoperative pulmonary complications. Anesthesiology. 2010;113:1338–1350.', 'https://doi.org/10.1097/ALN.0b013e3181fc6e0a']],
  rcri: [['Lee et al. Derivation and prospective validation of a simple index for cardiac risk. Circulation. 1999;100:1043–1049.', 'https://pubmed.ncbi.nlm.nih.gov/10477528/']],
  stopbang: [['Official STOP-Bang / University Health Network resource', 'https://www.stopbang.ca/osa/screening.html'], ['STOP-Bang permission and use information', 'https://www.stopbang.ca/about/contactus.php']],
  apfel: [['Apfel et al. Simplified risk score for PONV. Anesthesiology. 1999;91:693–700.', 'https://pubmed.ncbi.nlm.nih.gov/10485781/']],
  caprini: [['Cronin et al. Completion of the Updated Caprini RAM (2013 Version). Clin Appl Thromb Hemost. 2019.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6714938/'], ['Creative Commons Attribution-NonCommercial 4.0 license', 'https://creativecommons.org/licenses/by-nc/4.0/']],
  osmrs: [['DeMaria et al. Obesity Surgery Mortality Risk Score. Surg Obes Relat Dis. 2007.', 'https://doi.org/10.1016/j.soard.2007.01.005'], ['Multicenter validation. Ann Surg. 2007.', 'https://pubmed.ncbi.nlm.nih.gov/17893494/']],
  cfs: [['Dalhousie Geriatric Medicine Research: Clinical Frailty Scale', 'https://www.dal.ca/sites/gmr/our-tools/clinical-frailty-scale.html'], ['Dalhousie permission-for-use information', 'https://www.dal.ca/sites/gmr/our-tools/permission-for-use.html']],
  child: [['MSD Manual Professional: Child-Turcotte-Pugh scoring table', 'https://www.msdmanuals.com/professional/multimedia/table/child-turcotte-pugh-scoring-system']],
  meld3: [['HRSA / OPTN MELD calculator and current model information', 'https://www.hrsa.gov/optn/data-calculators/allocation-calculators/meld-calculator'], ['OPTN Policy 9.1.D update / MELD 3.0 formula', 'https://www.hrsa.gov/sites/default/files/hrsa/optn/policy-guid-change_impr-liv-alloc-meld-peld-sta-1a-sta-1b_liv.pdf'], ['Kim et al. MELD 3.0. Gastroenterology. 2021.', 'https://doi.org/10.1053/j.gastro.2021.08.050']],
  meldna: [['OPTN policy notice: historical MELD-Na calculation', 'https://www.unos.org/wp-content/uploads/Board_11-2013_Liver_Committee_Action.pdf'], ['Kim et al. MELD-Na. N Engl J Med. 2008.', 'https://doi.org/10.1056/NEJMoa0801209']],
  gcs: [['Official Glasgow Coma Scale: assessment and recording', 'https://www.glasgowcomascale.org/']],
  pals: [['AHA/AAP 2025 Pediatric Cardiac Arrest Algorithm', 'https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/Algorithm-PALS-CA-250123.pdf?sc_lang=en'], ['AHA/AAP 2025 Pediatric Bradycardia Algorithm', 'https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/Algorithm-PALS-Bradycardia-250121.pdf?sc_lang=en'], ['AHA/AAP 2025 Pediatric Tachycardia With a Pulse Algorithm', 'https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Accessible/Algorithm-PALS-Tachyarrhythmia-LngDscrp-250729-Ed.pdf?sc_lang=en']],
  anaphylaxis: [['Resuscitation Council UK. Emergency treatment of anaphylaxis algorithm (2021).', 'https://www.resus.org.uk/sites/default/files/2021-04/Anaphylaxis%20algorithm%202021.pdf'], ['Resuscitation Council UK. Refractory anaphylaxis algorithm (2021).', 'https://www.resus.org.uk/sites/default/files/2021-04/Refractory%20anaphylaxis%20algorithm%202021.pdf']],
  airway: [['Park et al. Choice of the correct size of endotracheal tube in pediatric patients. Anesth Pain Med. 2022.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9663958/'], ['AHA/AAP 2025 Pediatric Advanced Life Support guideline page', 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-advanced-life-support']],
  fluids: [['Holliday & Segar. Maintenance need for water in parenteral fluid therapy. Pediatrics. 1957.', 'https://pubmed.ncbi.nlm.nih.gov/13431307/'], ['AAP 2018 Clinical Practice Guideline: Maintenance IV Fluids in Children', 'https://doi.org/10.1542/peds.2018-3083']],
  la: [['Rosenberg et al. Maximum recommended doses of local anesthetics: a multifactorial concept. Reg Anesth Pain Med. 2004.', 'https://pubmed.ncbi.nlm.nih.gov/15635516/'], ['University of Iowa: maximum recommended local-anesthetic doses', 'https://iowaprotocols.medicine.uiowa.edu/protocols/maximum-recommended-doses-local-anesthetics']],
  infusion: [['Drug concentration and infusion-rate arithmetic; always verify the product label and local concentration standard.', 'https://www.ismp.org/recommendations/high-alert-medications-acute-list']],
  opioid: [['UCSF Pain Management Education: patient-controlled analgesia and opioid conversion references', 'https://pain.ucsf.edu/pain-management-strategies/patient-controlled-analgesia-pca'], ['Expert panel: opioid rotation and incomplete cross-tolerance. J Pain Symptom Manage. 2009.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4065110/']],
  pca: [['UCSF Pain Management Education: Patient-Controlled Analgesia', 'https://pain.ucsf.edu/pain-management-strategies/patient-controlled-analgesia-pca']],
  rotem: [['Wikkelsø et al. Evidence-based algorithm review of viscoelastic testing. Transfus Med Rev. 2016.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6676023/'], ['EAST Practice Management Guideline: TEG/ROTEM in bleeding patients', 'https://www.east.org/education-resources/practice-management-guidelines/details/thromboelastography-and-rotational-thromboelastometry-in-bleeding-patients-with-coagulopathy']],
  preop: [['ASA Standards for Preanesthesia Care', 'https://www.asahq.org/standards-and-practice-parameters/standards-for-preanesthesia-care'], ['ASA Standards for Basic Anesthetic Monitoring', 'https://www.asahq.org/standards-and-practice-parameters/standards-for-basic-anesthetic-monitoring']]
};

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function num(value, fallback = NaN) {
  if (value === '' || value === null || value === undefined) return fallback;
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}
function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
function isChecked(values, name) {
  const value = values[name];
  return Array.isArray(value) ? value.includes('1') || value.includes(name) : value === '1' || value === true;
}
function valueOf(values, name) {
  const value = values[name];
  return Array.isArray(value) ? value.at(-1) : value;
}
function logisticPercent(linearPredictor) {
  return 100 / (1 + Math.exp(-linearPredictor));
}
function field(label, name, type = 'number', config = {}) {
  const id = config.id || name;
  const attrs = [
    config.min !== undefined ? `min="${config.min}"` : '',
    config.max !== undefined ? `max="${config.max}"` : '',
    config.step !== undefined ? `step="${config.step}"` : (type === 'number' ? 'step="any"' : ''),
    config.required ? 'required' : '',
    config.placeholder ? `placeholder="${esc(config.placeholder)}"` : '',
    config.inputmode ? `inputmode="${esc(config.inputmode)}"` : (type === 'number' ? 'inputmode="decimal"' : '')
  ].filter(Boolean).join(' ');
  return `<div class="form-field ${config.full ? 'full' : ''}"><label for="${esc(id)}">${esc(label)}</label><input id="${esc(id)}" name="${esc(name)}" type="${esc(type)}" ${attrs}>${config.help ? `<small>${esc(config.help)}</small>` : ''}</div>`;
}
function select(label, name, options, config = {}) {
  const id = config.id || name;
  const optionHtml = options.map((item) => {
    const [value, title] = Array.isArray(item) ? item : [item, item];
    return `<option value="${esc(value)}">${esc(title)}</option>`;
  }).join('');
  return `<div class="form-field ${config.full ? 'full' : ''}"><label for="${esc(id)}">${esc(label)}</label><select id="${esc(id)}" name="${esc(name)}" ${config.required ? 'required' : ''}>${config.placeholder ? `<option value="">${esc(config.placeholder)}</option>` : ''}${optionHtml}</select>${config.help ? `<small>${esc(config.help)}</small>` : ''}</div>`;
}
function check(name, label, points = '', value = '1') {
  return `<label class="clinical-check"><input type="checkbox" name="${esc(name)}" value="${esc(value)}"><span>${esc(label)}${points ? `<small>${esc(points)}</small>` : ''}</span></label>`;
}
function sourceLinks(keys) {
  return `<div class="clinical-source"><span>Sources · checked ${SOURCE_CHECK_DATE}</span><div>${keys.map((key) => SOURCES[key] || []).flat().map(([label, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`).join('')}</div></div>`;
}
function card(title, subtitle, body, sourceKeys = [], extraClass = '') {
  return `<article class="card clinical-card ${extraClass}"><div class="card-head"><div><h3 class="card-title">${esc(title)}</h3><p class="card-subtitle">${esc(subtitle)}</p></div><span class="badge cyan">Draft tool</span></div>${body}${sourceKeys.length ? sourceLinks(sourceKeys) : ''}</article>`;
}
function resultSlot(id) {
  return `<div class="clinical-result" data-result aria-live="polite" id="result-${esc(id)}"><p class="clinical-muted">Enter the required values to calculate. Values remain only in the in-memory page session.</p></div>`;
}
function toolForm(id, content) {
  const prefix = esc(id);
  const scopedContent = String(content).replace(/\b(id|for)="([^"]+)"/g, (_, attribute, value) => `${attribute}="${prefix}-${esc(value)}"`);
  return `<form data-clinical-tool="${prefix}" autocomplete="off" novalidate>${scopedContent}</form>`;
}
function scoreValue(label, value, detail = '', kind = '') {
  return `<div class="clinical-metric ${kind ? `is-${esc(kind)}` : ''}"><span>${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`;
}
function resultGroup(metrics, note = '', tone = '') {
  return `<div class="clinical-metric-grid ${tone ? `tone-${esc(tone)}` : ''}">${metrics.join('')}</div>${note ? `<p class="clinical-result-note">${esc(note)}</p>` : ''}`;
}
function fieldsetLegend(title, content) {
  return `<fieldset class="clinical-fieldset"><legend>${esc(title)}</legend><div class="clinical-check-grid">${content}</div></fieldset>`;
}

function renderRiskTab() {
  const sortFields = `<div class="form-grid">${field('Age (years)', 'age', 'number', { min: 16, max: 120, required: true })}${select('ASA physical status', 'asa', ['I','II','III','IV','V'], { placeholder: 'Choose ASA class', required: true })}${select('Operative urgency', 'urgency', [['elective','Elective'],['expedited','Expedited'],['urgent','Urgent'],['immediate','Immediate'],], { placeholder: 'Choose urgency', required: true })}${select('High-risk specialty?', 'specialty', [['no','No'],['yes','Yes · gastrointestinal / thoracic / vascular']], { placeholder: 'Choose', required: true })}${select('Surgical severity', 'severity', [['minor','Minor'],['intermediate','Intermediate'],['major','Major'],['xmajor','Extra-major / complex']], { placeholder: 'Choose severity', required: true })}${select('Cancer present?', 'cancer', [['no','No'],['yes','Yes']], { placeholder: 'Choose', required: true })}</div>${resultSlot('sort')}`;
  const ppossumPhysiology = [
    ['Age', 'phys_age', [['1','≤60 years · 1'],['2','61–70 years · 2'],['4','≥71 years · 4']]],
    ['Cardiac signs / chest radiograph', 'phys_cardiac', [['1','No failure · 1'],['2','Cardiac medication / therapy · 2'],['4','Peripheral edema, warfarin, or borderline cardiomegaly · 4'],['8','Raised JVP or cardiomegaly · 8']]],
    ['Respiratory history / chest radiograph', 'phys_respiratory', [['1','No dyspnea · 1'],['2','Exertional dyspnea / mild COPD · 2'],['4','Limiting dyspnea / moderate COPD · 4'],['8','Dyspnea at rest / fibrosis / consolidation · 8']]],
    ['Systolic blood pressure (mmHg)', 'phys_sbp', [['1','110–130 · 1'],['2','131–170 or 100–109 · 2'],['4','≥171 or 90–99 · 4'],['8','≤89 · 8']]],
    ['Pulse (beats/min)', 'phys_pulse', [['1','50–80 · 1'],['2','40–49 or 81–100 · 2'],['4','101–120 · 4'],['8','≤39 or ≥121 · 8']]],
    ['Glasgow Coma Scale', 'phys_gcs', [['1','15 · 1'],['2','12–14 · 2'],['4','9–11 · 4'],['8','≤8 · 8']]],
    ['Hemoglobin (g/dL)', 'phys_hb', [['1','13.0–16.0 · 1'],['2','11.5–12.9 or 16.1–17.0 · 2'],['4','10.0–11.4 or 17.1–18.0 · 4'],['8','≤9.9 or ≥18.1 · 8']]],
    ['White cell count (×10⁹/L)', 'phys_wbc', [['1','4.0–10.0 · 1'],['2','3.1–3.9 or 10.1–20.0 · 2'],['4','≤3.0 or ≥20.1 · 4']]],
    ['Urea (mmol/L)', 'phys_urea', [['1','≤7.5 · 1'],['2','7.6–10.0 · 2'],['4','10.1–15.0 · 4'],['8','≥15.1 · 8']]],
    ['Sodium (mmol/L)', 'phys_sodium', [['1','≥136 · 1'],['2','131–135 · 2'],['4','126–130 · 4'],['8','≤125 · 8']]],
    ['Potassium (mmol/L)', 'phys_potassium', [['1','3.5–5.0 · 1'],['2','3.2–3.4 or 5.1–5.3 · 2'],['4','2.9–3.1 or 5.4–5.9 · 4'],['8','≤2.8 or ≥6.0 · 8']]],
    ['Electrocardiogram', 'phys_ecg', [['1','Normal · 1'],['4','Atrial fibrillation, rate 60–90 · 4'],['8','Other abnormal rhythm, ≥5 ectopics/min, Q waves, or ST/T changes · 8']]]
  ];
  const ppossumOperative = [
    ['Operative severity', 'op_severity', [['1','Minor · 1'],['2','Moderate · 2'],['4','Major · 4'],['8','Major+ · 8']]],
    ['Number of procedures', 'op_count', [['1','One · 1'],['4','Two · 4'],['8','More than two · 8']]],
    ['Total blood loss (mL)', 'op_bloodloss', [['1','≤100 · 1'],['2','101–500 · 2'],['4','501–999 · 4'],['8','≥1000 · 8']]],
    ['Peritoneal contamination', 'op_contamination', [['1','None · 1'],['2','Serous fluid · 2'],['4','Local pus · 4'],['8','Free bowel content, pus, or blood · 8']]],
    ['Malignancy', 'op_malignancy', [['1','None · 1'],['2','Primary only · 2'],['4','Nodal metastases · 4'],['8','Distant metastases · 8']]],
    ['Urgency', 'op_urgency', [['1','Elective · 1'],['4','Emergency; resuscitation possible, operation within 24 h · 4'],['8','Immediate emergency; operation within 2 h · 8']]]
  ];
  const ppossumFields = `<fieldset class="clinical-fieldset"><legend>Physiological score · score at time of surgery</legend><div class="form-grid">${ppossumPhysiology.map(([label,name,options]) => select(label,name,options,{placeholder:'Choose score',required:true})).join('')}</div></fieldset><fieldset class="clinical-fieldset"><legend>Operative score · includes intraoperative findings</legend><div class="form-grid">${ppossumOperative.map(([label,name,options]) => select(label,name,options,{placeholder:'Choose score',required:true})).join('')}</div></fieldset>${resultSlot('ppossum')}<p class="clinical-result-note">Original POSSUM categories (1/2/4/8). This is an audit model scored at surgery, not a purely preoperative estimate. Do not use for trauma or to decide whether to operate.</p>`;
  const ariscatFields = `<div class="form-grid">${field('Age (years)', 'age', 'number', { min: 0, max: 120, required: true })}${field('Room-air resting SpO₂ (%)', 'spo2', 'number', { min: 50, max: 100, required: true })}${select('Respiratory infection in last month?', 'infection', [['no','No'],['yes','Yes']], { placeholder: 'Choose', required: true })}${field('Pre-op hemoglobin (g/dL)', 'hb', 'number', { min: 0, max: 30, required: true })}${select('Incision category', 'incision', [['peripheral','Peripheral'],['upper','Upper abdominal'],['thoracic','Intrathoracic']], { placeholder: 'Choose', required: true })}${select('Expected duration', 'duration', [['lt2','< 2 hours'],['2to3','2 to 3 hours'],['gt3','> 3 hours']], { placeholder: 'Choose', required: true })}${select('Emergency procedure?', 'emergency', [['no','No'],['yes','Yes']], { placeholder: 'Choose', required: true })}</div>${resultSlot('ariscat')}`;
  const rcriChecks = fieldsetLegend('One point per factor', [
    check('highSurgery', 'High-risk surgery: intraperitoneal, intrathoracic, or suprainguinal vascular'),
    check('ihd', 'Ischemic heart disease'),
    check('chf', 'History of heart failure'),
    check('cva', 'Cerebrovascular disease: prior stroke or TIA'),
    check('insulin', 'Preoperative insulin treatment for diabetes'),
    check('creatinine', 'Preoperative serum creatinine >2.0 mg/dL')
  ].join(''));
  const apfelChecks = fieldsetLegend('One point per factor', [
    check('female', 'Female sex'),
    check('nonsmoker', 'Non-smoker'),
    check('history', 'Prior PONV or motion sickness'),
    check('opioids', 'Postoperative opioids expected')
  ].join(''));
  const caprini = `<div class="permission-placeholder"><p>The 2013 Caprini RAM article is published under <strong>CC BY-NC 4.0</strong>. The item wording and scoring form are not embedded in this release because commercial / broader distribution compatibility has not been confirmed. Use the current authorized form and your local VTE protocol; the score alone does not prescribe prophylaxis.</p><a class="secondary-btn" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6714938/" target="_blank" rel="noopener noreferrer">Open the 2013 article and scoring table</a><a class="text-btn" href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener noreferrer">Review the CC BY-NC 4.0 terms</a></div>`;
  const osmrs = `<div class="form-grid">${field('BMI (kg/m²)', 'bmi', 'number', { min: 10, max: 120, required: true })}${field('Age (years)', 'age', 'number', { min: 0, max: 120, required: true })}${select('Male sex?', 'male', [['no','No'],['yes','Yes']], { placeholder: 'Choose', required: true })}${select('Hypertension?', 'hypertension', [['no','No'],['yes','Yes']], { placeholder: 'Choose', required: true })}${select('Any source-defined PE-risk factor?', 'pe', [['no','No'],['yes','Yes · prior VTE/PE, IVC filter, right-heart failure, pulmonary hypertension, or obesity hypoventilation']], { placeholder: 'Choose', required: true, full: true })}</div>${resultSlot('osmrs')}`;
  const preopItems = [
    'Confirm procedure, urgency, expected duration, anticipated blood loss, and postoperative destination in the approved clinical record.',
    'Review current symptoms, functional capacity, cardiopulmonary disease, frailty, and relevant recent changes.',
    'Reconcile medicines, allergies, anticoagulants / antiplatelets, diabetes therapy, and any hold / restart plan.',
    'Assess airway, ventilation, aspiration risk, sleep-disordered breathing, and prior anesthetic / airway events.',
    'Review available investigations only when results could change the plan; identify unresolved red flags.',
    'Agree anesthetic, analgesia, vascular access, monitoring, blood availability, and rescue plans with the team.',
    'Confirm consent / shared decision-making, patient questions, and any required senior or specialty review.',
    'Plan handover, recovery location, postoperative monitoring, and escalation criteria before leaving the OR.'
  ].map((item) => check('preopChecklist', item)).join('');
  const preop = `<div class="clinical-checklist">${preopItems}</div><p class="clinical-result-note">This is a planning prompt only. It is not a saved assessment, institutional sign-off, or replacement for the current HMC pre-anesthesia pathway.</p>`;
  const sort = card('SORT 2014 · original model', 'Adult inpatient non-cardiac / non-neurosurgical surgery · estimates 30-day mortality in its derivation setting.', toolForm('sort', sortFields), ['sort']);
  const possum = card('P-POSSUM mortality equation helper', 'Uses the published physiological and operative score totals; the operative score includes intraoperative findings.', toolForm('ppossum', ppossumFields), ['ppossum']);
  const ariscat = card('ARISCAT pulmonary complication score', 'Seven-factor point score · original study bands and validation-cohort rates shown as group results only.', toolForm('ariscat', ariscatFields), ['ariscat']);
  const rcri = card('Revised Cardiac Risk Index (RCRI)', 'Six binary predictors · original study outcome was major cardiac complications, not all-cause mortality.', toolForm('rcri', `${rcriChecks}${resultSlot('rcri')}`), ['rcri']);
  const apfel = card('Apfel simplified PONV score', 'Adult model · derived in patients receiving inhalational anesthesia without antiemetic prophylaxis.', toolForm('apfel', `${apfelChecks}${resultSlot('apfel')}`), ['apfel']);
  const stopbang = card('STOP-Bang · official link only', 'The questionnaire is not embedded while UHN permission for reproduction / distribution is unconfirmed.', `<div class="permission-placeholder"><p>STOP-Bang is a UHN-owned instrument. EtherLog links to the official screen rather than copying its questions or score form. The external page may need an internet connection.</p><a class="secondary-btn" href="https://www.stopbang.ca/osa/screening.html" target="_blank" rel="noopener noreferrer">Open official UHN STOP-Bang screen</a><a class="text-btn" href="https://www.stopbang.ca/about/contactus.php" target="_blank" rel="noopener noreferrer">Permission information</a></div>`, ['stopbang']);
  const capriniCard = card('Caprini VTE risk assessment · official form only', 'The instrument is not reproduced while intended distribution / licensing compatibility remains unconfirmed.', caprini, ['caprini']);
  const osmrsCard = card('OS-MRS · bariatric-surgery mortality score', 'For gastric-bypass / bariatric context only · not a general surgical mortality model.', toolForm('osmrs', osmrs), ['osmrs']);
  const frailty = card('Rockwood Clinical Frailty Scale · numeric entry only', 'A judgment-based scale for baseline state in older adults; descriptors and questionnaire are not reproduced pending Dalhousie permission workflow.', `<div class="form-grid">${field('Assessed CFS score (from authorized tool)', 'cfs', 'number', { min: 1, max: 9, step: 1, required: true, help: 'Enter an already-assessed score only; EtherLog does not display the scale descriptors.' })}${select('Reference age group', 'cfsAge', [['65plus','65 years or older'],['under65','Under 65 · generally not validated']], { placeholder: 'Choose', required: true })}</div>${resultSlot('cfs')}<div class="permission-placeholder"><p>Use the current official instrument and score baseline function (commonly the two weeks before acute illness), not the current transient state. Do not use for younger people or stable lifelong disability without appropriate specialist judgment.</p><a class="text-btn" href="https://www.dal.ca/sites/gmr/our-tools/clinical-frailty-scale.html" target="_blank" rel="noopener noreferrer">Official CFS guidance</a><a class="text-btn" href="https://www.dal.ca/sites/gmr/our-tools/permission-for-use.html" target="_blank" rel="noopener noreferrer">Dalhousie permission process</a></div>`, ['cfs']);
  return `<div class="clinical-score-grid">${sort}${possum}${ariscat}${rcri}${stopbang}${apfel}${capriniCard}${osmrsCard}${frailty}</div><div class="section-title"><div><h2>Pre-op assessment check card</h2><p>Unstored prompts for a supervised, locally validated pre-anesthetic workflow.</p></div><span class="badge amber">No autosave</span></div>${card('Pre-op check card', 'Tick through the planning domains; the checklist clears when this page is refreshed.', preop, ['preop'], 'clinical-card-wide')}`;
}

function renderLiverNeuroTab() {
  const child = `<div class="form-grid">${select('Total bilirubin', 'bilirubin', [['low','<2 mg/dL'],['mid','2–3 mg/dL'],['high','>3 mg/dL']], { placeholder: 'Choose', required: true })}${select('Albumin', 'albumin', [['high','>3.5 g/dL'],['mid','2.8–3.5 g/dL'],['low','<2.8 g/dL']], { placeholder: 'Choose', required: true })}${select('INR', 'inr', [['low','<1.7'],['mid','1.7–2.3'],['high','>2.3']], { placeholder: 'Choose', required: true })}${select('Ascites', 'ascites', [['none','None'],['mild','Mild / diuretic-responsive'],['severe','Moderate–severe / refractory']], { placeholder: 'Choose', required: true })}${select('Hepatic encephalopathy', 'encephalopathy', [['none','None'],['mild','Grade I–II'],['severe','Grade III–IV']], { placeholder: 'Choose', required: true, full: true })}</div>${resultSlot('child')}`;
  const meld3 = `<div class="form-grid">${field('Total bilirubin (mg/dL)', 'bilirubin', 'number', { min: 0, required: true })}${field('Serum creatinine (mg/dL)', 'creatinine', 'number', { min: 0, required: true })}${field('INR', 'inr', 'number', { min: 0, required: true })}${field('Serum sodium (mmol/L)', 'sodium', 'number', { min: 80, max: 200, required: true })}${field('Serum albumin (g/dL)', 'albumin', 'number', { min: 0, required: true })}${select('Sex for adult OPTN formula', 'female', [['0','Male'],['1','Female']], { placeholder: 'Choose', required: true })}${check('dialysis', '≥2 dialysis sessions or ≥24 h CVVHD in the past 7 days', 'Creatinine is set to 3.0 mg/dL')}${select('Age at registration', 'adult', [['adult','18 years or older'],['adolescent','12–17 years · adolescent OPTN branch'],['under12','Under 12 years · PELD branch']], { placeholder: 'Choose', required: true, full: true })}</div>${resultSlot('meld3')}<p class="clinical-result-note">Adult OPTN MELD 3.0 formula only. OPTN has a distinct formula for candidates registered before age 18; children under 12 use PELD. Do not treat transplant allocation scores as perioperative risk predictions.</p>`;
  const meldna = `<div class="form-grid">${field('Total bilirubin (mg/dL)', 'bilirubin', 'number', { min: 0, required: true })}${field('Serum creatinine (mg/dL)', 'creatinine', 'number', { min: 0, required: true })}${field('INR', 'inr', 'number', { min: 0, required: true })}${field('Serum sodium (mmol/L)', 'sodium', 'number', { min: 80, max: 200, required: true })}${check('dialysis', '≥2 dialysis sessions or ≥24 h CVVHD in the past 7 days', 'Historical MELD-Na method sets creatinine to 4.0 mg/dL')}</div>${resultSlot('meldna')}<p class="clinical-result-note">Historical OPTN MELD-Na (2016) shown for versioned reference only. U.S. adult allocation now uses MELD 3.0. Not validated as a perioperative risk calculator.</p>`;
  const gcs = `<div class="form-grid">${select('Eye response (E)', 'eye', [['4','Spontaneous · 4'],['3','To sound · 3'],['2','To pressure · 2'],['1','None · 1'],['nt','Not testable']], { placeholder: 'Choose', required: true })}${select('Verbal response (V)', 'verbal', [['5','Orientated · 5'],['4','Confused · 4'],['3','Words · 3'],['2','Sounds · 2'],['1','None · 1'],['nt','Not testable / intubated']], { placeholder: 'Choose', required: true })}${select('Motor response (M)', 'motor', [['6','Obeys commands · 6'],['5','Localising · 5'],['4','Normal flexion · 4'],['3','Abnormal flexion · 3'],['2','Extension · 2'],['1','None · 1'],['nt','Not testable']], { placeholder: 'Choose', required: true })}</div><div class="form-grid">${field('Eye response not-testable reason · optional', 'eyeReason', 'text', { full: true })}${field('Verbal response not-testable reason · optional', 'verbalReason', 'text', { full: true })}${field('Motor response not-testable reason · optional', 'motorReason', 'text', { full: true })}</div>${resultSlot('gcs')}<p class="clinical-result-note">Record E, V, and M separately. If any component is not testable, record the reason and do not calculate a summed score.</p>`;
  return `<div class="clinical-score-grid">${card('Child–Pugh (Child–Turcotte–Pugh)', 'Five items scored 1–3 · interpret in the context of cirrhosis and the treating hepatology team.', toolForm('child', child), ['child'])}${card('MELD 3.0 · current adult OPTN version', 'Adult U.S. transplant-allocation score; version and purpose are explicit.', toolForm('meld3', meld3), ['meld3'])}${card('MELD-Na · legacy version', 'Versioned legacy calculation for historical reference; not the current adult OPTN score.', toolForm('meldna', meldna), ['meldna'])}${card('Glasgow Coma Scale · adult components', 'Structured eye, verbal, and motor response; report components and testability.', toolForm('gcs', gcs), ['gcs'])}</div>`;
}

function renderPediatricTab() {
  const airway = `<div class="form-grid">${field('Age (years)', 'age', 'number', { min: 0, max: 18, required: true })}${field('Weight (kg) · optional context', 'weight', 'number', { min: 0, max: 250 })}${select('Tube type for estimates', 'tubeType', [['cuffed','Cuffed'],['uncuffed','Uncuffed'],['both','Show both']], { placeholder: 'Choose', required: true })}</div>${resultSlot('airway')}<p class="clinical-result-note">Age formulas are offered only as estimates for children 2–10 years; not for infants, older children, airway anomalies, or difficult-airway prediction. Prepare adjacent sizes and verify fit, placement, cuff pressure, ventilation, and capnography clinically.</p>`;
  const fluids = `<div class="form-grid">${field('Weight (kg)', 'weight', 'number', { min: 0.5, max: 250, required: true })}${field('Clinician-selected bolus volume (mL/kg) · optional', 'bolus', 'number', { min: 0, max: 100 })}</div>${resultSlot('fluids')}<p class="clinical-result-note">The 4–2–1 result is maintenance arithmetic only. It is not a resuscitation recommendation and excludes deficits / ongoing losses. The AAP isotonic maintenance-fluid guideline applies to many but not all children aged 28 days–18 years; neonatal and complex conditions need local protocols.</p>`;
  const drugChoices = [
    ['epi','Epinephrine · arrest / bradycardia IV/IO · 0.01 mg/kg · max 1 mg'],
    ['amioFirst','Amiodarone · first dose for refractory VF / pulseless VT · 5 mg/kg · max 300 mg'],
    ['amioSubsequent','Amiodarone · subsequent dose · 5 mg/kg · max 150 mg'],
    ['lido','Lidocaine · alternative for refractory VF / pulseless VT · 1 mg/kg'],
    ['atropine','Atropine · PALS bradycardia IV/IO · 0.02 mg/kg · min 0.1 mg · max 0.5 mg'],
    ['adenosineFirst','Adenosine · first dose for tachycardia · 0.1 mg/kg · max 6 mg'],
    ['adenosineSecond','Adenosine · second dose for tachycardia · 0.2 mg/kg · max 12 mg']
  ];
  const doses = `<div class="form-grid">${field('Weight (kg)', 'weight', 'number', { min: 0.3, max: 250, required: true })}${select('PALS medication / context', 'drug', drugChoices, { placeholder: 'Choose a reference dose', required: true })}${field('Prepared concentration (mg/mL)', 'concentration', 'number', { min: 0.0001, max: 10000, help: 'Enter the concentration on the actual prepared syringe. Do not infer from a vial or ratio.' })}</div>${resultSlot('pals')}<p class="clinical-result-note">2025 AHA/AAP PALS reference doses only. Adenosine is a rapid IV/IO bolus for the algorithm-defined rhythm; do not use this calculator to diagnose rhythm or decide cardioversion. Verify route, repeat interval, actual syringe concentration, and current algorithm.</p>`;
  const anaphylaxis = `<div class="form-grid">${select('Age group', 'ageGroup', [['under6mo','Under 6 months · 0.1–0.15 mg'],['6moTo6','6 months to 6 years · 0.15 mg'],['6to12','6 to 12 years · 0.30 mg'],['over12','Over 12 years · 0.50 mg'],['over12Small','Over 12 years, small / prepubertal · 0.30 mg']], { placeholder: 'Choose age group', required: true })}${field('Actual prepared adrenaline concentration (mg/mL)', 'concentration', 'number', { min: 0.0001, max: 10000, required: true, help: 'RCUK age-based doses assume 1 mg/mL (1:1000); use the actual prepared product label.' })}</div>${resultSlot('pediatric-anaphylaxis')}<p class="clinical-result-note">RCUK 2021 age-band reference for IM adrenaline into the anterolateral thigh. Repeat after 5 minutes if airway, breathing, or circulation problems persist; call for help and follow the current local pathway. This is not an IV dose or a Qatar/HMC-approved algorithm.</p>`;
  const custom = `<div class="form-grid">${field('Weight (kg)', 'weight', 'number', { min: 0.1, max: 500, required: true })}${field('Dose (per kg)', 'dosePerKg', 'number', { min: 0, max: 100000, required: true })}${select('Dose unit', 'doseUnit', [['mg','mg/kg'],['mcg','mcg/kg'],['unit','units/kg']], { placeholder: 'Choose', required: true })}${field('Optional maximum single dose (same unit as selected)', 'maxDose', 'number', { min: 0 })}${field('Actual concentration (same unit per mL)', 'concentration', 'number', { min: 0.0001, max: 100000, required: true })}</div>${resultSlot('custom-dose')}<p class="clinical-result-note">Arithmetic helper only; it does not supply a drug, dose, route, concentration, repeat interval, or indication. Verify all of those against an approved source.</p>`;
  return `<div class="clinical-score-grid">${card('Pediatric airway size & depth estimate', 'Age-based starting estimates · cuffed / uncuffed tube ID and oral depth.', toolForm('airway', airway), ['airway'])}${card('Pediatric maintenance / bolus arithmetic', 'Holliday–Segar 4–2–1 maintenance estimate plus an optional clinician-entered bolus volume.', toolForm('fluids', fluids), ['fluids'])}${card('PALS 2025 weight-based dose & syringe volume', '2025 AHA/AAP PALS arrest, bradycardia, and tachycardia reference doses.', toolForm('pals', doses), ['pals'])}${card('Pediatric anaphylaxis · age-based IM reference', 'RCUK age-based first-line IM adrenaline reference; the current local algorithm takes precedence.', toolForm('pediatric-anaphylaxis', anaphylaxis), ['anaphylaxis'])}${card('Custom weight-based dose → syringe volume', 'Use a dose already selected from the current approved formulary / protocol.', toolForm('custom-dose', custom))}</div>`;
}

const LA_AGENTS = [
  { id: 'lidoPlain', name: 'Lidocaine plain', mgkg: 4.5, cap: 300, concentration: 10 },
  { id: 'lidoEpi', name: 'Lidocaine with epinephrine', mgkg: 7, cap: 500, concentration: 10 },
  { id: 'bupiPlain', name: 'Bupivacaine plain', mgkg: 2, cap: 175, concentration: 2.5 },
  { id: 'bupiEpi', name: 'Bupivacaine with epinephrine', mgkg: 3, cap: 225, concentration: 2.5 },
  { id: 'ropi', name: 'Ropivacaine · generic draft limit', mgkg: 3, cap: 225, concentration: 7.5 }
];
function renderLAForm() {
  const rows = LA_AGENTS.map((agent) => `<div class="la-entry-row"><strong>${esc(agent.name)}</strong><span>${agent.mgkg} mg/kg · ${agent.cap} mg cap (draft)</span><label for="la-conc-${agent.id}">Prepared concentration (mg/mL)</label><input id="la-conc-${agent.id}" name="conc_${agent.id}" type="number" min="0.01" step="any" value="${agent.concentration}" inputmode="decimal"><label for="la-volume-${agent.id}">Volume administered (mL)</label><input id="la-volume-${agent.id}" name="volume_${agent.id}" type="number" min="0" step="any" value="0" inputmode="decimal"></div>`).join('');
  const body = `<div class="form-grid">${field('Actual body weight (kg)', 'weight', 'number', { min: 0.5, max: 500, required: true })}${field('Height (cm) · needed only for IBW', 'height', 'number', { min: 30, max: 250 })}${select('Reference sex for Devine IBW estimate', 'sex', [['female','Female'],['male','Male']], { placeholder: 'Choose if using IBW' })}${select('Weight basis for mg/kg ceilings', 'basis', [['actual','Actual body weight'],['ibw','Ideal body weight (Devine estimate)']], { placeholder: 'Choose', required: true, full: true })}</div><div class="la-agent-list">${rows}</div>${resultSlot('la')}<p class="clinical-result-note">Generic adult reference ceilings are disputed and vary by source, route, site, age, comorbidity, and product label. The selected weight scalar is an educational what-if only; lean / ideal weight is not universally established for every local anesthetic. Mixed-agent fractions are added as a conservative screening gauge, not a validated toxicity threshold. Not for intravascular blocks, neuraxial use, or pediatric dosing.</p>`;
  return toolForm('la', body);
}
function renderInfusionForm() {
  return toolForm('infusion', `<div class="form-grid">${field('Weight (kg) · required for per-kg units', 'weight', 'number', { min: 0.1, max: 500 })}${field('Prepared concentration (mg/mL)', 'concentration', 'number', { min: 0.000001, max: 100000, required: true })}${field('Ordered dose / rate', 'dose', 'number', { min: 0, max: 1000000, required: true })}${select('Input unit', 'unit', [['mcgkgmin','mcg/kg/min'],['mcgkgh','mcg/kg/h'],['mcgmin','mcg/min'],['mgh','mg/h'],['mlh','mL/h']], { placeholder: 'Choose', required: true })}</div>${resultSlot('infusion')}<p class="clinical-result-note">Unit conversion only. Verify medication, patient-specific target, concentration, pump library, line, and units independently.</p>`);
}
const OPIOIDS = [
  ['morphinePO','Morphine · oral',30],
  ['morphineIV','Morphine · IV / SC',10],
  ['hydrocodonePO','Hydrocodone · oral',30],
  ['oxycodonePO','Oxycodone · oral',20],
  ['hydromorphonePO','Hydromorphone · oral',7.5],
  ['hydromorphoneIV','Hydromorphone · IV / SC',1.5],
  ['codeinePO','Codeine · oral',200]
];
function renderOpioidForm() {
  return toolForm('opioid', `<div class="form-grid">${select('Current opioid / route', 'from', OPIOIDS, { placeholder: 'Choose', required: true })}${select('Potential target opioid / route', 'to', OPIOIDS, { placeholder: 'Choose', required: true })}${field('Total current amount taken in 24 hours (mg)', 'daily', 'number', { min: 0, max: 100000, required: true })}${select('Optional incomplete cross-tolerance reduction', 'reduction', [['none','0% · same opioid / route only'],['25','25%'],['50','50%']], { placeholder: 'Choose reduction', required: true, help: 'A rotation commonly needs a 25–50% reduction; choose with senior / pharmacist review.' })}</div>${resultSlot('opioid')}<p class="clinical-result-note">Approximate adult equianalgesic arithmetic only; not a prescription or a CDC MME calculator. Methadone, buprenorphine, fentanyl patches, pediatric dosing, opioid-naïve starts, renal/hepatic failure, and complex rotations are intentionally excluded. The dose must be titrated to response and toxicity using the local conversion table.</p>`);
}
function renderPcaForm() {
  return toolForm('pca', `<div class="form-grid">${field('Prepared concentration (mg/mL)', 'concentration', 'number', { min: 0.0001, max: 10000, required: true })}${field('Demand bolus (mg)', 'bolus', 'number', { min: 0, max: 10000, required: true })}${field('Lockout interval (minutes)', 'lockout', 'number', { min: 1, max: 120, step: 1, required: true })}${field('Basal infusion (mg/hour) · enter 0 if none', 'basal', 'number', { min: 0, max: 10000, required: true })}${field('Clinician-administered boluses allowed per hour · optional', 'clinicianBoluses', 'number', { min: 0, max: 100, step: 1 })}${field('Clinician bolus amount (mg) · optional', 'clinicianDose', 'number', { min: 0, max: 10000 })}</div>${resultSlot('pca')}<p class="clinical-result-note">Calculator shows theoretical pump arithmetic only. It does not recommend PCA settings. Use a locally approved order set, pharmacist / pain-service review, independent pump-programming check, and appropriate sedation / respiratory monitoring. PCA-by-proxy defeats the patient-only demand safeguard.</p>`);
}
function renderConcentrationForm() {
  return toolForm('concentration', `<div class="form-grid">${select('Concentration label format', 'format', [['percent','Percent w/v (%)'],['ratio','Ratio · 1:x'] ], { placeholder: 'Choose label format', required: true })}${field('Percent value or ratio denominator x', 'labelValue', 'number', { min: 0.0001, max: 10000000, required: true })}${field('Prepared total volume (mL)', 'volume', 'number', { min: 0.001, max: 1000000, required: true })}</div>${resultSlot('concentration')}<p class="clinical-result-note">Converts stated concentration labels into amount/volume only (1% w/v = 10 mg/mL; ratio 1:x = 1000/x mg/mL). Enter the actual prepared label; verify drug, salt, units, and final volume independently.</p>`);
}
function renderMedicationRecordForm() {
  return toolForm('medication-record', `<div class="form-grid">${field('Generic medication name', 'medication', 'text', { required: true })}${field('Dose and unit', 'dose', 'text', { required: true })}${field('Route', 'route', 'text', { required: true })}${field('Concentration / strength as prepared', 'strength', 'text', { required: true })}${field('Source or local protocol name/version', 'source', 'text', { required: true, full: true })}${field('Date last checked · YYYY-MM-DD', 'checkedDate', 'date', { required: true })}<label class="clinical-check"><input type="checkbox" name="medicationReview"><span>A second qualified clinician checked this reference against the current local formulary.</span></label></div>${resultSlot('medication-record')}<p class="clinical-result-note">This creates an in-memory reference note only, not an order, administration record, or prescription. No data is persisted or exported.</p>`);
}
function renderMedicationsTab() {
  return `<div class="clinical-score-grid">${card('Local anesthetic · mixed-agent capacity gauge', 'Totals administered volume × actual concentration, compares each agent to its draft ceiling, then sums fractions.', renderLAForm(), ['la'], 'clinical-card-wide')}${card('Concentration-label converter', 'Percent w/v or 1:x ratio → mg/mL and total amount in a stated final volume.', renderConcentrationForm(), ['la'])}${card('Infusion-rate conversion', 'Convert between common dose-rate units and a prepared concentration; no target dose is recommended.', renderInfusionForm(), ['infusion'])}${card('Opioid equianalgesic helper', 'Reference-table conversions and optional cross-tolerance arithmetic · expert verification required.', renderOpioidForm(), ['opioid'])}${card('PCA arithmetic helper', 'Theoretical maximum delivered amount per hour from lockout, basal, and clinician bolus fields.', renderPcaForm(), ['pca'])}${card('Medication reference note', 'Draft in-memory note with source/version and independent-check status; not a prescription.', renderMedicationRecordForm())}</div>`;
}

function renderHemostasisTab() {
  const patterns = `<div class="form-grid">${select('Platform', 'platform', [['rotem','ROTEM'],['teg','TEG']], { placeholder: 'Choose', required: true })}${select('Clinical bleeding / active hemorrhage?', 'bleeding', [['yes','Yes'],['no','No / not clinically bleeding']], { placeholder: 'Choose', required: true })}${select('Clot initiation (ROTEM CT / TEG R)', 'initiation', [['notKnown','Not yet reviewed'],['prolonged','Prolonged'],['notProlonged','Not prolonged']], { placeholder: 'Choose', required: true })}${select('Clot build-up / propagation (CFT/K/alpha)', 'propagation', [['notKnown','Not yet reviewed'],['slow','Slow / reduced'],['notSlow','Not slow']], { placeholder: 'Choose', required: true })}${select('Fibrin-based clot firmness (FIBTEM / functional fibrinogen)', 'fibrin', [['notKnown','Not yet reviewed'],['reduced','Reduced'],['notReduced','Not reduced']], { placeholder: 'Choose', required: true })}${select('Overall clot strength (EXTEM MCF / TEG MA)', 'strength', [['notKnown','Not yet reviewed'],['reduced','Reduced'],['notReduced','Not reduced']], { placeholder: 'Choose', required: true })}${select('Fibrinolysis / lysis signal', 'lysis', [['notKnown','Not yet reviewed'],['increased','Increased / suspected'],['notIncreased','Not increased']], { placeholder: 'Choose', required: true })}</div>${fieldsetLegend('Physiologic prerequisites / context checked', [check('temperature','Core temperature / warming plan'),check('ph','Acidosis / perfusion context'),check('calcium','Ionized calcium / citrate load'),check('sourceControl','Bleeding source / surgical control'),check('anticoagulant','Anticoagulants / heparin effect'),check('labCorrelation','CBC, fibrinogen, PT/INR and local VHA reference')].join(''))}${resultSlot('rotem')}<p class="clinical-result-note">Interpret as patterns, not automatic component orders. TEG and ROTEM are not interchangeable; reagents, instruments, indications, and local algorithms differ. Many assays run at 37°C and can under-represent hypothermia, acidosis, and hypocalcemia. Correct physiology and surgical bleeding first; use local thresholds with a senior clinician.</p>`;
  return `<div class="clinical-score-grid">${card('ROTEM / TEG guided pattern review', 'Physiological prerequisites + qualitative pattern prompts; no generic thresholds or transfusion orders are embedded.', toolForm('rotem', patterns), ['rotem'], 'clinical-card-wide')}</div>`;
}

function renderCrisisTab(eventCount) {
  const aids = [
    ['mh','Malignant hyperthermia','MH cart · trigger cessation · local pathway'],
    ['last','Local anesthetic systemic toxicity','Stop injection · airway / oxygenation · current ASRA / local card'],
    ['anaphylaxis','Peri-operative anaphylaxis','Call for help · first-line resuscitation · local pathway'],
    ['airway','Difficult airway','Oxygenation state · attempt limit · rescue plan'],
    ['maternal','Maternal cardiac arrest','Maternal team roles · CPR · obstetric pathway'],
    ['bronchospasm','Severe bronchospasm','Check circuit / tube · oxygenation · local treatment pathway'],
    ['periop-arrest','Peri-operative cardiac arrest','Resuscitation roles · cause-specific modifications · post-ROSC plan'],
    ['high-spinal','High / total neuraxial block','Recognize progression · call for help · airway / hemodynamic support'],
    ['pph','Obstetric hemorrhage','Activate local hemorrhage response · source control · component / lab reassessment'],
    ['mtp','Massive transfusion protocol','Activate / assign roles · warming / labs · event time stamps · local MTP'],
    ['transfer','Critical-care transfer','Stabilize · destination acceptance · equipment / drug / team handover']
  ];
  const aidCards = aids.map(([key, title, subtitle]) => `<button class="checklist-card" type="button" data-action="open-checklist" data-checklist="${esc(key)}"><span class="check-icon">${title.includes('transfer') ? '⇢' : title.includes('transfusion') || title.includes('hemorrhage') ? '＋' : '!'}</span><span><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></span></button>`).join('');
  return `<div class="clinical-tool-callout"><strong>Use with local emergency systems:</strong> Call for help and follow the current HMC/Qatar-approved pathway. EtherLog prompts are not orders or replacements for a printed algorithm.</div><div class="toolkit-grid"><div class="card"><div class="card-head"><div><h3 class="card-title">Crisis cognitive aids</h3><p class="card-subtitle">Start a de-identified, locally timestamped event with a live elapsed timer.</p></div><span class="badge coral">${Number(eventCount) || 0} events</span></div><div class="checklist-grid">${aidCards}</div></div><div class="card"><div class="card-head"><div><h3 class="card-title">Event log design</h3><p class="card-subtitle">Each check, marker, start, and finish time remains in the local resident workspace.</p></div></div><div class="form-notice">${esc('MTP and transfer prompts deliberately contain no transfusion ratios, drug doses, or physiologic thresholds. Use the current HMC policy, blood-bank instructions, and receiving-team checklist.')}</div><p class="clinical-result-note">Event logs may contain sensitive contextual details even without patient identifiers. Keep all free text de-identified, store backups privately, and do not commit resident exports to a public repository.</p></div></div>`;
}

export function renderClinicalTools(activeTab = companion_session_store.activeToolTab, eventCount = 0) {
  const tab = TOOLKIT_TABS.some(([key]) => key === activeTab) ? activeTab : 'risk';
  setClinicalToolTab(tab);
  const content = tab === 'risk' ? renderRiskTab()
    : tab === 'liver-neuro' ? renderLiverNeuroTab()
      : tab === 'pediatric' ? renderPediatricTab()
        : tab === 'medications' ? renderMedicationsTab()
          : tab === 'hemostasis' ? renderHemostasisTab()
            : renderCrisisTab(eventCount);
  const tabs = TOOLKIT_TABS.map(([key, label]) => `<button id="clinical-tab-${esc(key)}" class="tool-tab ${tab === key ? 'active' : ''}" type="button" role="tab" data-action="clinical-tab" data-tab="${esc(key)}" aria-selected="${tab === key}" aria-controls="clinical-panel" tabindex="${tab === key ? '0' : '-1'}">${esc(label)}</button>`).join('');
  return `<section class="clinical-tools"><div class="clinical-warning"><strong>EDUCATIONAL DRAFT · NOT HMC-APPROVED</strong><span>Generic, cited model / medication defaults only. EtherLog has no clinical-review or HMC-approval record. Verify source, indication, local policy, patient factors, units, and calculations with a supervising clinician. Never use this as an order or sole decision aid. No patient identifiers are required.</span></div><div class="clinical-tabs" role="tablist" aria-label="Bedside calculator modules">${tabs}</div><div class="clinical-module-content" id="clinical-panel" role="tabpanel" aria-labelledby="clinical-tab-${esc(tab)}" data-clinical-module="${esc(tab)}">${content}</div><div class="clinical-session-note">Calculator inputs and selected tab are held only in <code>companion_session_store</code> memory. They are never written to device storage, analytics, or resident exports, and are cleared when this page session ends. Reference monographs remain in <code>encyclopedia_ref_store</code>.</div></section>`;
}

function missing(message = 'Complete the required values to calculate.') {
  return `<p class="clinical-muted">${esc(message)}</p>`;
}
function atLeast(value, minimum, maximum, label) {
  if (!Number.isFinite(value)) return `${label} is required.`;
  if (minimum !== undefined && value < minimum) return `${label} must be at least ${minimum}.`;
  if (maximum !== undefined && value > maximum) return `${label} must not exceed ${maximum}.`;
  return '';
}
function calculateSort(v) {
  const age = num(valueOf(v,'age'));
  const asa = valueOf(v,'asa'); const urgency = valueOf(v,'urgency'); const specialty = valueOf(v,'specialty'); const severity = valueOf(v,'severity'); const cancer = valueOf(v,'cancer');
  const error = atLeast(age,16,120,'Age') || (!['I','II','III','IV','V'].includes(asa) ? 'Choose a valid ASA class.' : '') || (!['elective','expedited','urgent','immediate'].includes(urgency) ? 'Choose a valid operative urgency.' : '') || (!['no','yes'].includes(specialty) ? 'Choose specialty category.' : '') || (!['minor','intermediate','major','xmajor'].includes(severity) ? 'Choose surgical severity.' : '') || (!['no','yes'].includes(cancer) ? 'Choose cancer status.' : '');
  if (error) return missing(error);
  const asaPoints = { I:0, II:0, III:1.411, IV:2.388, V:4.081 }[asa];
  const urgencyPoints = { elective:0, expedited:1.236, urgent:1.657, immediate:2.452 }[urgency];
  const agePoints = age < 65 ? 0 : age < 80 ? 0.777 : 1.591;
  const score = asaPoints + urgencyPoints + (specialty === 'yes' ? 0.712 : 0) + (severity === 'xmajor' ? 0.381 : 0) + (cancer === 'yes' ? 0.667 : 0) + agePoints;
  const risk = logisticPercent(-7.366 + score);
  return resultGroup([scoreValue('Risk score', round(score,3)), scoreValue('Estimated 30-day mortality in original model', `${round(risk,2)}%`, 'Group model estimate · not individualized or locally calibrated')], 'Original SORT 2014 coefficients reproduced; model scope and case mix differ from current SORT v2 / clinical-judgment recommendations.');
}
function calculatePpossum(v) {
  const physiologyKeys = ['phys_age','phys_cardiac','phys_respiratory','phys_sbp','phys_pulse','phys_gcs','phys_hb','phys_wbc','phys_urea','phys_sodium','phys_potassium','phys_ecg'];
  const operativeKeys = ['op_severity','op_count','op_bloodloss','op_contamination','op_malignancy','op_urgency'];
  if ([...physiologyKeys,...operativeKeys].some((key) => !['1','2','4','8'].includes(String(valueOf(v,key) ?? '')))) {
    return missing('Choose a valid 1 / 2 / 4 / 8 point category for all 12 physiological and 6 operative variables.');
  }
  const physiology = physiologyKeys.reduce((sum,key) => sum + num(valueOf(v,key),0),0);
  const operative = operativeKeys.reduce((sum,key) => sum + num(valueOf(v,key),0),0);
  if (physiology < 12 || physiology > 96 || operative < 6 || operative > 48) return missing('The selected point totals are outside the model’s valid score range.');
  const linear = -9.065 + 0.1692 * physiology + 0.1550 * operative;
  const risk = logisticPercent(linear);
  return resultGroup([scoreValue('Physiological score', physiology), scoreValue('Operative severity score', operative), scoreValue('Estimated in-hospital mortality', `${round(risk,2)}%`, 'Original model endpoint · not locally calibrated')], 'P-POSSUM was developed for surgical outcome audit. Its operative score includes intraoperative data; it is not a purely preoperative prediction or a Qatar-calibrated estimate.');
}
function calculateAriscat(v) {
  const age = num(valueOf(v,'age')); const spo2 = num(valueOf(v,'spo2')); const hb = num(valueOf(v,'hb'));
  const infection = valueOf(v,'infection'); const incision = valueOf(v,'incision'); const duration = valueOf(v,'duration'); const emergency = valueOf(v,'emergency');
  const error = atLeast(age,0,120,'Age') || atLeast(spo2,50,100,'Room-air SpO₂') || atLeast(hb,0,30,'Hemoglobin') || (!['no','yes'].includes(infection) ? 'Choose infection status.' : '') || (!['peripheral','upper','thoracic'].includes(incision) ? 'Choose incision.' : '') || (!['lt2','2to3','gt3'].includes(duration) ? 'Choose duration.' : '') || (!['no','yes'].includes(emergency) ? 'Choose emergency status.' : '');
  if (error) return missing(error);
  const points = (age <= 50 ? 0 : age <= 80 ? 3 : 16) + (spo2 >= 96 ? 0 : spo2 >= 91 ? 8 : 24) + (infection === 'yes' ? 17 : 0) + (hb <= 10 ? 11 : 0) + ({ peripheral:0, upper:15, thoracic:24 }[incision]) + ({ lt2:0, '2to3':16, gt3:23 }[duration]) + (emergency === 'yes' ? 8 : 0);
  const band = points < 26 ? ['Low', '1.6%'] : points < 45 ? ['Intermediate', '13.3%'] : ['High', '42.1%'];
  return resultGroup([scoreValue('ARISCAT points', points), scoreValue('Original risk band', band[0]), scoreValue('Validation-cohort PPC incidence', band[1], 'Observed group rate; not an individual probability')], 'Point bands: <26 low; 26–44 intermediate; ≥45 high. Original outcome was a broad set of postoperative pulmonary complications; calibration may differ locally.');
}
function calculateRcri(v) {
  const score = ['highSurgery','ihd','chf','cva','insulin','creatinine'].filter((key) => isChecked(v,key)).length;
  const risk = score === 0 ? '0.4%' : score === 1 ? '0.9%' : score === 2 ? '7%' : '11%';
  return resultGroup([scoreValue('RCRI', score), scoreValue('Original validation cohort', risk, 'Major cardiac complications · ≥3 factors grouped together')], 'Original event rates are cohort results and may not calibrate to other settings or newer outcomes. RCRI is not a perioperative mortality score.');
}
function calculateApfel(v) {
  const score = ['female','nonsmoker','history','opioids'].filter((key) => isChecked(v,key)).length;
  const risk = [10,21,39,61,79][score];
  return resultGroup([scoreValue('Apfel factors', `${score}/4`), scoreValue('Original 24-hour PONV incidence', `${risk}%`, 'Adult inhalational-anesthesia cohort without prophylaxis')], 'The percentages are group incidences from the original cohort, not a personal probability. Not a pediatric score; risk changes with technique and prophylaxis.');
}
function calculateCaprini(v) {
  const selected = Array.isArray(v.caprini) ? v.caprini : (v.caprini ? [v.caprini] : []);
  const score = selected.reduce((total, points) => total + num(points,0), 0);
  const band = score <= 1 ? '0–1 · very low / low' : score === 2 ? '2 · moderate' : score <= 4 ? '3–4 · higher' : '≥5 · highest common surgical band';
  return resultGroup([scoreValue('Caprini points', score), scoreValue('Common surgical stratum', band)], '2013 model includes new factors that were not tested in validation studies. Category cutoffs vary by surgical population; the score alone does not prescribe prophylaxis.');
}
function calculateOSMRS(v) {
  const bmi = num(valueOf(v,'bmi')); const age = num(valueOf(v,'age')); const male = valueOf(v,'male'); const hypertension = valueOf(v,'hypertension'); const pe = valueOf(v,'pe');
  const error = atLeast(bmi,0,120,'BMI') || atLeast(age,0,120,'Age') || (!['no','yes'].includes(male) ? 'Choose valid sex criterion.' : '') || (!['no','yes'].includes(hypertension) ? 'Choose hypertension status.' : '') || (!['no','yes'].includes(pe) ? 'Choose PE-risk composite status.' : '');
  if (error) return missing(error);
  const score = (bmi >= 50 ? 1 : 0) + (male === 'yes' ? 1 : 0) + (hypertension === 'yes' ? 1 : 0) + (pe === 'yes' ? 1 : 0) + (age >= 45 ? 1 : 0);
  const cls = score <= 1 ? 'A · lower group' : score <= 3 ? 'B · intermediate group' : 'C · higher group';
  return resultGroup([scoreValue('OS-MRS', `${score}/5`), scoreValue('Bariatric class', cls)], 'Developed for gastric bypass and validated in gastric-bypass cohorts. Do not apply the class as a general surgical mortality estimate; published mortality differed across cohorts.');
}
function calculateCFS(v) {
  const score = num(valueOf(v,'cfs')); const ageGroup = valueOf(v,'cfsAge');
  const error = atLeast(score,1,9,'CFS score') || (!Number.isInteger(score) ? 'CFS score must be an integer from 1 to 9.' : '') || (!['65plus','under65'].includes(ageGroup) ? 'Choose the age-context reminder.' : '');
  if (error) return missing(error);
  const caution = ageGroup === 'under65' ? 'Under 65: CFS is generally not validated; do not infer frailty from disability alone.' : 'Use baseline function (not acute illness state) and experienced clinical judgment.';
  return resultGroup([scoreValue('Recorded CFS number', `${score}/9`), scoreValue('Context', caution)], 'Number-entry only: descriptors and questionnaire are not reproduced pending the official permission process.');
}
function calculateChild(v) {
  const map = { bilirubin: {low:1,mid:2,high:3}, albumin:{high:1,mid:2,low:3}, inr:{low:1,mid:2,high:3}, ascites:{none:1,mild:2,severe:3}, encephalopathy:{none:1,mild:2,severe:3} };
  const keys = Object.keys(map);
  if (keys.some((key) => !Object.hasOwn(map[key],valueOf(v,key)))) return missing('Choose one valid category for all five Child–Pugh components.');
  const total = keys.reduce((sum,key) => sum + map[key][valueOf(v,key)], 0);
  const cls = total <= 6 ? 'A' : total <= 9 ? 'B' : 'C';
  return resultGroup([scoreValue('Child–Pugh total', `${total}/15`), scoreValue('Class', cls)], 'Class A: 5–6; B: 7–9; C: 10–15. This score is not a standalone anesthetic-risk prediction.');
}
function calculateMeld3(v) {
  const bili = num(valueOf(v,'bilirubin')); const cr = num(valueOf(v,'creatinine')); const inr = num(valueOf(v,'inr')); const na = num(valueOf(v,'sodium')); const alb = num(valueOf(v,'albumin'));
  const sex = valueOf(v,'female'); const age = valueOf(v,'adult');
  const error = atLeast(bili,0,100,'Bilirubin') || atLeast(cr,0,100,'Creatinine') || atLeast(inr,0,100,'INR') || atLeast(na,80,200,'Sodium') || atLeast(alb,0,20,'Albumin') || (!['0','1'].includes(sex) ? 'Choose the sex variable.' : '') || (!['adult','adolescent','under12'].includes(age) ? 'Choose age group.' : '');
  if (error) return missing(error);
  if (age !== 'adult') return missing('This is the adult MELD 3.0 calculator only. Use the official age-appropriate OPTN adolescent formula or PELD for candidates under 12 years.');
  const creatinine = isChecked(v,'dialysis') ? 3 : Math.min(3,Math.max(1,cr));
  const bilirubin = Math.max(1,bili); const ratio = Math.max(1,inr); const sodium = Math.min(137,Math.max(125,na)); const albumin = Math.min(3.5,Math.max(1.5,alb));
  const female = sex === '1' ? 1 : 0;
  const lnCr = Math.log(creatinine); const lnBili = Math.log(bilirubin); const lnInr = Math.log(ratio); const deltaNa = 137-sodium; const deltaAlbumin = 3.5-albumin;
  const raw = 1.33*female + 4.56*lnBili + 0.82*deltaNa - 0.24*deltaNa*lnBili + 9.09*lnInr + 11.14*lnCr + 1.85*deltaAlbumin - 1.83*deltaAlbumin*lnCr + 6;
  const score = Math.min(40,Math.max(6,Math.round(raw)));
  return resultGroup([scoreValue('MELD 3.0', score), scoreValue('Bounded calculation inputs', `Cr ${round(creatinine,2)} · Na ${sodium} · Alb ${albumin}`)], 'Uses the adult OPTN formula, including its variable bounds and dialysis rule. U.S. transplant allocation only; local program versions may differ.');
}
function calculateMeldNa(v) {
  const bili = num(valueOf(v,'bilirubin')); const cr = num(valueOf(v,'creatinine')); const inr = num(valueOf(v,'inr')); const na = num(valueOf(v,'sodium'));
  const error = atLeast(bili,0,100,'Bilirubin') || atLeast(cr,0,100,'Creatinine') || atLeast(inr,0,100,'INR') || atLeast(na,80,200,'Sodium');
  if (error) return missing(error);
  const creatinine = isChecked(v,'dialysis') ? 4 : Math.min(4,Math.max(1,cr));
  const bilirubin = Math.max(1,bili); const ratio = Math.max(1,inr);
  const meld = Math.min(40,Math.max(6,Math.round(10*(0.957*Math.log(creatinine)+0.378*Math.log(bilirubin)+1.12*Math.log(ratio)+0.643))));
  const sodium = Math.min(137,Math.max(125,na));
  const meldNa = meld > 11 ? Math.min(40,Math.max(6,Math.round(meld+1.32*(137-sodium)-0.033*meld*(137-sodium)))) : meld;
  return resultGroup([scoreValue('Classic MELD(i)', meld), scoreValue('MELD-Na · historical', meldNa), scoreValue('Bounded sodium', sodium, 'mmol/L')], 'Historical version; methods and rounding have varied. Not the current adult U.S. allocation model and not a perioperative-risk score.');
}
function calculateGCS(v) {
  const e = valueOf(v,'eye'); const verbal = valueOf(v,'verbal'); const motor = valueOf(v,'motor');
  if (!['1','2','3','4','nt'].includes(e) || !['1','2','3','4','5','nt'].includes(verbal) || !['1','2','3','4','5','6','nt'].includes(motor)) return missing('Select valid eye, verbal, and motor components.');
  const untestable = [];
  if (e === 'nt') untestable.push(['Eye',String(valueOf(v,'eyeReason') || '').trim()]);
  if (verbal === 'nt') untestable.push(['Verbal',String(valueOf(v,'verbalReason') || '').trim()]);
  if (motor === 'nt') untestable.push(['Motor',String(valueOf(v,'motorReason') || '').trim()]);
  if (untestable.some(([,reason]) => !reason)) return missing('Enter the reason for each component marked not testable.');
  if (untestable.length) {
    const components = `E${e === 'nt' ? 'NT' : e} · V${verbal === 'nt' ? 'NT' : verbal} · M${motor === 'nt' ? 'NT' : motor}`;
    const reasons = untestable.map(([component,reason]) => `${component}: ${reason}`).join(' · ');
    return resultGroup([scoreValue('GCS components', components),scoreValue('Not-testable reason(s)', reasons),scoreValue('Sum', 'Not calculated', 'At least one component is not testable')], 'Record each component and reason separately; do not substitute a numeric score.');
  }
  const total = Number(e)+Number(verbal)+Number(motor);
  return resultGroup([scoreValue('Components', `E${e} · V${verbal} · M${motor}`), scoreValue('GCS total', `${total}/15`)], 'Report components as well as total. Describe limiting factors and compare trend over time.');
}
function roundHalf(value) { return Math.round(value*2)/2; }
function calculateAirway(v) {
  const age = num(valueOf(v,'age')); const type = valueOf(v,'tubeType');
  const error = atLeast(age,0,18,'Age') || (!['cuffed','uncuffed','both'].includes(type) ? 'Choose the requested tube estimate.' : '');
  if (error) return missing(error);
  if (age < 2) return resultGroup([scoreValue('Age context', 'Infant / child under 2 years'),scoreValue('Formula', 'Not applied', 'Use current age-, weight-, and manufacturer-specific pediatric airway guidance')], 'Infant / under-2 airway sizing is deliberately not formula-estimated here; tube models and age/weight charts differ.');
  if (age > 10) return resultGroup([scoreValue('Age context', 'Older child / adolescent'),scoreValue('Formula', 'Not applied', 'Use anatomy, available adult sizes, and local airway guidance')], 'Age formulas in this helper are limited to ages 2–10 years.');
  const cuffed = roundHalf(age/4+3.5);
  const uncuffed = roundHalf(age/4+4);
  const depth = round(age/2+12,1);
  const metrics = type === 'cuffed' ? [scoreValue('Cuffed ETT ID estimate', `${cuffed.toFixed(1)} mm`),scoreValue('Oral depth estimate', `${depth} cm`)]
    : type === 'uncuffed' ? [scoreValue('Uncuffed ETT ID estimate', `${uncuffed.toFixed(1)} mm`),scoreValue('Oral depth estimate', `${depth} cm`)]
      : [scoreValue('Cuffed ETT ID estimate', `${cuffed.toFixed(1)} mm`),scoreValue('Uncuffed ETT ID estimate', `${uncuffed.toFixed(1)} mm`),scoreValue('Oral depth estimate', `${depth} cm`)];
  return resultGroup(metrics, 'Starting estimates only for ages 2–10. Prepare adjacent internal diameters ±0.5 mm; outer diameter differs by manufacturer. Do not force insertion. Confirm fit, cuff pressure, placement, and depth clinically.');
}
function calculateFluids(v) {
  const weight = num(valueOf(v,'weight')); const bolus = num(valueOf(v,'bolus'), NaN);
  const error = atLeast(weight,0.5,250,'Weight') || (Number.isFinite(bolus) && (bolus < 0 || bolus > 100) ? 'Clinician-entered bolus volume must be between 0 and 100 mL/kg.' : '');
  if (error) return missing(error);
  const rate = 4*Math.min(weight,10)+2*Math.min(Math.max(weight-10,0),10)+Math.max(weight-20,0);
  const daily = 100*Math.min(weight,10)+50*Math.min(Math.max(weight-10,0),10)+20*Math.max(weight-20,0);
  const metrics = [scoreValue('4–2–1 hourly estimate', `${round(rate,1)} mL/h`),scoreValue('100–50–20 daily estimate', `${round(daily,0)} mL/day`)];
  if (Number.isFinite(bolus)) metrics.push(scoreValue('Clinician-entered bolus volume', `${round(weight*bolus,1)} mL`, `${round(bolus,1)} mL/kg · not a dose recommendation`));
  return resultGroup(metrics, 'Maintenance estimates differ slightly because hourly shorthand is rounded. Adjust to the patient, fluid type, electrolytes, and local guidance.');
}
function calculatePals(v) {
  const weight = num(valueOf(v,'weight')); const drug = valueOf(v,'drug'); const concentration = num(valueOf(v,'concentration'),NaN);
  const error = atLeast(weight,0.3,250,'Weight') || (!drug ? 'Choose a medication and indication.' : '') || (Number.isFinite(concentration) && concentration <= 0 ? 'Prepared concentration must be greater than zero.' : '');
  if (error) return missing(error);
  const definitions = {
    epi: { dose:0.01, max:1, unit:'mg', label:'Epinephrine IV/IO', defaultConc:0.1 },
    amioFirst: { dose:5, max:300, unit:'mg', label:'Amiodarone · first dose IV/IO', defaultConc:NaN },
    amioSubsequent: { dose:5, max:150, unit:'mg', label:'Amiodarone · subsequent dose IV/IO', defaultConc:NaN },
    lido: { dose:1, max:NaN, unit:'mg', label:'Lidocaine IV/IO', defaultConc:NaN },
    atropine: { dose:0.02, min:0.1, max:0.5, unit:'mg', label:'Atropine IV/IO', defaultConc:NaN },
    adenosineFirst: { dose:0.1, max:6, unit:'mg', label:'Adenosine · first rapid IV/IO dose', defaultConc:NaN },
    adenosineSecond: { dose:0.2, max:12, unit:'mg', label:'Adenosine · second rapid IV/IO dose', defaultConc:NaN }
  }[drug];
  if (!definitions) return missing('Select a supported 2025 AHA/AAP PALS reference.');
  let dose = weight*definitions.dose;
  if (Number.isFinite(definitions.min)) dose = Math.max(definitions.min,dose);
  if (Number.isFinite(definitions.max)) dose = Math.min(definitions.max,dose);
  const actualConc = Number.isFinite(concentration) && concentration > 0 ? concentration : definitions.defaultConc;
  const metrics = [scoreValue(definitions.label, `${round(dose,3)} ${definitions.unit}`),scoreValue('Dose basis', `${definitions.dose} ${definitions.unit}/kg${Number.isFinite(definitions.min) ? ` · min ${definitions.min} ${definitions.unit}` : ''}${Number.isFinite(definitions.max) ? ` · max ${definitions.max} ${definitions.unit}` : ''}`)];
  if (Number.isFinite(actualConc) && actualConc > 0) metrics.push(scoreValue('Volume at stated / reference concentration', `${round(dose/actualConc,3)} mL`, `${round(actualConc,3)} mg/mL${concentration > 0 ? ' · entered' : ' · AHA algorithm reference for epinephrine'}`));
  else metrics.push(scoreValue('Syringe volume', 'Enter concentration', 'Use the actual prepared label; no generic stock concentration assumed'));
  return resultGroup(metrics, 'Check rhythm / indication, route, repeat interval, prepared concentration, and current algorithm; this calculation does not confirm appropriateness.');
}
function calculatePediatricAnaphylaxis(v) {
  const ageGroup = valueOf(v,'ageGroup'); const concentration = num(valueOf(v,'concentration'));
  const error = (!ageGroup ? 'Choose age group.' : '') || atLeast(concentration,0.0001,10000,'Prepared concentration');
  if (error) return missing(error);
  const doses = {
    under6mo: [0.1,0.15,'Under 6 months · RCUK range'],
    '6moTo6': [0.15,0.15,'6 months to 6 years'],
    '6to12': [0.3,0.3,'6 to 12 years'],
    over12: [0.5,0.5,'Over 12 years'],
    over12Small: [0.3,0.3,'Over 12 years · small / prepubertal child']
  }[ageGroup];
  if (!doses) return missing('Choose a supported age band from the cited algorithm.');
  const [minimum, maximum, label] = doses;
  const doseText = minimum === maximum ? `${round(minimum,3)} mg` : `${round(minimum,3)}–${round(maximum,3)} mg`;
  const volumeText = minimum === maximum ? `${round(minimum/concentration,3)} mL` : `${round(minimum/concentration,3)}–${round(maximum/concentration,3)} mL`;
  return resultGroup([scoreValue('Age-band reference dose · IM', doseText, label),scoreValue('Volume at entered concentration', volumeText, `${round(concentration,3)} mg/mL`)], 'RCUK 2021 reference only. Use IM adrenaline in the anterolateral thigh; repeat after 5 minutes if airway / breathing / circulation problems persist. Do not use this result as an IV dose; follow the current local pathway.');
}
function calculateCustomDose(v) {
  const weight = num(valueOf(v,'weight')); const dosePerKg = num(valueOf(v,'dosePerKg')); const unit = valueOf(v,'doseUnit'); const max = num(valueOf(v,'maxDose'),NaN); const concentration = num(valueOf(v,'concentration'));
  const error = atLeast(weight,0.1,500,'Weight') || atLeast(dosePerKg,0,100000,'Dose per kg') || atLeast(concentration,0.0001,100000,'Concentration') || (!['mg','mcg','unit'].includes(unit) ? 'Choose the dose unit.' : '') || (Number.isFinite(max) && max < 0 ? 'Maximum dose cannot be negative.' : '');
  if (error) return missing(error);
  let dose = weight*dosePerKg;
  if (Number.isFinite(max) && max >= 0) dose = Math.min(dose,max);
  return resultGroup([scoreValue('Calculated dose', `${round(dose,4)} ${unit}`),scoreValue('Volume at entered concentration', `${round(dose/concentration,4)} mL`, `${round(concentration,4)} ${unit}/mL`)], 'Arithmetic only. Confirm the maximum, rounding, concentration, route, and formulation against an approved source.');
}
function calculateConcentration(v) {
  const format = valueOf(v,'format'); const labelValue = num(valueOf(v,'labelValue')); const volume = num(valueOf(v,'volume'));
  const error = (!['percent','ratio'].includes(format) ? 'Choose a concentration-label format.' : '') || atLeast(labelValue,0.0001,10000000,'Label value') || atLeast(volume,0.001,1000000,'Prepared volume');
  if (error) return missing(error);
  const mgPerMl = format === 'percent' ? labelValue*10 : 1000/labelValue;
  if (!Number.isFinite(mgPerMl) || mgPerMl <= 0) return missing('The stated concentration cannot be converted.');
  return resultGroup([scoreValue('Converted concentration', `${round(mgPerMl,4)} mg/mL`),scoreValue('Total amount in prepared volume', `${round(mgPerMl*volume,3)} mg`, `${round(volume,3)} mL final volume`)], format === 'percent' ? 'Assumes percent w/v (1% = 10 mg/mL). Do not apply this conversion to a different percent convention.' : 'Assumes ratio 1:x means 1 g in x mL (1000/x mg/mL). Confirm the actual product / preparation label.');
}
function calculateMedicationRecord(v) {
  const medication = String(valueOf(v,'medication') || '').trim();
  const dose = String(valueOf(v,'dose') || '').trim();
  const route = String(valueOf(v,'route') || '').trim();
  const strength = String(valueOf(v,'strength') || '').trim();
  const source = String(valueOf(v,'source') || '').trim();
  const checkedDate = String(valueOf(v,'checkedDate') || '').trim();
  if (![medication,dose,route,strength,source,checkedDate].every(Boolean)) return missing('Complete medication, dose/unit, route, prepared strength, source/version, and check date.');
  return resultGroup([scoreValue('Medication', medication),scoreValue('Reference dose / unit', dose),scoreValue('Route · prepared strength', `${route} · ${strength}`),scoreValue('Source checked', `${source} · ${checkedDate}`),scoreValue('Second-clinician check', isChecked(v,'medicationReview') ? 'Marked checked' : 'Not marked · verify before use')], 'A draft note held only in this tab’s in-memory session. It is not an order, administration record, or approved local reference.');
}
function devineIBW(heightCm, sex) {
  if (!Number.isFinite(heightCm) || heightCm < 130 || heightCm > 220 || !['male','female'].includes(sex)) return NaN;
  return sex === 'male' ? 50 + 0.91*(heightCm-152.4) : 45.5 + 0.91*(heightCm-152.4);
}
function calculateLA(v) {
  const actualWeight = num(valueOf(v,'weight')); const basis = valueOf(v,'basis'); const height = num(valueOf(v,'height')); const sex = valueOf(v,'sex');
  if (!Number.isFinite(actualWeight) || actualWeight < 0.5 || actualWeight > 500 || !['actual','ibw'].includes(basis)) return missing('Enter an actual weight from 0.5 to 500 kg and choose a valid weight basis.');
  const ibw = devineIBW(height,sex);
  const dosingWeight = basis === 'ibw' ? ibw : actualWeight;
  if (!Number.isFinite(dosingWeight) || dosingWeight <= 0) return missing('For IBW mode, enter a plausible adult height and choose the formula reference sex.');
  let fraction = 0; let totalMg = 0; const details = [];
  for (const agent of LA_AGENTS) {
    const concentration = num(valueOf(v,`conc_${agent.id}`),agent.concentration);
    const volume = num(valueOf(v,`volume_${agent.id}`),0);
    if (!Number.isFinite(concentration) || concentration < 0 || !Number.isFinite(volume) || volume < 0) return missing('Use non-negative volume and concentration values for each agent.');
    if (volume > 0 && concentration <= 0) return missing(`Enter a positive prepared concentration for ${agent.name} when volume is administered.`);
    const maximum = Math.min(dosingWeight*agent.mgkg,agent.cap);
    const given = concentration*volume;
    const ratio = maximum > 0 ? given/maximum : 0;
    totalMg += given; fraction += ratio;
    if (volume > 0) details.push(`${agent.name}: ${round(given,1)} mg (${round(ratio*100,1)}% of draft ceiling)`);
  }
  const remaining = Math.max(0,1-fraction);
  const warning = fraction > 1 ? 'Combined fractional ceiling is exceeded; stop and obtain senior review.' : fraction >= 0.8 ? 'Near the combined reference ceiling; reassess all sources / sites and patient factors.' : 'Combined fraction remains below the draft reference ceiling; this does not establish safety.';
  const html = `<div class="la-gauge" role="img" aria-label="Combined local-anesthetic fraction ${round(fraction*100,1)} percent"><span style="width:${Math.min(100,Math.max(0,fraction*100))}%"></span></div>`;
  return `${resultGroup([scoreValue('Dosing-weight basis', `${round(dosingWeight,1)} kg`, basis === 'ibw' ? `Devine IBW estimate · actual ${round(actualWeight,1)} kg` : 'Actual body weight selected'),scoreValue('Total administered LA', `${round(totalMg,1)} mg`),scoreValue('Combined fraction', `${round(fraction*100,1)}%`, `${round(remaining*100,1)}% nominal fraction remaining`, fraction > 1 ? 'danger' : fraction >= .8 ? 'warning' : 'good')], warning)}${html}${details.length ? `<ul class="clinical-detail-list">${details.map((line)=>`<li>${esc(line)}</li>`).join('')}</ul>` : '<p class="clinical-muted">Enter administered volumes for each local-anesthetic agent.</p>'}`;
}
function calculateInfusion(v) {
  const weight = num(valueOf(v,'weight')); const concentration = num(valueOf(v,'concentration')); const dose = num(valueOf(v,'dose')); const unit = valueOf(v,'unit');
  const error = atLeast(concentration,0.000001,100000,'Concentration') || atLeast(dose,0,1000000,'Dose / rate') || (!['mcgkgmin','mcgkgh','mcgmin','mgh','mlh'].includes(unit) ? 'Choose valid input units.' : '') || (Number.isFinite(weight) && weight <= 0 ? 'Weight, if entered, must be greater than zero.' : '');
  if (error) return missing(error);
  if (unit.startsWith('mcgkg') && (!Number.isFinite(weight) || weight <= 0)) return missing('Weight is required for per-kilogram units.');
  let mgPerHour; let mlPerHour;
  if (unit === 'mcgkgmin') mgPerHour = dose*weight*60/1000;
  else if (unit === 'mcgkgh') mgPerHour = dose*weight/1000;
  else if (unit === 'mcgmin') mgPerHour = dose*60/1000;
  else if (unit === 'mgh') mgPerHour = dose;
  else if (unit === 'mlh') { mlPerHour = dose; mgPerHour = dose*concentration; }
  if (!Number.isFinite(mlPerHour)) mlPerHour = mgPerHour/concentration;
  const mcgPerMin = mgPerHour*1000/60;
  const mcgKgMin = Number.isFinite(weight) && weight > 0 ? mcgPerMin/weight : NaN;
  return resultGroup([scoreValue('Pump rate', `${round(mlPerHour,3)} mL/h`),scoreValue('Medication delivery', `${round(mgPerHour,4)} mg/h`),scoreValue('Equivalent rate', `${round(mcgPerMin,2)} mcg/min`),scoreValue('Weight-normalized rate', Number.isFinite(mcgKgMin) ? `${round(mcgKgMin,4)} mcg/kg/min` : 'Weight required')], 'Double-check unit prefixes and concentration: mg versus mcg errors can be life-threatening.');
}
function calculateOpioid(v) {
  const from = valueOf(v,'from'); const to = valueOf(v,'to'); const daily = num(valueOf(v,'daily')); const reduction = valueOf(v,'reduction');
  const error = (!OPIOIDS.some(([key])=>key===from) ? 'Choose a source opioid / route.' : '') || (!OPIOIDS.some(([key])=>key===to) ? 'Choose a target opioid / route.' : '') || atLeast(daily,0,100000,'Total 24-hour dose') || (!['none','25','50'].includes(reduction) ? 'Choose a valid rotation reduction.' : '');
  if (error) return missing(error);
  const fromRef = OPIOIDS.find(([key])=>key===from)[2]; const toRef = OPIOIDS.find(([key])=>key===to)[2];
  const oralMorphineEq = daily*30/fromRef;
  const equivalent = oralMorphineEq*toRef/30;
  const reductionValue = Number(reduction);
  const adjusted = equivalent*(1-reductionValue/100);
  return resultGroup([scoreValue('Approx. oral morphine equivalent', `${round(oralMorphineEq,2)} mg/24 h`),scoreValue('Target equianalgesic amount before reduction', `${round(equivalent,2)} mg/24 h`),scoreValue('Arithmetic after selected reduction', `${round(adjusted,2)} mg/24 h`, `${reductionValue}% reduction · requires prescriber / pharmacist confirmation`)], 'Equianalgesic ratios are approximate and population-based. Do not use the calculated value as a start order; route, formulation, organ function, tolerance, pain, monitoring, and local guidance govern.');
}
function calculatePca(v) {
  const concentration = num(valueOf(v,'concentration')); const bolus = num(valueOf(v,'bolus')); const lockout = num(valueOf(v,'lockout')); const basal = num(valueOf(v,'basal')); const clinicianBoluses = num(valueOf(v,'clinicianBoluses'),0); const clinicianDose = num(valueOf(v,'clinicianDose'),0);
  const error = atLeast(concentration,0.0001,10000,'Concentration') || atLeast(bolus,0,10000,'Demand bolus') || atLeast(lockout,1,120,'Lockout') || atLeast(basal,0,10000,'Basal rate') || atLeast(clinicianBoluses,0,100,'Clinician bolus count') || atLeast(clinicianDose,0,10000,'Clinician bolus dose');
  if (error) return missing(error);
  if (!Number.isInteger(clinicianBoluses)) return missing('Clinician-administered boluses per hour must be a whole number.');
  if (clinicianBoluses > 0 && clinicianDose <= 0) return missing('Enter a positive clinician bolus amount when clinician-administered boluses are allowed.');
  const demandPerHour = Math.floor(60/lockout);
  const total = demandPerHour*bolus+basal+clinicianBoluses*clinicianDose;
  return resultGroup([scoreValue('Maximum demand activations / hour', demandPerHour, 'Arithmetic estimate; confirm exact pump window behavior'),scoreValue('Theoretical maximum access', `${round(total,3)} mg/h`),scoreValue('Equivalent volume', `${round(total/concentration,3)} mL/h`, `at ${round(concentration,3)} mg/mL`)], 'Includes entered basal + demand + optional clinician boluses. Does not model pump-specific windows, dose stacking, clinical response, sedation, or respiratory risk.');
}
function calculateRotem(v) {
  const platform = valueOf(v,'platform'); const bleeding = valueOf(v,'bleeding');
  if (!['rotem','teg'].includes(platform) || !['yes','no'].includes(bleeding)) return missing('Choose a valid platform and clinical bleeding status to show interpretation prompts.');
  const categories = { initiation:['notKnown','prolonged','notProlonged'], propagation:['notKnown','slow','notSlow'], fibrin:['notKnown','reduced','notReduced'], strength:['notKnown','reduced','notReduced'], lysis:['notKnown','increased','notIncreased'] };
  if (Object.entries(categories).some(([key,allowed])=>!allowed.includes(valueOf(v,key)))) return missing('Choose a valid interpretation category for each required viscoelastic prompt.');
  const prompts = [];
  if (bleeding === 'no') prompts.push('No active bleeding selected: do not treat an isolated tracing; investigate the clinical context and trend.');
  else prompts.push('Active bleeding selected: prioritize source control, resuscitation, warming, and local major-hemorrhage pathway.');
  if (valueOf(v,'initiation') === 'prolonged') prompts.push('Prolonged initiation (ROTEM CT / TEG R): correlate with anticoagulant / heparin effect, factor availability, dilution, and sample / reagent context; consider paired assays and conventional labs.');
  if (valueOf(v,'propagation') === 'slow') prompts.push('Slow propagation (ROTEM CFT / TEG K or angle): review fibrinogen, platelet contribution, and the specific analyzer / reagent reference.');
  if (valueOf(v,'fibrin') === 'reduced') prompts.push('Reduced fibrin-based firmness: correlate FIBTEM / functional-fibrinogen finding with a Clauss fibrinogen and the indication-specific local algorithm.');
  if (valueOf(v,'strength') === 'reduced') prompts.push('Reduced overall clot strength: assess platelet count / function and fibrin-based contribution; do not infer a single component deficit from one value.');
  if (valueOf(v,'lysis') === 'increased') prompts.push('Increased lysis signal: confirm trace / assay quality, timing, and clinical context; consult the local antifibrinolytic pathway.');
  const unchecked = ['temperature','ph','calcium','sourceControl','anticoagulant','labCorrelation'].filter((key)=>!isChecked(v,key));
  if (unchecked.length) prompts.push(`Physiologic / context checks still unticked: ${unchecked.length}. A standard 37°C assay may not represent in-vivo hypothermia, acidosis, or hypocalcemia.`);
  if (prompts.length === 2 && valueOf(v,'initiation') !== 'prolonged' && valueOf(v,'propagation') !== 'slow' && valueOf(v,'fibrin') !== 'reduced' && valueOf(v,'strength') !== 'reduced' && valueOf(v,'lysis') !== 'increased') prompts.push('No selected pattern generates a specific interpretation. A reassuring tracing does not exclude clinically important coagulopathy or bleeding.');
  return `<ul class="clinical-detail-list">${prompts.map((item)=>`<li>${esc(item)}</li>`).join('')}</ul><p class="clinical-result-note">Qualitative guide only. Thresholds and transfusion triggers are device-, reagent-, indication-, and institution-specific; no transfusion order is produced.</p>`;
}

export function readClinicalForm(form) {
  const result = {};
  for (const [key, value] of new FormData(form).entries()) {
    if (key in result) result[key] = Array.isArray(result[key]) ? [...result[key], value] : [result[key], value];
    else result[key] = value;
  }
  return result;
}
export function calculateClinicalTool(key, values = {}) {
  switch (key) {
    case 'sort': return calculateSort(values);
    case 'ppossum': return calculatePpossum(values);
    case 'ariscat': return calculateAriscat(values);
    case 'rcri': return calculateRcri(values);
    case 'apfel': return calculateApfel(values);
    case 'caprini': return calculateCaprini(values);
    case 'osmrs': return calculateOSMRS(values);
    case 'cfs': return calculateCFS(values);
    case 'child': return calculateChild(values);
    case 'meld3': return calculateMeld3(values);
    case 'meldna': return calculateMeldNa(values);
    case 'gcs': return calculateGCS(values);
    case 'airway': return calculateAirway(values);
    case 'fluids': return calculateFluids(values);
    case 'pals': return calculatePals(values);
    case 'pediatric-anaphylaxis': return calculatePediatricAnaphylaxis(values);
    case 'custom-dose': return calculateCustomDose(values);
    case 'concentration': return calculateConcentration(values);
    case 'medication-record': return calculateMedicationRecord(values);
    case 'la': return calculateLA(values);
    case 'infusion': return calculateInfusion(values);
    case 'opioid': return calculateOpioid(values);
    case 'pca': return calculatePca(values);
    case 'rotem': return calculateRotem(values);
    default: return missing('Unknown clinical calculator.');
  }
}
export function updateClinicalToolForm(form) {
  if (!form || !form.dataset?.clinicalTool) return;
  const result = form.querySelector('[data-result]');
  if (!result) return;
  const html = calculateClinicalTool(form.dataset.clinicalTool, readClinicalForm(form));
  result.innerHTML = html;
}
export function updateClinicalTools(root = document) {
  for (const form of root.querySelectorAll('form[data-clinical-tool]')) updateClinicalToolForm(form);
}
export function handleClinicalToolChange(form) {
  if (!form || !form.dataset?.clinicalTool) return;
  const values = readClinicalForm(form);
  saveClinicalToolDraft(form.dataset.clinicalTool, values);
  updateClinicalToolForm(form);
}
export function restoreClinicalToolDrafts(root = document) {
  for (const form of root.querySelectorAll('form[data-clinical-tool]')) {
    const draft = getClinicalToolDraft(form.dataset.clinicalTool);
    if (!draft) continue;
    for (const [name, value] of Object.entries(draft)) {
      const controls = [...form.elements].filter((element) => element.name === name);
      if (!controls.length) continue;
      if (controls.every((element) => element.type === 'checkbox')) {
        const selected = new Set((Array.isArray(value) ? value : [value]).map(String));
        for (const element of controls) element.checked = selected.has(element.value);
      } else if (controls.length === 1) {
        controls[0].value = value ?? '';
      }
    }
    updateClinicalToolForm(form);
  }
}
