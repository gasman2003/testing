import { clearClinicalToolSession, handleClinicalToolChange, renderClinicalTools, restoreClinicalToolDrafts, setClinicalToolTab } from './clinical-tools.js';

/* EtherLog 1.3.0 · static, offline-first residency workspace */
const APP_VERSION = '1.3.0';
const SCHEMA_VERSION = 2;
const DB_NAME = 'etherlog-private-workspace';
const DB_STORE = 'root';
const DEFAULT_TARGETS = {
  peds12: 100, peds3: 20, peds3mo: 5, painInitial: 20,
  vaginal: 40, cesarean: 20, cardiac: 20, cpb: 10, majorVessel: 20,
  intrathoracic: 20, intracerebral: 20, openCranium: 11,
  epidural: 40, complex: 20, spinal: 40, pnb: 40
};
const MINIMUMS = [
  { key: 'peds12', label: 'Pediatric patients <12 yr', code: '01', group: 'core', color: 'cyan', detail: 'Patients younger than 12 requiring anesthesia.' },
  { key: 'peds3', label: 'Pediatric patients <3 yr', code: '02', group: 'nested', parent: 'peds12', color: 'cyan', detail: 'Nested within the pediatric <12 line.' },
  { key: 'peds3mo', label: 'Pediatric patients <3 mo', code: '03', group: 'nested', parent: 'peds3', color: 'cyan', detail: 'Nested within <3 yr and <12 yr.' },
  { key: 'painInitial', label: 'Initial pain evaluations', code: '04', group: 'core', color: 'violet', detail: 'New acute, chronic, or cancer-related pain evaluations.' },
  { key: 'vaginal', label: 'Vaginal deliveries', code: '05', group: 'core', color: 'coral', detail: 'Anesthetic care for patients undergoing vaginal delivery.' },
  { key: 'cesarean', label: 'Cesarean sections', code: '06', group: 'core', color: 'coral', detail: 'Cesarean cases; neuraxial cases may also count to spinal/epidural.' },
  { key: 'cardiac', label: 'Cardiac surgery', code: '07', group: 'core', color: 'rose', detail: 'Cardiac surgery; includes a nested CPB subminimum.' },
  { key: 'cpb', label: 'Cardiac surgery with CPB', code: '08', group: 'nested', parent: 'cardiac', color: 'rose', detail: 'Nested within cardiac surgery.' },
  { key: 'majorVessel', label: 'Major-vessel procedures', code: '09', group: 'core', color: 'amber', detail: 'Open/endovascular major vessels; excludes vascular-access surgery/repair.' },
  { key: 'intrathoracic', label: 'Non-cardiac intrathoracic', code: '10', group: 'core', color: 'blue', detail: 'Pulmonary, esophageal, mediastinal, or other non-cardiac intrathoracic.' },
  { key: 'intracerebral', label: 'Intracerebral procedures', code: '11', group: 'core', color: 'violet', detail: 'Intracerebral, including endovascular; majority must be open cranium.' },
  { key: 'openCranium', label: 'Open-cranium subset', code: '12', group: 'nested', parent: 'intracerebral', color: 'violet', detail: 'Starter target is the majority threshold of the 20-case line.' },
  { key: 'epidural', label: 'Epidural anesthetics / catheters', code: '13', group: 'core', color: 'cyan', detail: 'Epidural technique or peri-operative epidural catheter placement.' },
  { key: 'complex', label: 'Complex life-threatening pathology', code: '14', group: 'core', color: 'rose', detail: 'Immediate life-threatening pathology / complex injury cases.' },
  { key: 'spinal', label: 'Spinal anesthetics', code: '15', group: 'core', color: 'cyan', detail: 'Surgical procedures, including cesarean, with spinal anesthetics.' },
  { key: 'pnb', label: 'Peripheral nerve blocks', code: '16', group: 'core', color: 'cyan', detail: 'PNBs used in anesthetic technique or peri-operative analgesia.' }
];
const SITES = ['HGH', 'WWRC', 'Sidra', 'Heart Hospital', 'NCCCR', 'Rumailah', 'Ambulatory Care Center'];
const ROTATIONS = ['General OR', 'Obstetric anesthesia', 'Pediatric anesthesia', 'Cardiac anesthesia', 'Neuroanesthesia', 'Regional & acute pain', 'Chronic pain', 'Critical care', 'Pre-op clinic', 'NORA', 'PACU'];
const AGE_BANDS = ['<3 mo', '3 mo–<3 yr', '3–<12 yr', '12–17 yr', '18–64 yr', '≥65 yr'];
const COMPETENCIES = [
  { key: 'PC', name: 'Patient Care & Procedural Skills', short: 'Patient care', color: 'teal' },
  { key: 'MK', name: 'Medical Knowledge', short: 'Medical knowledge', color: 'cyan' },
  { key: 'PBLI', name: 'Practice-Based Learning & Improvement', short: 'Practice-based learning', color: 'violet' },
  { key: 'ICS', name: 'Interpersonal & Communication Skills', short: 'Communication', color: 'blue' },
  { key: 'PROF', name: 'Professionalism', short: 'Professionalism', color: 'coral' },
  { key: 'SBP', name: 'Systems-Based Practice', short: 'Systems-based practice', color: 'amber' }
];
const CHECKLISTS = {
  mh: {
    title: 'Malignant hyperthermia', subtitle: 'Crisis checklist · follow local MH protocol', color: 'coral',
    actions: [
      'Stop triggering agents; call for help and activate the local MH response.',
      'Give 100% oxygen with high fresh-gas flow; hyperventilate as directed by local protocol.',
      'Bring the MH cart and administer dantrolene using the approved local protocol.',
      'Treat hyperkalemia, acidosis, dysrhythmias, and hyperthermia per local pathway.',
      'Monitor ETCO₂, core temperature, blood gases, electrolytes, urine output, and response.',
      'Arrange ongoing critical care monitoring and complete a structured debrief/report.'
    ]
  },
  last: {
    title: 'Local anesthetic systemic toxicity', subtitle: 'Crisis checklist · ASRA/local protocol', color: 'cyan',
    actions: [
      'Stop local anesthetic injection; call for help and bring the lipid-emulsion kit.',
      'Support airway and oxygenation; avoid hypoxia, hypercarbia, and acidosis.',
      'Treat seizures and cardiovascular instability using the approved LAST pathway.',
      'Start 20% lipid emulsion using the current local/ASRA dosing card.',
      'Use modified resuscitation guidance; avoid medications identified in the local pathway.',
      'Continue monitoring and arrange post-event observation, documentation, and debrief.'
    ]
  },
  anaphylaxis: {
    title: 'Peri-operative anaphylaxis', subtitle: 'Crisis checklist · local anaphylaxis pathway', color: 'amber',
    actions: [
      'Stop suspected trigger(s); call for help and state “suspected anaphylaxis”.',
      'Give oxygen, support airway/ventilation, and position appropriately.',
      'Give epinephrine and rapid IV fluid resuscitation per the local algorithm.',
      'Reassess circulation and response; repeat first-line treatment per local protocol.',
      'Consider adjuncts only after first-line resuscitation is underway.',
      'Plan observation, tryptase sampling if indicated, allergy referral, and incident report.'
    ]
  },
  airway: {
    title: 'Difficult airway', subtitle: 'Crisis checklist · use the local airway algorithm', color: 'rose',
    actions: [
      'Call for help early; declare the current airway/oxygenation state clearly.',
      'Optimize oxygenation, positioning, equipment, and attempt conditions.',
      'Limit repeated attempts; change operator, device, or plan after each attempt.',
      'Use a supraglottic airway / rescue oxygenation strategy as indicated.',
      'If unable to intubate and unable to oxygenate, proceed to the local emergency front-of-neck access plan.',
      'Communicate the final plan, document the event, and arrange patient notification/debrief.'
    ]
  },
  maternal: {
    title: 'Maternal cardiac arrest', subtitle: 'Crisis checklist · local obstetric resuscitation pathway', color: 'violet',
    actions: [
      'Activate the maternal arrest response and request obstetric, neonatal, and resuscitation teams.',
      'Start high-quality CPR; use manual left uterine displacement when appropriate.',
      'Defibrillate and treat reversible causes using the current resuscitation algorithm.',
      'Optimize airway, oxygenation, IV/IO access, and medication delivery per local protocol.',
      'Prepare for resuscitative delivery when indicated; follow local timing and role assignments.',
      'Continue team communication, neonatal planning, documentation, and structured debrief.'
    ]
  },
  bronchospasm: {
    title: 'Severe bronchospasm', subtitle: 'Crisis checklist · local peri-operative respiratory emergency pathway', color: 'amber',
    actions: [
      'Call for help; announce suspected bronchospasm and assess oxygenation, ventilation, and circulation.',
      'Give oxygen and support ventilation; check circuit, tube position / patency, and equipment before escalating treatment.',
      'Reassess with waveform capnography, chest movement, auscultation, airway pressures, and hemodynamic trend.',
      'Consider competing or concurrent causes, including anaphylaxis, aspiration, obstruction, and pneumothorax.',
      'Treat using the current local bronchospasm pathway; request senior / critical-care support if response is inadequate.',
      'Reassess, plan postoperative monitoring, document the event, and complete a team debrief.'
    ]
  },
  'periop-arrest': {
    title: 'Peri-operative cardiac arrest', subtitle: 'Crisis checklist · current resuscitation algorithm and local peri-operative modifications', color: 'rose',
    actions: [
      'Declare cardiac arrest; call the resuscitation team and assign compressor, airway, monitor, medications, timer, and recorder roles.',
      'Start high-quality CPR and identify the rhythm; defibrillate when indicated by the current algorithm.',
      'Optimize oxygenation / ventilation and establish IV/IO access while minimizing interruptions in compressions.',
      'Search for and treat reversible causes; consider peri-operative context and follow local modification guidance.',
      'Use closed-loop communication and the current resuscitation algorithm; this aid contains no drug doses or energy settings.',
      'After ROSC, stabilize, arrange destination / handover, document times, and conduct a structured debrief.'
    ]
  },
  'high-spinal': {
    title: 'High / total neuraxial block', subtitle: 'Crisis checklist · local neuraxial complication pathway', color: 'cyan',
    actions: [
      'Recognize a rapidly ascending block, upper-limb weakness, impaired speech / ventilation, hypotension, or bradycardia after neuraxial dosing.',
      'Call for help; stop further neuraxial dosing and summon anesthesia, obstetric, and resuscitation support as appropriate.',
      'Support airway, oxygenation, and ventilation; prepare for assisted ventilation / airway management if needed.',
      'Monitor circulation and provide hemodynamic support under the current local protocol.',
      'Reassess block progression, consciousness, respiratory effort, and response continuously; consider alternate diagnoses.',
      'Continue observation until recovery is established; document timing, treatment, handover, and debrief.'
    ]
  },
  pph: {
    title: 'Obstetric hemorrhage', subtitle: 'Crisis checklist · local postpartum hemorrhage / major hemorrhage pathway', color: 'coral',
    actions: [
      'Activate the local obstetric hemorrhage response; call obstetric, anesthesia, midwifery, blood-bank, and additional teams as indicated.',
      'Assign roles and assess airway, breathing, circulation, mental status, ongoing loss, and response to treatment.',
      'Support uterine / surgical source control with the obstetric team; prepare for escalation or transfer to theatre.',
      'Establish access, send baseline and repeat investigations, warm the patient / fluids, and coordinate blood availability per local policy.',
      'Resuscitate and correct coagulopathy using the current local algorithm; this aid contains no transfusion ratios or medication doses.',
      'Reassess bleeding and physiology, plan ongoing monitoring, document key times, and complete handover / debrief.'
    ]
  },
  mtp: {
    title: 'Massive transfusion protocol', subtitle: 'Crisis checklist · local MTP and blood-bank instructions', color: 'rose',
    actions: [
      'Activate the institutional MTP and notify the blood bank; state location, callback, urgency, and responsible clinician.',
      'Assign a transfusion lead, runner, recorder / timekeeper, and person responsible for sample / product identification checks.',
      'Prioritize hemorrhage source control, large-bore access, warming, and continuous reassessment.',
      'Send and repeat blood count, blood gas, coagulation / fibrinogen, and ionized-calcium tests as directed by local protocol.',
      'Administer and monitor components / adjuncts only under the current local MTP; this aid contains no ratios or doses.',
      'Reassess response, de-escalate / stop MTP with the blood bank, return unused products as directed, document, and hand over.'
    ]
  },
  transfer: {
    title: 'Critical-care transfer', subtitle: 'Crisis checklist · local intrahospital / interfacility transfer policy', color: 'blue',
    actions: [
      'Stabilize immediate threats and identify the destination, indication, urgency, and appropriate transport team.',
      'Obtain accepting-team agreement; assign a transfer lead and confirm the receiving location is ready.',
      'Check airway / ventilator, oxygen supply, monitoring, power, suction, access, infusions, and equipment for the whole journey.',
      'Reconcile infusions, medications, lines, drains, blood products, and contingency plans with the sending and receiving teams.',
      'Give a structured handover with current status, events, investigations, treatment, outstanding tasks, and escalation plan.',
      'Confirm documentation, key timestamps, escort / contact details, and a face-to-face arrival handover.'
    ]
  }
};
const CASE_PRESETS = {
  csection: { procedure: 'Cesarean section', ageBand: '18–64 yr', asa: 'II', primaryTechnique: 'Spinal', secondaryTechnique: 'None', airway: 'None / not instrumented', site: 'WWRC', rotation: 'Obstetric anesthesia', flags: ['cesarean'], role: 'Primary anesthetic', supervision: 'Direct supervision' },
  lapchole: { procedure: 'Laparoscopic cholecystectomy', ageBand: '18–64 yr', asa: 'II', primaryTechnique: 'Volatile', secondaryTechnique: 'None', airway: 'Direct laryngoscopy · ETT', site: 'HGH', rotation: 'General OR', role: 'Primary anesthetic', supervision: 'Direct supervision' },
  tkr: { procedure: 'Total knee replacement', ageBand: '≥65 yr', asa: 'III', primaryTechnique: 'Combined (GA + regional)', secondaryTechnique: 'PNB', airway: 'Video laryngoscopy · ETT', site: 'HGH', rotation: 'Regional & acute pain', blocks: ['Adductor canal'], blockType: 'Single-shot', guidance: 'Ultrasound', role: 'Primary anesthetic', supervision: 'Direct supervision' },
  peds: { procedure: 'Pediatric tonsillectomy & adenoidectomy', ageBand: '3–<12 yr', asa: 'II', primaryTechnique: 'Volatile', secondaryTechnique: 'None', airway: 'SGA / LMA', site: 'Sidra', rotation: 'Pediatric anesthesia', role: 'Primary anesthetic', supervision: 'Direct supervision' }
};
const ICON_PATHS = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cases: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4V2m8 2V2M7 9h10M7 13h6"/>',
  care: '<path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.7A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11Z"/><path d="M4 12h4l2-3 3 6 2-3h5"/>',
  pace: '<path d="M3 17h3l3-9 4 12 3-8 2 5h3"/><path d="M4 4h16"/>',
  duty: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M8 2v3m8-3v3"/>',
  milestones: '<path d="M12 3 14.5 8.5 20.5 9.2 16 13.3 17.2 19.2 12 16.2 6.8 19.2 8 13.3 3.5 9.2 9.5 8.5z"/><path d="M19 4v4m-2-2h4"/>',
  academics: '<path d="M3 5.5 12 2l9 3.5-9 3.5z"/><path d="M6 8v6c3 3 9 3 12 0V8m3-2v7"/><path d="M4 19h16"/>',
  toolkit: '<path d="M4 6h16v13H4z"/><path d="M9 6V4h6v2m-7 5h8m-4-3v6"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20M8 7h8M8 10h8"/>',
  backup: '<path d="M4 4v6h6M20 20v-6h-6"/><path d="M5.5 15a7 7 0 0 0 12 2l2.5-3M18.5 9a7 7 0 0 0-12-2L4 10"/>',
  pd: '<path d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-6h6v6"/><path d="M9 10h.01M15 10h.01"/>',
  theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  moon: '<path d="M20.7 13A8.5 8.5 0 0 1 11 3.3 8.5 8.5 0 1 0 20.7 13Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5"/><path d="M5 20h14"/>',
  x: '<path d="m18 6-12 12M6 6l12 12"/>',
  spark: '<path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zm5 0h2m-7 5v2m5-5v5h2"/>',
  alert: '<path d="M10.3 4.3 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
  edit: '<path d="m16 4 4 4L8 20l-5 1 1-5zM14 6l4 4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  heart: '<path d="M20.8 8.7c0 5.3-8.8 10.3-8.8 10.3S3.2 14 3.2 8.7A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.7Z"/>',
  brain: '<path d="M12 18V5a3 3 0 0 0-5.8-1A4 4 0 0 0 4 11a4 4 0 0 0 2 7 3 3 0 0 0 6 0Zm0-13a3 3 0 0 1 5.8-1A4 4 0 0 1 20 11a4 4 0 0 1-2 7 3 3 0 0 1-6 0"/>'
};

function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ICON_PATHS.spark}</svg>`;
}
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function clamp(n, min, max) { return Math.min(max, Math.max(min, Number(n) || 0)); }
function isoNow() { return new Date().toISOString(); }
function localDate(d = new Date()) {
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear(); const m = String(date.getMonth() + 1).padStart(2, '0'); const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function dateFromDaysAgo(days) { const d = new Date(); d.setHours(10, 0, 0, 0); d.setDate(d.getDate() - days); return d; }
function dateLabel(value, options = {}) {
  if (!value) return '—';
  const d = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', ...(options.year ? { year: 'numeric' } : {}) }).format(d);
}
function dateTimeLabel(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d);
}
function daysBetween(a, b = new Date()) {
  if (!a) return null;
  const x = new Date(a); if (Number.isNaN(x.getTime())) return null;
  return Math.max(0, Math.floor((b.getTime() - x.getTime()) / 86400000));
}
function relativeDays(value) {
  const n = daysBetween(value);
  if (n === null) return 'Never exported';
  if (n === 0) return 'Today';
  if (n === 1) return '1 day ago';
  return `${n} days ago`;
}
function id(prefix = 'EL') {
  const token = (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${token.toUpperCase()}`;
}
function safeNumber(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? n : fallback; }
function splitCSVValue(value) {
  let text=String(value ?? '');
  if(typeof value==='string' && /^[\t\r ]*[=+\-@]/.test(text)) text=`'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function slug(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase(); }
function titleCase(value) { return String(value || '').replace(/\b\w/g, (s) => s.toUpperCase()); }

function getAppBase() {
  const path = location.pathname || '/';
  const pdMatch = path.match(/^(.*\/)(?:pd\/?$)/i);
  if (pdMatch) return pdMatch[1] || '/';
  if (path.endsWith('/404.html') || path.endsWith('/index.html')) return path.slice(0, path.lastIndexOf('/') + 1) || '/';
  return path.endsWith('/') ? path : (path.slice(0, path.lastIndexOf('/') + 1) || '/');
}
const APP_BASE = getAppBase();
const IS_PD_PATH = () => /\/pd\/?$/i.test(location.pathname);

function makeFreshState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    resident: { residentId: 'Res014', alias: 'Resident 014', level: 'CA-2', programStart: '2024-07-01', graduationDate: '2027-06-30', defaultSite: 'HGH' },
    settings: { theme: 'light', targets: { ...DEFAULT_TARGETS }, lastExportAt: null, sampleData: false },
    entries: [], dutyShifts: [], evaluations: [], milestones: [], academics: []
  };
}
let state = makeFreshState();
let dbPromise = null;
let storageOk = true;
let pdStore = { snapshots: [], residents: [], records: [], duplicateCount: 0, warnings: [], sourceNames: [], synthetic: false };
let pendingImport = null;
let casePhaseDraft = {};
let activeChecklistId = null;
let lastFeedbackId = null;
let printReportPreviousTitle = null;
let installPromptEvent = null;
let swRegistration = null;
let swWaiting = false;
let liveTimer = null;
let activeMediaRecorder = null;
let activeVoiceStream = null;
let voiceChunks = [];
let voiceTimeout = null;
let voiceObjectURL = null;
let voiceStartedAt = 0;
let caseFilter = 'all';
let caseSearch = '';
let selectedCareId = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB is unavailable')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open IndexedDB'));
  });
  return dbPromise;
}
async function readState() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const req = tx.objectStore(DB_STORE).get('workspace');
    req.onsuccess = () => resolve(req.result?.value || null);
    req.onerror = () => reject(req.error || new Error('Could not read workspace'));
  });
}
async function writeState() {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put({ key: 'workspace', value: state });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Could not save workspace'));
      tx.onabort = () => reject(tx.error || new Error('Save was aborted'));
    });
    storageOk = true;
  } catch (error) {
    storageOk = false;
    console.warn('EtherLog could not persist data to IndexedDB:', error);
  }
}
async function boot() {
  try {
    const stored = await readState();
    if (stored) state = migrateLocalState(stored);
    else await writeState();
  } catch (error) {
    storageOk = false;
    console.warn('EtherLog storage is unavailable; this session is memory-only.', error);
  }
  if (!state.settings) state.settings = makeFreshState().settings;
  if (!state.settings.targets) state.settings.targets = { ...DEFAULT_TARGETS };
  state.settings.targets = { ...DEFAULT_TARGETS, ...state.settings.targets };
  document.documentElement.dataset.theme = state.settings.theme || 'light';
  renderApp();
  registerServiceWorker();
}
function migrateLocalState(raw) {
  const base = makeFreshState();
  const version = Number(raw?.schemaVersion || 1);
  const resident = raw?.resident || {};
  const entries = Array.isArray(raw?.entries) ? raw.entries : (Array.isArray(raw?.cases) ? raw.cases.map((c) => ({ ...c, type: 'case' })) : []);
  return {
    ...base,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    resident: { ...base.resident, ...resident },
    settings: { ...base.settings, ...(raw?.settings || {}), targets: { ...DEFAULT_TARGETS, ...(raw?.settings?.targets || {}) } },
    entries: normalizeRows(entries, resident.residentId || base.resident.residentId, 'entry'),
    dutyShifts: normalizeRows(raw?.dutyShifts || [], resident.residentId || base.resident.residentId, 'shift'),
    evaluations: normalizeRows(raw?.evaluations || [], resident.residentId || base.resident.residentId, 'eval'),
    milestones: normalizeRows(raw?.milestones || [], resident.residentId || base.resident.residentId, 'mile'),
    academics: normalizeRows(raw?.academics || [], resident.residentId || base.resident.residentId, 'acad'),
    _migratedFrom: version < SCHEMA_VERSION ? version : undefined
  };
}
function normalizeRows(rows, defaultResidentId, prefix) {
  return (Array.isArray(rows) ? rows : []).map((row, index) => {
    const safe = row && typeof row === 'object' ? { ...row } : {};
    safe.entryId = safe.entryId || safe.id || `${prefix}-legacy-${index + 1}`;
    safe.residentId = safe.residentId || defaultResidentId;
    safe.createdAt = safe.createdAt || safe.updatedAt || safe.date || isoNow();
    safe.updatedAt = safe.updatedAt || safe.createdAt;
    if (prefix === 'entry' && !safe.type) safe.type = 'case';
    return safe;
  });
}
async function persist(render = false) {
  await writeState();
  if (render) renderApp();
}

function currentRoute() {
  const params = new URLSearchParams(location.search);
  if (params.get('f') === '1' || params.get('feedback') === '1') return 'feedback';
  if (IS_PD_PATH()) return 'pd';
  const hash = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  const valid = ['dashboard', 'cases', 'care', 'pace', 'duty', 'milestones', 'academics', 'toolkit', 'backup', 'encyclopedia'];
  return valid.includes(hash) ? hash : 'dashboard';
}
function navigate(route) {
  if (route === 'pd') {
    history.pushState({}, '', `${APP_BASE}pd/`);
  } else if (route === 'feedback') {
    history.pushState({}, '', `${APP_BASE}?f=1&r=${encodeURIComponent(state.resident.residentId)}&rot=GEN`);
  } else {
    history.pushState({}, '', `${APP_BASE}#/${route}`);
  }
  closeModal();
  renderApp();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function routeMeta(route) {
  return ({
    dashboard: ['Residency overview', 'Training cockpit', 'Your de-identified learning portfolio, pace signals, and most recent work.'],
    cases: ['OR & NORA case log', 'Clinical experience', 'Fast, de-identified case capture across theatres, procedural areas, and NORA.'],
    care: ['Pre-op, pain & critical care', 'Rotation workspace', 'Pre-op clinic, pain service, catheter follow-up, ICU, and rotation blocks.'],
    pace: ['Minimums & pace engine', 'ACGME-I tracker', '12 core lines, four nested subminimums, multi-counted cases, and editable starter targets.'],
    duty: ['Duty hours & call', 'Well-being monitor', 'Rolling 4-week hours, days off, rest intervals, calls, and a peer-swap check.'],
    milestones: ['Assessments & Milestones', 'Learning progression', 'Six core competencies, Milestones 2.0 levels, and consultant micro-evaluations.'],
    academics: ['Academics & CPD', 'Scholarship & teaching', 'CPD/CME, conferences, presentations, QI/scholarship, and board preparation.'],
    toolkit: ['Bedside clinical tools', 'Educational draft calculators', 'Cited risk scores, medication arithmetic, pediatric references, viscoelastic prompts, and timestamped crisis aids. Not HMC-approved.'],
    backup: ['Backup & restore', 'Your data, your device', 'Export a portable snapshot, restore or merge, and review your local-data footprint.'],
    encyclopedia: ['Clinical reference companion', 'Education only · draft library', 'Search the offline-ready reference collection. Draft monographs remain outside resident exports and require current local validation.'],
    pd: ['Program Director dashboard', 'Browser-only cohort review', 'Drop resident snapshots here for an in-memory, zero-server merge and CCC summary.']
  })[route] || ['Residency overview', 'Training cockpit', ''];
}
const NAV_ITEMS = [
  ['dashboard', 'Overview', 'home'], ['cases', 'OR & NORA log', 'cases'], ['care', 'Pre-op · Pain · ICU', 'care'],
  ['pace', 'Minimums & pace', 'pace'], ['duty', 'Duty hours', 'duty'], ['milestones', 'Milestones 2.0', 'milestones'],
  ['academics', 'Academics & CPD', 'academics'], ['toolkit', 'Bedside toolkit', 'toolkit'], ['backup', 'Backup & restore', 'backup'],
  ['encyclopedia', 'Clinical reference', 'book']
];
function navButton(route, label, glyph, activeRoute, compact = false) {
  const active = activeRoute === route || (route === 'cases' && activeRoute === 'care');
  return `<button class="nav-item ${active ? 'active' : ''}" type="button" data-route="${route}" aria-current="${active ? 'page' : 'false'}">${icon(glyph, 17)}<span>${escapeHTML(label)}</span></button>`;
}
function renderApp() {
  const route = currentRoute();
  document.documentElement.dataset.theme = state.settings.theme || 'light';
  const themeMeta=document.querySelector('meta[name="theme-color"]');
  if(themeMeta)themeMeta.content=state.settings.theme==='dark'?'#081215':'#f3f7f8';
  const meta = routeMeta(route);
  if (route === 'feedback') {
    document.getElementById('app').innerHTML = renderFeedbackPage();
    updateLiveTimer();
    return;
  }
  const page = route === 'pd' ? renderPDPage() : renderRoutePage(route);
  const sampleOn = Boolean(state.settings.sampleData);
  document.getElementById('app').innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand-lockup"><div class="brand-mark">E</div><div class="brand-name"><strong>EtherLog</strong><span>Residency · Qatar</span></div></div>
        <div class="nav-label">Workspace</div>
        <nav class="side-nav" aria-label="Primary navigation">${NAV_ITEMS.map(([r, label, glyph]) => navButton(r, label, glyph, route)).join('')}</nav>
        <div class="nav-label" style="margin-top:10px">Program</div>
        <nav class="side-nav">${navButton('pd', 'Program Director', 'pd', route)}</nav>
        <div class="side-bottom">
          <div class="side-note"><div class="side-note-top">${icon('shield', 15)} Private by design</div><p>Local IndexedDB only. No patient identifiers, accounts, or server sync.</p></div>
          <div class="side-footer"><strong>${escapeHTML(state.resident.level)}</strong> · ${escapeHTML(state.resident.residentId)}<br>App v${APP_VERSION} · Offline ready</div>
        </div>
      </aside>
      <div class="main-column">
        <header class="topbar">
          <div class="topbar-left">
            <div class="topbar-title-wrap"><span class="topbar-kicker">${escapeHTML(meta[1])}</span><h1 class="topbar-title">${escapeHTML(meta[0])}</h1><span class="topbar-subtitle">${escapeHTML(state.resident.level)} · ${escapeHTML(state.resident.alias)}</span></div>
          </div>
          <div class="topbar-actions">
            <span class="privacy-pill">${icon('shield', 14)} Local only</span>
            <button class="quiet-btn sample-toggle ${sampleOn ? 'is-on' : ''}" type="button" data-action="toggle-sample" aria-pressed="${sampleOn}">${icon('spark', 14)}${sampleOn ? 'Sample ON' : 'Try sample'}</button>
            ${installPromptEvent ? `<button class="icon-btn" type="button" data-action="install-app" aria-label="Install app" title="Install app">${icon('download', 17)}</button>` : ''}
            <button class="icon-btn" type="button" data-action="toggle-theme" aria-label="Switch theme" title="Switch theme">${state.settings.theme === 'dark' ? icon('theme', 17) : icon('moon', 17)}</button>
          </div>
        </header>
        <nav class="tablet-nav" aria-label="Workspace navigation">${NAV_ITEMS.map(([r, label, glyph]) => navButton(r, label, glyph, route)).join('')}${navButton('pd', 'PD', 'pd', route)}</nav>
        <div class="update-banner ${swWaiting ? 'is-visible' : ''}" id="update-banner">${icon('spark', 16)}<span>New version available — Tap to update</span><button type="button" data-action="update-app">Update now</button></div>
        ${storageOk ? '' : `<div class="duty-alert alert" style="margin:12px clamp(18px, 2.8vw, 42px) 0">${icon('alert',15)}<p><strong>Persistent local storage unavailable</strong>This session is memory-only in this browser. Do not rely on it for backup; use a supported browser with IndexedDB enabled.</p></div>`}
        <main class="workspace" id="main-content">${page}</main>
        <footer class="footer"><span><strong>EtherLog v${APP_VERSION}</strong> · Offline-first · Data stays on this device</span><div class="footer-links"><span>No patient identifiers</span><span>Local rules require program validation</span><button class="text-btn" type="button" data-action="open-profile">Profile & settings</button></div></footer>
      </div>
      <nav class="bottom-nav" aria-label="Mobile navigation">
        <button class="${route === 'dashboard' ? 'active' : ''}" type="button" data-route="dashboard">${icon('home', 19)}<span>Home</span></button>
        <button class="${route === 'cases' || route === 'care' ? 'active' : ''}" type="button" data-route="cases">${icon('cases', 19)}<span>Cases</span></button>
        <button class="${route === 'pace' ? 'active' : ''}" type="button" data-route="pace">${icon('pace', 19)}<span>Pace</span></button>
        <button class="${route === 'toolkit' ? 'active' : ''}" type="button" data-route="toolkit">${icon('toolkit', 19)}<span>Toolkit</span></button>
        <button type="button" data-action="more-menu">${icon('more', 19)}<span>More</span></button>
      </nav>
      ${route === 'pd' || route === 'encyclopedia' ? '' : `<button class="quick-fab" type="button" data-action="quick-log">${icon('plus', 19)}<span>Quick Log</span></button>`}
      <div class="modal-root" id="modal-root"></div>
      <div class="toast-stack" id="toast-stack" aria-live="polite"></div>
    </div>`;
  if (route === 'cases') applyCaseSearch();
  if (route === 'toolkit') {
    const clinicalRoot = document.getElementById('clinical-tools-root');
    if (clinicalRoot) restoreClinicalToolDrafts(clinicalRoot);
  }
  if (route === 'encyclopedia') void loadEncyclopediaView();
  updateLiveTimer();
}
function pageHeader(title, description, actions = '') {
  return `<div class="page-header"><div><h2 class="page-title">${title}</h2><p class="page-description">${description}</p></div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
}
function renderRoutePage(route) {
  if (route === 'dashboard') return renderDashboard();
  if (route === 'cases') return renderCasesPage();
  if (route === 'care') return renderCarePage();
  if (route === 'pace') return renderPacePage();
  if (route === 'duty') return renderDutyPage();
  if (route === 'milestones') return renderMilestonesPage();
  if (route === 'academics') return renderAcademicsPage();
  if (route === 'toolkit') return renderToolkitPage();
  if (route === 'backup') return renderBackupPage();
  if (route === 'encyclopedia') return renderEncyclopediaPage();
  return renderDashboard();
}
function renderEncyclopediaPage() {
  return `${pageHeader('Clinical reference companion', 'Search and browse educational monographs. Draft references are not clinically validated or a substitute for current local policy.', '')}
    <div id="encyclopedia-root" class="ency-root"><div class="ency-boot-note">Preparing the offline reference companion…</div></div>`;
}
async function loadEncyclopediaView() {
  const root = document.getElementById('encyclopedia-root');
  if (!root || !root.isConnected) return;
  try {
    const module = await import('./companion.js');
    if (document.getElementById('encyclopedia-root') !== root) return;
    await module.mountEncyclopedia(root);
  } catch (error) {
    if (document.getElementById('encyclopedia-root') !== root) return;
    root.textContent = 'The local reference companion could not be opened. Reload EtherLog and try again.';
    console.error('Clinical reference companion failed to mount:', error);
  }
}
function titleLevel(value) { return String(value || '').replace(/\s/g, ''); }
function getResidentId() { return state.resident?.residentId || 'Res014'; }
function sortNewest(rows) { return [...(rows || [])].sort((a, b) => new Date(b.updatedAt || b.createdAt || b.date || 0) - new Date(a.updatedAt || a.createdAt || a.date || 0)); }
function getCaseRows() { return state.entries.filter((e) => e.type === 'case'); }
function getEntryCounts() { return { cases: getCaseRows().length, pain: state.entries.filter((e) => e.type === 'pain').length, care: state.entries.filter((e) => ['preop', 'catheter', 'icu', 'rotation'].includes(e.type)).length }; }
function getTrainingFraction() {
  const start = new Date(`${state.resident.programStart || '2024-07-01'}T00:00:00`);
  const end = new Date(`${state.resident.graduationDate || '2027-06-30'}T23:59:59`);
  const now = new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return 0.5;
  return clamp((now - start) / (end - start), 0.04, 0.98);
}
function getTarget(key) { return safeNumber(state.settings.targets?.[key], DEFAULT_TARGETS[key] || 0); }
function getCreditKeys(record) {
  const keys = new Set();
  const flags = new Set(Array.isArray(record.flags) ? record.flags : []);
  const procedure = String(record.procedure || record.title || '').toLowerCase();
  const technique = `${record.primaryTechnique || ''} ${record.secondaryTechnique || ''}`.toLowerCase();
  const blocks = Array.isArray(record.blocks) ? record.blocks : [];
  const age = record.ageBand || '';
  if (record.type === 'pain' && (record.visitType === 'initial' || record.subtype === 'initial')) keys.add('painInitial');
  if (record.type !== 'case') return keys;
  if (['<3 mo', '3 mo–<3 yr', '3–<12 yr'].includes(age)) keys.add('peds12');
  if (['<3 mo', '3 mo–<3 yr'].includes(age)) keys.add('peds3');
  if (age === '<3 mo') keys.add('peds3mo');
  if (flags.has('vaginal') || /vaginal delivery/.test(procedure)) keys.add('vaginal');
  if (flags.has('cesarean') || /cesarean|c-section|c section/.test(procedure)) keys.add('cesarean');
  if (flags.has('cardiac') || /cardiac surgery|cabg|valve replacement|heart transplant/.test(procedure)) keys.add('cardiac');
  if ((flags.has('cpb') || record.modifiers?.includes?.('CPB')) && keys.has('cardiac')) keys.add('cpb');
  if ((flags.has('majorVessel') || /aortic|carotid endarterectomy|vascular reconstruction/.test(procedure)) && !flags.has('avAccess') && !/fistula|vascular access|av access/.test(procedure)) keys.add('majorVessel');
  if (flags.has('intrathoracic') || /thoracotomy|thoracoscopy|lung resection|esophagectomy|mediastinal/.test(procedure)) keys.add('intrathoracic');
  if (flags.has('intracerebral') || /craniotomy|intracerebral|aneurysm clipping|neurosurgical endovascular/.test(procedure)) keys.add('intracerebral');
  if ((flags.has('openCranium') || /craniotomy|open cranium/.test(procedure)) && keys.has('intracerebral')) keys.add('openCranium');
  if (flags.has('complex') || record.complexInjury || /polytrauma|life-threatening injury|major trauma/.test(procedure)) keys.add('complex');
  if (technique.includes('epidural') || technique.includes('cse') || technique.includes('combined spinal-epidural')) keys.add('epidural');
  if (technique.includes('spinal') || technique.includes('cse') || technique.includes('combined spinal-epidural')) keys.add('spinal');
  if (technique.includes('pnb') || blocks.length > 0 || record.blockType) keys.add('pnb');
  return keys;
}
function computeMinimumCounts(records = state.entries) {
  const counts = Object.fromEntries(MINIMUMS.map((m) => [m.key, 0]));
  for (const record of records || []) for (const key of getCreditKeys(record)) if (key in counts) counts[key] += 1;
  return counts;
}
function paceLineStatus(count, target, fraction = getTrainingFraction()) {
  const expected = target * fraction;
  if (count >= expected) return 'good';
  if (count >= expected * 0.85) return 'watch';
  return 'alert';
}
function getPaceSummary(records = state.entries) {
  const counts = computeMinimumCounts(records);
  const lineData = MINIMUMS.map((line) => {
    const target = getTarget(line.key);
    const count = counts[line.key] || 0;
    return { ...line, count, target, status: paceLineStatus(count, target), pct: target ? clamp(count / target * 100, 0, 100) : 0 };
  });
  const onPace = lineData.filter((x) => x.status === 'good').length;
  const avg = lineData.reduce((sum, x) => sum + (x.target ? Math.min(100, x.count / x.target * 100) : 0), 0) / Math.max(1, lineData.length);
  return { counts, lineData, onPace, avg, fraction: getTrainingFraction() };
}
function allRecordsSorted() {
  return sortNewest([...state.entries, ...state.dutyShifts.map((x) => ({ ...x, type: 'shift' })), ...state.evaluations.map((x) => ({ ...x, type: 'evaluation' })), ...state.milestones.map((x) => ({ ...x, type: 'milestone' })), ...state.academics.map((x) => ({ ...x, type: 'academic' }))]);
}
function backupBadge() {
  const stamp = state.settings.lastExportAt;
  const age = daysBetween(stamp);
  if (age === null) return { title: 'Not exported yet', label: 'No backup', klass: 'alert', age: null };
  if (age >= 30) return { title: `Last Exported: ${age} days ago`, label: `${age} days`, klass: 'alert', age };
  if (age >= 14) return { title: `Last Exported: ${age} days ago`, label: `${age} days`, klass: 'watch', age };
  return { title: `Last Exported: ${relativeDays(stamp)}`, label: age === 0 ? 'Today' : `${age} days`, klass: 'good', age };
}
function renderDashboard() {
  const counts = getEntryCounts();
  const pace = getPaceSummary();
  const duty = calculateDutyMetrics(state.dutyShifts);
  const backup = backupBadge();
  const trackedCount = Object.values(pace.counts).reduce((a, b) => a + b, 0);
  const circle = 2 * Math.PI * 49;
  const offset = circle * (1 - pace.onPace / 16);
  const coverage = Math.round(pace.avg);
  const recentCases = sortNewest(getCaseRows()).slice(0, 5);
  const chart = renderWeeklyChart();
  const sampleCTA = !state.settings.sampleData ? `<div class="sample-callout">${icon('spark', 18)}<p><strong>See EtherLog in motion</strong>Load synthetic, clearly marked sample data to explore pace rings, case details, charts, and every module. It never contains patient or real trainee information. <button class="text-btn" type="button" data-action="toggle-sample">Load sample data</button></p></div>` : '';
  return `${pageHeader(`Good ${getGreeting()}, ${escapeHTML(state.resident.alias.split(' ')[0] || 'Resident')}`, `A private training cockpit for ${escapeHTML(state.resident.level)} across the HMC clinical network.`, `<button class="secondary-btn" type="button" data-action="open-case">${icon('plus', 15)} Log a case</button><button class="quiet-btn" type="button" data-action="open-profile">${icon('edit', 15)} Profile</button>`)}
    <section class="grid grid-4" aria-label="Overview metrics">
      <div class="card stat-card accent-teal"><div class="stat-top"><span>OR + NORA cases</span><span class="stat-icon">${icon('cases', 15)}</span></div><div class="stat-value">${counts.cases}</div><div class="stat-meta">${trackedCount} tracked line credits</div></div>
      <div class="card stat-card accent-violet"><div class="stat-top"><span>On-pace lines</span><span class="stat-icon">${icon('pace', 15)}</span></div><div class="stat-value">${pace.onPace}<small style="font-size:13px;color:var(--muted)"> / 16</small></div><div class="stat-meta">${coverage}% average minimum coverage</div></div>
      <div class="card stat-card accent-amber"><div class="stat-top"><span>4-week duty avg</span><span class="stat-icon">${icon('clock', 15)}</span></div><div class="stat-value">${Math.round(duty.average)}<small style="font-size:13px;color:var(--muted)"> h</small></div><div class="stat-meta">${duty.status === 'alert' ? 'Above 80-hour threshold' : duty.status === 'watch' ? 'At 75+ hour watch line' : 'Rolling 4-week window'}</div></div>
      <div class="card stat-card accent-${backup.klass === 'alert' ? 'rose' : backup.klass === 'watch' ? 'amber' : 'cyan'}"><div class="stat-top"><span>Weekly backup</span><span class="stat-icon">${icon('backup', 15)}</span></div><div class="stat-value" style="font-size:18px;letter-spacing:-.035em">${escapeHTML(backup.label)}</div><div class="stat-meta">${backup.age === null ? 'Export a private JSON snapshot' : backup.age >= 14 ? 'Backup is due' : 'Snapshot is recent'}</div></div>
    </section>
    <div class="dashboard-grid" style="margin-top:16px">
      <div>
        <section class="card hero-card">
          <div class="hero-card-content"><div class="hero-eyebrow">${icon('spark', 14)} Training pace · ${escapeHTML(state.resident.level)} <span class="badge" style="color:#fff;background:rgba(255,255,255,.17)">${escapeHTML(state.resident.defaultSite || 'HMC')}</span></div><h2>${pace.onPace >= 12 ? 'You’re building a strong runway.' : 'Keep your learning arc visible.'}</h2><p>${pace.onPace} of 16 case-log lines are on pace for the current training point. Record cases steadily, then review attribution and targets with your program.</p><div class="hero-footer"><button class="primary-btn" type="button" data-route="pace">Open pace engine ${icon('arrow', 14)}</button><button class="hero-link" type="button" data-action="open-targets">Review program targets</button></div></div>
          <div class="hero-orbit"><svg class="hero-ring" width="150" height="150" viewBox="0 0 112 112"><circle class="track" cx="56" cy="56" r="49" fill="none" stroke-width="6"/><circle class="progress" cx="56" cy="56" r="49" fill="none" stroke-width="6" stroke-dasharray="${circle.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/></svg><div class="hero-ring-text"><strong>${pace.onPace}<small style="font-size:12px">/16</small></strong><span>on pace</span></div></div>
        </section>
        <div class="quick-action-grid">
          <button class="quick-action" data-action="open-case" type="button"><span class="quick-action-icon" style="--accent:var(--teal);--accent-soft:var(--teal-soft)">${icon('cases', 16)}</span><span><strong>Quick OR log</strong><small>Rapid case capture</small></span></button>
          <button class="quick-action" data-action="open-duty" type="button"><span class="quick-action-icon" style="--accent:var(--amber);--accent-soft:var(--amber-soft)">${icon('clock', 16)}</span><span><strong>Log a shift</strong><small>Hours & call</small></span></button>
          <button class="quick-action" data-action="open-care" type="button"><span class="quick-action-icon" style="--accent:var(--cyan);--accent-soft:var(--cyan-soft)">${icon('heart', 16)}</span><span><strong>Care follow-up</strong><small>Pre-op · pain · ICU</small></span></button>
          <button class="quick-action" data-action="open-checklist" data-checklist="airway" type="button"><span class="quick-action-icon" style="--accent:var(--coral);--accent-soft:var(--coral-soft)">${icon('alert', 16)}</span><span><strong>Crisis checklist</strong><small>Timestamped event</small></span></button>
        </div>
        <div class="section-title"><div><h2>Case activity</h2><p>Weekly case entries · recent 8 weeks</p></div><button class="text-btn" type="button" data-route="cases">View case log ${icon('chevron', 13)}</button></div>
        <div class="card"><div class="chart-wrap">${chart}</div></div>
        <div class="section-title"><div><h2>Recent clinical work</h2><p>De-identified records saved on this device</p></div><button class="text-btn" type="button" data-route="cases">All records ${icon('chevron', 13)}</button></div>
        <div class="card"><div class="recent-list">${recentCases.length ? recentCases.map(renderRecentCase).join('') : `<div class="empty-state" style="min-height:145px;border:0;background:transparent"><div><h3>No cases yet</h3><p>Start with a preset or turn on synthetic sample data.</p><button class="secondary-btn" data-action="open-case" type="button">Log first case</button></div></div>`}</div></div>
      </div>
      <aside class="dashboard-side">
        <div class="card"><div class="card-head"><div><h3 class="card-title">Minimum coverage</h3><p class="card-subtitle">Progress across tracked lines</p></div><span class="badge violet">${Math.round(getTrainingFraction() * 100)}% of training arc</span></div><div class="pace-summary"><div class="pace-donut"><svg width="112" height="112" viewBox="0 0 112 112"><circle class="track" cx="56" cy="56" r="42" fill="none" stroke-width="8"/><circle class="arc" cx="56" cy="56" r="42" fill="none" stroke-width="8" stroke-dasharray="${(2*Math.PI*42).toFixed(1)}" stroke-dashoffset="${(2*Math.PI*42*(1-coverage/100)).toFixed(1)}"/></svg><div class="pace-donut-copy"><strong>${coverage}%</strong><span>coverage</span></div></div><div class="pace-legend"><div class="pace-legend-row"><span class="legend-dot" style="--dot:var(--teal)"></span><span>On pace</span><strong>${pace.onPace}/16</strong></div><div class="pace-legend-row"><span class="legend-dot" style="--dot:var(--amber)"></span><span>Watch</span><strong>${pace.lineData.filter(x => x.status === 'watch').length}</strong></div><div class="pace-legend-row"><span class="legend-dot" style="--dot:var(--rose)"></span><span>Needs review</span><strong>${pace.lineData.filter(x => x.status === 'alert').length}</strong></div></div></div></div>
        <div class="card"><div class="card-head"><div><h3 class="card-title">Backup health</h3><p class="card-subtitle">Private JSON snapshot cadence</p></div>${icon('backup', 18)}</div><div class="backup-status ${backup.age === null ? 'copy-old' : backup.age >= 30 ? 'copy-old' : backup.age >= 14 ? 'copy-stale' : ''}"><div class="backup-status-icon">${icon('shield', 21)}</div><div class="backup-status-copy"><strong>${escapeHTML(backup.title)}</strong><span>${backup.age === null ? 'Weekly export recommended' : backup.age >= 30 ? 'Overdue · protect your local copy' : backup.age >= 14 ? 'Amber · export this week' : 'Local data remains on this device'}</span></div></div><button class="secondary-btn" style="width:100%;margin-top:11px" type="button" data-route="backup">Open backup manager</button></div>
        <div class="card"><div class="card-head"><div><h3 class="card-title">Duty-hour pulse</h3><p class="card-subtitle">Last rolling 4 weeks</p></div><span class="status-chip ${duty.status === 'alert' ? 'alert' : duty.status === 'watch' ? 'watch' : 'good'}">${duty.status === 'alert' ? 'Review' : duty.status === 'watch' ? 'Watch' : 'On track'}</span></div><div style="display:flex;align-items:flex-end;gap:5px"><strong style="font-size:31px;letter-spacing:-.06em">${Math.round(duty.average)}</strong><span style="padding-bottom:5px;color:var(--muted);font-size:11px">h / week avg</span></div><div class="progress-track" style="margin-top:10px"><div class="progress-fill" style="width:${clamp(duty.average/80*100,0,100)}%;--fill:${duty.status==='alert'?'var(--rose)':duty.status==='watch'?'var(--amber)':'var(--teal)'}"></div></div><button class="text-btn" style="padding-left:0;margin-top:7px" type="button" data-route="duty">Review schedule ${icon('arrow', 13)}</button></div>
        ${sampleCTA}
      </aside>
    </div>`;
}
function getGreeting() { const hour = new Date().getHours(); return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'; }
function renderWeeklyChart() {
  const buckets = [];
  const now = new Date();
  for (let i = 7; i >= 0; i--) {
    const end = new Date(now); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() - i * 7);
    const start = new Date(end); start.setDate(start.getDate() - 6); start.setHours(0, 0, 0, 0);
    const entries = getCaseRows().filter((e) => { const d = new Date(`${e.date || localDate(e.createdAt)}T12:00:00`); return d >= start && d <= end; });
    buckets.push({ label: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(start), value: entries.length });
  }
  const max = Math.max(5, ...buckets.map((b) => b.value));
  const width = 640; const height = 166; const left = 26; const right = 14; const top = 15; const bottom = 26;
  const plotW = width - left - right; const plotH = height - top - bottom;
  const pts = buckets.map((b, i) => ({ x: left + (plotW * i / 7), y: top + plotH - (b.value / max) * plotH, ...b }));
  const points = pts.map((p) => `${p.x},${p.y}`).join(' ');
  const area = `${left},${top + plotH} ${points} ${left + plotW},${top + plotH}`;
  const grid = [0, .5, 1].map((x) => { const y = top + plotH - plotH * x; return `<line class="chart-gridline" x1="${left}" x2="${width-right}" y1="${y}" y2="${y}"/><text x="3" y="${y+3}">${Math.round(max*x)}</text>`; }).join('');
  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Weekly case entries for the last eight weeks"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--teal)" stop-opacity=".22"/><stop offset="1" stop-color="var(--teal)" stop-opacity=".01"/></linearGradient></defs>${grid}<polygon class="chart-area" points="${area}"/><polyline class="chart-line" points="${points}"/>${pts.map((p) => `<circle class="chart-point" cx="${p.x}" cy="${p.y}" r="3.5"><title>${p.label}: ${p.value} cases</title></circle><text x="${p.x}" y="${height-6}" text-anchor="middle">${escapeHTML(p.label)}</text>`).join('')}</svg>`;
}
function renderRecentCase(record) {
  const technique = record.primaryTechnique || 'Anesthetic technique not set';
  return `<div class="recent-row"><span class="recent-glyph" style="--accent:var(--teal);--accent-soft:var(--teal-soft)">${icon('cases', 15)}</span><div class="recent-copy"><strong>${escapeHTML(record.procedure || 'Clinical case')}</strong><span>${escapeHTML(record.site || 'HMC')} · ${escapeHTML(technique)}</span></div><span class="recent-value">${dateLabel(record.date)}</span></div>`;
}

function renderCasesPage() {
  const rows = sortNewest(getCaseRows());
  const visible = caseFilter === 'all' ? rows : rows.filter((row) => {
    const text = `${row.procedure} ${row.rotation} ${row.site} ${row.primaryTechnique} ${row.airway}`.toLowerCase();
    if (caseFilter === 'regional') return /spinal|epidural|cse|pnb|block|regional/.test(`${text} ${row.secondaryTechnique || ''}`.toLowerCase());
    if (caseFilter === 'airway') return /ett|laryng|fiberoptic|dl|vl|airway/.test(text);
    if (caseFilter === 'nora') return row.flags?.includes('nora') || row.rotation === 'NORA' || row.modifiers?.includes?.('NORA');
    if (caseFilter === 'critical') return Boolean(row.criticalIncident);
    return true;
  });
  const actions = `<button class="quiet-btn" type="button" data-action="theatre-import">${icon('upload', 15)} Theatre-list paste</button><button class="secondary-btn" type="button" data-action="clone-last" ${rows.length ? '' : 'disabled'}>${icon('copy', 15)} Clone last case</button><button class="primary-btn" type="button" data-action="open-case">${icon('plus', 15)} Quick case log</button>`;
  return `${pageHeader('OR & NORA case log', 'A touch-first, de-identified log with presets, case cloning, multi-counting, and phase timestamps.', actions)}
    <div class="grid grid-4" style="margin-bottom:15px">
      <div class="card stat-card accent-teal"><div class="stat-top"><span>Cases logged</span><span class="stat-icon">${icon('cases', 15)}</span></div><div class="stat-value">${rows.length}</div><div class="stat-meta">All rotations · all HMC sites</div></div>
      <div class="card stat-card accent-cyan"><div class="stat-top"><span>Regional techniques</span><span class="stat-icon">${icon('heart', 15)}</span></div><div class="stat-value">${rows.filter((x) => getCreditKeys(x).has('spinal') || getCreditKeys(x).has('epidural') || getCreditKeys(x).has('pnb')).length}</div><div class="stat-meta">Spinal · epidural · PNB</div></div>
      <div class="card stat-card accent-violet"><div class="stat-top"><span>POCUS / TEE</span><span class="stat-icon">${icon('toolkit', 15)}</span></div><div class="stat-value">${rows.filter((x) => x.pocus || x.tee || x.lines?.pocus || x.lines?.tee).length}</div><div class="stat-meta">Supplemental counters</div></div>
      <div class="card stat-card accent-coral"><div class="stat-top"><span>Critical incidents</span><span class="stat-icon">${icon('alert', 15)}</span></div><div class="stat-value">${rows.filter((x) => x.criticalIncident).length}</div><div class="stat-meta">M&M reflection capture</div></div>
    </div>
    <div class="toolbar-row"><div class="filter-group" role="group" aria-label="Filter case log">${[['all','All cases'],['regional','Regional'],['airway','Airway'],['nora','NORA'],['critical','M&M / incident']].map(([key,label]) => `<button type="button" class="filter-chip ${caseFilter === key ? 'active' : ''}" data-case-filter="${key}">${label}</button>`).join('')}</div><label class="search-box">${icon('search', 16)}<input id="case-search" type="search" value="${escapeHTML(caseSearch)}" placeholder="Search procedure, site, rotation…" aria-label="Search case log"></label></div>
    <div class="record-list" id="case-record-list">${visible.length ? visible.slice(0, 100).map(renderCaseRecord).join('') : `<div class="empty-state"><div><span class="empty-state-icon">${icon('cases', 23)}</span><h3>${rows.length ? 'No matching cases' : 'Your case log is ready'}</h3><p>${rows.length ? 'Try another filter or clear the search.' : 'Use a one-tap preset for a rapid first entry. No patient identifiers are collected.'}</p><button class="primary-btn" type="button" data-action="open-case">${icon('plus', 15)} Log a case</button></div></div>`}</div>
    ${rows.length > 100 ? `<p class="card-subtitle" style="text-align:center;margin-top:13px">Showing the 100 most recent cases. Export JSON for the complete log.</p>` : ''}`;
}
function renderCaseRecord(row) {
  const technique = [row.primaryTechnique, row.secondaryTechnique].filter((x) => x && x !== 'None').join(' + ') || 'Technique not recorded';
  const credits = [...getCreditKeys(row)].map((key) => MINIMUMS.find((x) => x.key === key)?.label).filter(Boolean).slice(0, 3);
  return `<article class="record-card case-record" data-record-id="${escapeHTML(row.entryId)}" data-search="${escapeHTML(`${row.procedure || ''} ${row.rotation || ''} ${row.site || ''} ${technique} ${row.airway || ''}`.toLowerCase())}"><span class="record-marker" style="--accent:var(--teal);--accent-soft:var(--teal-soft)">${icon('cases', 17)}</span><div class="record-main"><h3>${escapeHTML(row.procedure || 'Clinical case')}</h3><p>${escapeHTML(row.rotation || 'General OR')} · ${escapeHTML(row.site || 'HMC')} · ${escapeHTML(row.ageBand || 'Age band not set')} · ASA ${escapeHTML(row.asa || '—')}${row.asaEmergency ? ' E' : ''}</p><div class="record-meta"><span class="tag">${escapeHTML(technique)}</span>${row.airway && row.airway !== 'None / not instrumented' ? `<span class="tag">${escapeHTML(row.airway)}</span>` : ''}${row.criticalIncident ? '<span class="badge rose">M&M reflection</span>' : ''}${credits.map((c) => `<span class="badge cyan">${escapeHTML(c)}</span>`).join('')}</div></div><div class="record-side"><span class="record-date">${dateLabel(row.date)}</span><button class="icon-btn record-chevron" type="button" data-action="show-record" data-id="${escapeHTML(row.entryId)}" aria-label="View case">${icon('chevron', 16)}</button></div></article>`;
}
function applyCaseSearch() {
  document.querySelectorAll('.case-record').forEach((row) => {
    const q = caseSearch.trim().toLowerCase();
    row.style.display = !q || row.dataset.search.includes(q) ? '' : 'none';
  });
}
function renderCarePage() {
  const careRows = sortNewest(state.entries.filter((e) => ['preop', 'pain', 'catheter', 'icu', 'rotation'].includes(e.type)));
  const selected = careRows.find((x) => x.entryId === selectedCareId) || careRows[0] || null;
  if (selected && selectedCareId !== selected.entryId) selectedCareId = selected.entryId;
  const types = [
    ['preop', 'Pre-op assessment', 'calendar', 'Risk, fasting, meds', 'cyan'],
    ['pain', 'Pain consult', 'heart', 'Initial + follow-up', 'violet'],
    ['catheter', 'Epidural / catheter', 'activity', 'Daily follow-up', 'blue'],
    ['icu', 'ICU / critical care', 'brain', 'Shift + procedures', 'coral'],
    ['rotation', 'Rotation block', 'cases', 'Block tracking', 'teal']
  ];
  const actions = `<button class="secondary-btn" type="button" data-action="open-care" data-kind="preop">${icon('plus', 15)} New assessment</button>`;
  const recentCare = careRows.slice(0, 12);
  const selectedCard = selected ? renderCareDetail(selected) : `<div class="detail-placeholder">${icon('heart', 28)}<p>Select a care entry to review its de-identified detail, or start a new assessment.</p></div>`;
  return `${pageHeader('Pre-op, pain & critical care', 'A split-view workspace for pre-op clinic, pain service, epidural rounds, SICU/MICU, and rotation blocks.', actions)}
    <div class="care-layout">
      <section class="care-sidebar">
        <div class="card"><div class="card-head"><div><h3 class="card-title">Start a quick entry</h3><p class="card-subtitle">Pick the clinical context</p></div></div><div class="care-type-grid">${types.map(([kind,label,glyph,sub,color]) => `<button class="care-type-card" type="button" data-action="open-care" data-kind="${kind}" style="--accent:var(--${color});--accent-soft:var(--${color}-soft)"><span class="care-type-icon">${icon(glyph, 15)}</span><span><strong>${label}</strong><small>${sub}</small></span></button>`).join('')}</div></div>
        <div class="card"><div class="card-head"><div><h3 class="card-title">Recent care activity</h3><p class="card-subtitle">${careRows.length} records · no identifiers</p></div><span class="badge cyan">${careRows.length}</span></div><div class="record-list">${recentCare.length ? recentCare.map((row) => `<button type="button" class="record-card" style="width:100%;text-align:left;${selected?.entryId === row.entryId ? 'border-color:var(--teal)' : ''}" data-action="select-care" data-id="${escapeHTML(row.entryId)}"><span class="record-marker" style="--accent:var(--cyan);--accent-soft:var(--cyan-soft)">${icon(getTypeIcon(row.type), 15)}</span><span class="record-main"><strong style="display:block;font-size:10px">${escapeHTML(row.title || row.procedure || careTypeLabel(row.type))}</strong><span style="color:var(--muted);font-size:9px">${escapeHTML(row.site || 'HMC')} · ${dateLabel(row.date)}</span></span>${icon('chevron', 14)}</button>`).join('') : `<p class="card-subtitle">No care records yet.</p>`}</div></div>
      </section>
      <section class="card care-detail">${selectedCard}</section>
    </div>`;
}
function getTypeIcon(type) { return ({ preop: 'calendar', pain: 'heart', catheter: 'activity', icu: 'brain', rotation: 'cases', shift: 'clock', milestone: 'milestones', academic: 'academics', evaluation: 'milestones' })[type] || 'file'; }
function careTypeLabel(type) { return ({ preop: 'Pre-op assessment', pain: 'Pain service record', catheter: 'Catheter follow-up', icu: 'ICU record', rotation: 'Rotation block' })[type] || 'Clinical record'; }
function renderCareDetail(row) {
  const highlights = [];
  if (row.type === 'preop') highlights.push(['ASA', `${row.asa || '—'}${row.asaEmergency ? ' E' : ''}`], ['Airway risk', row.airwayRisk || 'Not flagged'], ['Anticoagulation', row.anticoagulation || 'Plan not recorded']);
  else if (row.type === 'pain') highlights.push(['Visit', row.visitType === 'initial' ? 'Initial evaluation' : 'Follow-up'], ['Pain type', row.painCategory || '—'], ['Pain score', row.painScore ? `${row.painScore}/10` : '—']);
  else if (row.type === 'catheter') highlights.push(['Device', row.catheterType || '—'], ['Analgesia', row.analgesiaScore ? `${row.analgesiaScore}/10` : '—'], ['Motor block', row.motorBlock || 'Not recorded']);
  else if (row.type === 'icu') highlights.push(['Shift / procedure', row.activity || 'ICU shift'], ['Ventilation', row.ventilation || '—'], ['Rotation', row.rotation || 'Critical care']);
  else highlights.push(['Rotation', row.rotationName || row.title || '—'], ['Start', dateLabel(row.startDate || row.date)], ['End', dateLabel(row.endDate)]);
  const labels = row.type === 'preop' ? [['Comorbidities', row.comorbidities], ['Investigations', row.investigations], ['Fasting plan', row.fastingPlan], ['Medication plan', row.medicationPlan]]
    : row.type === 'pain' ? [['Modalities', row.modalities], ['Interventional plan', row.interventionalPlan], ['Plan / reflection', row.plan]]
    : row.type === 'catheter' ? [['Dermatomes / analgesia', row.dermatomes], ['Side effects', row.sideEffects], ['Adjustments', row.adjustments], ['Removal', row.removal]]
    : row.type === 'icu' ? [['Procedures', row.procedures], ['Critical care notes', row.notes]]
    : [['Learning objectives', row.objectives], ['Notes', row.notes]];
  return `<div class="detail-header"><div><span class="badge cyan">${escapeHTML(careTypeLabel(row.type))}</span><h2 style="margin-top:8px">${escapeHTML(row.title || row.procedure || row.rotationName || careTypeLabel(row.type))}</h2><p>${escapeHTML(row.site || 'HMC')} · ${escapeHTML(row.rotation || row.rotationName || 'Clinical service')} · ${dateLabel(row.date, {year:true})}</p></div><button class="icon-btn" type="button" data-action="show-record" data-id="${escapeHTML(row.entryId)}" aria-label="Open full details">${icon('edit', 15)}</button></div><div class="detail-stat-row">${highlights.map(([label,value]) => `<div class="detail-stat"><strong>${escapeHTML(value || '—')}</strong><span>${escapeHTML(label)}</span></div>`).join('')}</div><div class="care-selected">${labels.filter(([,v]) => v).map(([label,value]) => `<div class="modal-subcard"><h3>${escapeHTML(label)}</h3><p>${escapeHTML(value)}</p></div>`).join('') || `<div class="detail-placeholder" style="min-height:140px"><p>No additional narrative was saved.</p></div>`}<div class="form-notice">${icon('shield', 14)} This workspace is not a medical record. Do not add names, QIDs, MRNs, or identifiable patient details.</div></div>`;
}

function openModal(html, panelClass = '') {
  const root = document.getElementById('modal-root');
  if (!root) return;
  clearInterval(liveTimer);
  root.innerHTML = `<div class="modal-scrim" role="presentation"><section class="modal-panel ${panelClass}" role="dialog" aria-modal="true">${html}</section></div>`;
  const firstInput = root.querySelector('input:not([type=hidden]), select, textarea, button');
  if (firstInput && window.innerWidth > 767) setTimeout(() => firstInput.focus({ preventScroll: true }), 60);
  const panel = root.querySelector('.modal-panel');
  if (panel) panel.scrollTop = 0;
  liveTimer = setInterval(updateLiveTimer, 1000);
}
function closeModal() {
  clearInterval(liveTimer);
  liveTimer = null;
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  casePhaseDraft = {};
  activeChecklistId = null;
  pendingImport = null;
}
function modalShell(title, subtitle, body, panelClass = '', footer = '') {
  return `<div class="modal-handle"></div><div class="modal-header"><div><h2>${title}</h2><p>${subtitle}</p></div><button class="icon-btn modal-close" type="button" data-action="close-modal" aria-label="Close">${icon('x', 17)}</button></div>${body}${footer}`;
}
function field(label, name, value = '', type = 'text', options = {}) {
  const idText = options.id || name;
  const required = options.required ? 'required' : '';
  const placeholder = options.placeholder ? `placeholder="${escapeHTML(options.placeholder)}"` : '';
  const min = options.min !== undefined ? `min="${options.min}"` : '';
  const max = options.max !== undefined ? `max="${options.max}"` : '';
  const step = options.step ? `step="${options.step}"` : '';
  const cls = options.full ? ' full' : '';
  const help = options.help ? `<small>${options.help}</small>` : '';
  return `<div class="form-field${cls}"><label for="${escapeHTML(idText)}">${label}</label><input id="${escapeHTML(idText)}" name="${escapeHTML(name)}" type="${type}" value="${escapeHTML(value)}" ${required} ${placeholder} ${min} ${max} ${step}>${help}</div>`;
}
function selectField(label, name, options, value = '', config = {}) {
  const opts = options.map((opt) => {
    const item = Array.isArray(opt) ? opt : [opt, opt];
    return `<option value="${escapeHTML(item[0])}" ${String(item[0]) === String(value) ? 'selected' : ''}>${escapeHTML(item[1])}</option>`;
  }).join('');
  return `<div class="form-field ${config.full ? 'full' : ''}"><label for="${escapeHTML(name)}">${label}</label><select id="${escapeHTML(name)}" name="${escapeHTML(name)}" ${config.required ? 'required' : ''}>${config.placeholder ? `<option value="">${escapeHTML(config.placeholder)}</option>` : ''}${opts}</select>${config.help ? `<small>${config.help}</small>` : ''}</div>`;
}
function checkboxOption(name, label, checked = false, color = '') {
  return `<label class="check-option" ${color ? `style="--accent:var(--${color});--accent-soft:var(--${color}-soft)"` : ''}><input type="checkbox" name="${escapeHTML(name)}" value="1" ${checked ? 'checked' : ''}><span>${label}</span></label>`;
}
function openCaseModal(seed = null, cloned = false) {
  const base = seed ? { ...seed } : {};
  casePhaseDraft = {};
  const date = base.date || localDate();
  const presetButtons = `<div class="form-field full"><span class="field-label">Start with a smart preset</span><div class="preset-row">${[['csection','C-Section under Spinal'],['lapchole','Lap Chole GA-ETT'],['tkr','TKR + Adductor Canal Block'],['peds','Pediatric T&A']].map(([key,label]) => `<button class="preset-btn" type="button" data-action="apply-case-preset" data-preset="${key}">${icon('spark', 13)} ${label}</button>`).join('')}</div></div>`;
  const phases = [['anesthesiaStart','Anesthesia start'],['induction','Induction'],['surgicalStart','Surgical start'],['emergence','Emergence'],['pacuHandover','PACU handover']];
  const phaseHtml = phases.map(([key,label]) => `<button class="phase-chip" type="button" data-action="mark-phase" data-phase="${key}"><strong>${label}</strong><span id="phase-${key}">Tap to stamp</span></button>`).join('');
  const body = `<form id="case-form" data-form="case" autocomplete="off">
    <div class="form-grid">
      ${presetButtons}
      <div class="form-divider">Quick case snapshot</div>
      ${field('Procedure / case label', 'procedure', base.procedure || '', 'text', { required: true, placeholder: 'e.g., Laparoscopic cholecystectomy' })}
      ${field('Case date', 'date', date, 'date', { required: true })}
      ${selectField('Hospital site', 'site', SITES, base.site || state.resident.defaultSite || 'HGH', { required: true })}
      ${selectField('Rotation', 'rotation', ROTATIONS, base.rotation || 'General OR')}
      ${selectField('Age band', 'ageBand', AGE_BANDS, base.ageBand || '18–64 yr', { required: true })}
      ${selectField('Sex', 'sex', [['Female','Female'],['Male','Male'],['Intersex / another','Intersex / another'],['Not recorded','Not recorded']], base.sex || 'Not recorded')}
      ${selectField('ASA physical status', 'asa', ['I','II','III','IV','V','VI'], base.asa || 'II', { required: true })}
      ${checkboxOption('asaEmergency', 'Emergency modifier (E)', Boolean(base.asaEmergency), 'amber')}
      ${selectField('Supervision / role', 'supervision', ['Direct supervision','Indirect supervision','Indirect / available','Observed','Independent within scope'], base.supervision || 'Direct supervision')}
      ${selectField('Resident role', 'role', ['Primary anesthetic','Secondary anesthetic','Airway / procedure role','Co-management','Observed'], base.role || 'Primary anesthetic')}
      ${selectField('Primary anesthetic', 'primaryTechnique', ['TIVA','Volatile','Combined (GA + regional)','Spinal','Epidural','CSE','Caudal','PNB','MAC / sedation','Other'], base.primaryTechnique || 'Volatile')}
      ${selectField('Secondary anesthetic', 'secondaryTechnique', ['None','TIVA','Volatile','Spinal','Epidural','CSE','Caudal','PNB','MAC / sedation','Other'], base.secondaryTechnique || 'None')}
      <div class="form-divider">Phase timestamps · live elapsed timer <span id="live-anesthesia-timer" style="margin-left:auto;letter-spacing:0;color:var(--teal)">—</span></div>
      <div class="form-field full"><div class="phase-strip">${phaseHtml}</div><small>Tap each phase as it occurs; stamps are saved with this case. No background patient tracking.</small></div>
      <div class="form-divider">Advanced detail · optional</div>
      <div class="form-field full"><details class="modal-subcard"><summary style="cursor:pointer;font-size:10px;font-weight:800;color:var(--ink-2)">Airway, regional, lines & complex modifiers</summary><div class="form-grid" style="margin-top:12px">
        ${selectField('Airway technique', 'airway', ['None / not instrumented','Mask','SGA / LMA','Direct laryngoscopy · ETT','Video laryngoscopy · ETT','Fiberoptic intubation','DLT / bronchial blocker','Surgical airway','Other'], base.airway || 'Direct laryngoscopy · ETT')}
        ${selectField('Cormack–Lehane view', 'cormackLehane', [['','Not recorded'],['I','I'],['II','II'],['III','III'],['IV','IV'],['N/A','Not applicable']], base.cormackLehane || '')}
        ${checkboxOption('difficultAirway', 'Difficult airway', Boolean(base.difficultAirway), 'coral')}
        ${field('Rescue / airway note', 'airwayRescue', base.airwayRescue || '', 'text', { placeholder: 'Technique only · no identifiers' })}
        <div class="form-field full"><span class="field-label">Regional block taxonomy</span><div class="check-grid">${['Adductor canal','Femoral','Popliteal / sciatic','Interscalene','Supraclavicular / infraclavicular','TAP / rectus sheath','ESP / paravertebral','Other PNB'].map((block) => checkboxOption('blocks', block, Array.isArray(base.blocks) && base.blocks.includes(block), 'cyan').replace('value="1"', `value="${block}"`)).join('')}</div></div>
        ${selectField('Block method', 'blockType', ['None','Single-shot','Catheter','Both'], base.blockType || 'None')}
        ${selectField('Guidance', 'guidance', ['Not applicable','Ultrasound','Nerve stimulator','Dual guidance'], base.guidance || 'Not applicable')}
        <div class="form-field full"><span class="field-label">Category flags · multi-counting</span><div class="check-grid">${[
          ['vaginal','Vaginal delivery'],['cesarean','Cesarean section'],['cardiac','Cardiac surgery'],['cpb','Cardiopulmonary bypass'],['majorVessel','Major-vessel procedure'],['avAccess','AV fistula / vascular-access surgery (exclude from major vessel)'],['intrathoracic','Non-cardiac intrathoracic'],['intracerebral','Intracerebral'],['openCranium','Open cranium'],['complex','Complex life-threatening pathology'],['nora','NORA / outside suite']
        ].map(([key,label]) => checkboxOption('flags', label, Array.isArray(base.flags) && base.flags.includes(key), key === 'complex' ? 'rose' : 'cyan').replace(`value="1"`, `value="${key}"`)).join('')}</div><small>Spinal C-section credits both lines. CSE credits epidural + spinal. AV-access cases are excluded from major-vessel counts.</small></div>
        <div class="form-field full"><span class="field-label">Additional techniques / monitoring</span><div class="check-grid">${checkboxOption('centralLine','Central venous line',Boolean(base.lines?.centralLine),'blue')}${checkboxOption('arterialLine','Arterial line',Boolean(base.lines?.arterialLine),'blue')}${checkboxOption('paCatheter','Pulmonary artery catheter',Boolean(base.lines?.paCatheter),'blue')}${checkboxOption('tee','TEE',Boolean(base.lines?.tee),'cyan')}${checkboxOption('pocus','POCUS / TTE',Boolean(base.lines?.pocus),'cyan')}${checkboxOption('fiberoptic','Fiberoptic airway',Boolean(base.lines?.fiberoptic),'cyan')}${checkboxOption('dlt','DLT / lung isolation',Boolean(base.lines?.dlt),'blue')}${checkboxOption('oneLung','One-lung ventilation',Boolean(base.lines?.oneLung),'blue')}</div></div>
        <div class="form-field full"><span class="field-label">Complex modifiers</span><div class="check-grid">${['CPB','Circulatory arrest','Prone','Sitting','Beach-chair','Massive transfusion','SSEP / MEP','NORA'].map((x) => checkboxOption('modifiers', x, Array.isArray(base.modifiers) && base.modifiers.includes(x), 'amber').replace('value="1"', `value="${x}"`)).join('')}</div></div>
      </div></details></div>
      <div class="form-field full"><details class="modal-subcard"><summary style="cursor:pointer;font-size:10px;font-weight:800;color:var(--ink-2)">M&M / critical incident reflection</summary><div class="form-grid" style="margin-top:12px">${checkboxOption('criticalIncident','Capture as a critical incident',Boolean(base.criticalIncident),'rose')}<div class="form-field"><label for="incidentCategory">Incident category</label><select id="incidentCategory" name="incidentCategory"><option value="">Not applicable</option>${['Airway','Hemodynamic','Medication','Equipment','Communication','Systems','Other'].map((x) => `<option ${base.incidentCategory === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="form-field full"><label for="reflection">Root-cause / learning reflection</label><textarea id="reflection" name="reflection" placeholder="De-identified learning points only. Do not enter names, MRNs, QIDs, dates of birth, or patient details.">${escapeHTML(base.reflection || '')}</textarea></div></div></details></div>
      <div class="form-field full"><div class="form-notice">${icon('shield', 14)} No patient name, QID, or MRN fields exist. Encounter IDs are generated on this device. Keep free text de-identified.</div></div>
    </div>
    <div class="form-actions"><span class="card-subtitle">${cloned ? 'Clone draft · new encounter ID on save' : `Local encounter · ${escapeHTML(id('ENC'))}`}</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">${icon('check', 15)} Save case</button></div></div>
  </form>`;
  openModal(modalShell(cloned ? 'Clone last case' : 'Quick case log', 'Fast de-identified capture · no patient identifiers', body, '', ''), 'wide');
}
function applyCasePreset(key) {
  const preset = CASE_PRESETS[key];
  if (!preset) return;
  openCaseModal(preset, false);
  toast('Preset loaded. Confirm details before saving.');
}
function updateLiveTimer() {
  const el = document.getElementById('live-anesthesia-timer');
  if (!el) return;
  const start = casePhaseDraft.anesthesiaStart;
  if (!start) { el.textContent = '—'; return; }
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(start).getTime()) / 1000));
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  el.textContent = `${h}:${m}:${s}`;
}
function markCasePhase(key) {
  if (!key) return;
  casePhaseDraft[key] = isoNow();
  const button = document.querySelector(`[data-phase="${CSS.escape(key)}"]`);
  const text = document.getElementById(`phase-${key}`);
  if (button) button.classList.add('is-set');
  if (text) text.textContent = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(casePhaseDraft[key]));
  updateLiveTimer();
}

function openTheatreImportModal() {
  const body = `<form id="theatre-form" data-form="theatre"><div class="form-grid">
    <div class="form-field full"><label for="theatre-paste">Paste theatre-list text or OCR</label><textarea id="theatre-paste" name="paste" rows="7" placeholder="Paste lines here. The parser runs on this device, extracts only recognized procedure labels, then discards the pasted text."></textarea><small>Never save raw lists. Name / MRN / QID / DOB labels are stripped before parsing. Only recognized procedure terms, site, date, age band, and technique are saved.</small></div>
    ${field('Default case date','date',localDate(),'date')}${selectField('Default site','site',SITES,state.resident.defaultSite || 'HGH')}
    ${selectField('Default age band','ageBand',AGE_BANDS,'18–64 yr')}${selectField('Default primary anesthetic','primaryTechnique',['TIVA','Volatile','Combined (GA + regional)','Spinal','Epidural','CSE','Caudal','PNB','MAC / sedation','Other'],'Volatile')}
    <div class="form-field full"><div class="modal-subcard" id="theatre-preview"><h3>On-device preview</h3><p>Paste text, then review how many procedure-only rows can be recognized. Raw text is not stored.</p></div></div>
    <div class="form-field full"><div class="form-notice">${icon('alert',14)} OCR/text import is best-effort. Verify every procedure and count locally before saving. Unrecognized lines are omitted, not retained.</div></div>
  </div><div class="form-actions"><span class="card-subtitle">No network request</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="secondary-btn" type="button" data-action="preview-theatre">Preview</button><button class="primary-btn" type="submit">Import recognized rows</button></div></div></form>`;
  openModal(modalShell('Theatre-list paste import', 'On-device OCR/text cleanup · procedure-only structured rows', body), 'wide');
}
const PROCEDURE_PATTERNS = [
  [/\b(?:lap(?:aroscopic)?\s*)?(?:cholecystectomy|lap chole)\b/i, 'Laparoscopic cholecystectomy'],
  [/\bcesarean(?: section)?\b|\bc[- ]section\b/i, 'Cesarean section'],
  [/\b(?:total )?knee replacement\b|\btk[rk]\b/i, 'Total knee replacement'],
  [/\btonsillectomy(?: and adenoidectomy)?\b|\bta\b/i, 'Tonsillectomy / adenoidectomy'],
  [/\b(?:laparoscopic )?appendectomy\b/i, 'Appendectomy'],
  [/\b(?:laparoscopic )?hysterectomy\b/i, 'Hysterectomy'],
  [/\bcraniotomy\b/i, 'Craniotomy'],
  [/\b(?:cabg|coronary artery bypass)\b/i, 'Coronary artery bypass surgery'],
  [/\b(?:thoracotomy|thoracoscopy|vats)\b/i, 'Thoracic surgery'],
  [/\b(?:hip replacement|total hip arthroplasty|tha)\b/i, 'Total hip arthroplasty'],
  [/\b(?:av fistula|fistula creation)\b/i, 'AV fistula creation'],
  [/\b(?:aortic|carotid)\b.{0,35}\b(?:repair|replacement|endarterectomy|bypass)\b/i, 'Major-vessel procedure'],
  [/\b(?:labor epidural|labour epidural|epidural)\b/i, 'Epidural placement / labor analgesia'],
  [/\b(?:vaginal delivery|normal delivery)\b/i, 'Vaginal delivery'],
  [/\b(?:bronchoscopy|endoscopy|colonoscopy)\b/i, 'NORA procedure']
];
function recognizeProcedure(line) {
  const withoutLabels = String(line).replace(/\b(?:patient\s*name|name|mrn|qid|national\s*id|dob|date\s*of\s*birth)\s*[:=#-]\s*[^,;|\t]+/gi, ' ');
  for (const [pattern, label] of PROCEDURE_PATTERNS) if (pattern.test(withoutLabels)) return label;
  return null;
}
function parseTheatrePaste(text) {
  const lines = String(text || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const results = [];
  for (const line of lines) {
    if (/^(?:patient\s*name|name|mrn|qid|date|procedure|case|patient\s*id)\s*(?:,|\t|\|)/i.test(line)) continue;
    const procedure = recognizeProcedure(line);
    if (!procedure) continue;
    results.push({ procedure, originalHadIdentifierLabel: /\b(?:mrn|qid|patient\s*name|name|dob)\s*[:=#-]/i.test(line) });
  }
  return results;
}
function updateTheatrePreview() {
  const text = document.getElementById('theatre-paste')?.value || '';
  const parsed = parseTheatrePaste(text);
  const preview = document.getElementById('theatre-preview');
  if (!preview) return;
  preview.innerHTML = `<h3>Procedure-only preview · ${parsed.length} recognized row${parsed.length === 1 ? '' : 's'}</h3><p>${parsed.length ? parsed.map((x) => escapeHTML(x.procedure)).slice(0, 12).join(' · ') + (parsed.length > 12 ? ` · +${parsed.length - 12} more` : '') : 'No recognizable procedures yet. Raw text remains only in this open form.'}</p><small style="display:block;margin-top:7px;color:var(--muted)">Raw source lines are not retained after this sheet closes.</small>`;
}

function openCareModal(kind = 'preop') {
  const config = {
    preop: { title: 'Pre-op assessment', subtitle: 'De-identified pre-operative plan', color: 'cyan' },
    pain: { title: 'Pain service consult', subtitle: 'New consult or follow-up · acute, chronic, or cancer-related pain', color: 'violet' },
    catheter: { title: 'Epidural / catheter follow-up', subtitle: 'Daily analgesia, dermatome, motor block, adjustment, or removal', color: 'blue' },
    icu: { title: 'SICU / MICU record', subtitle: 'Critical-care shift, procedures, and learning points', color: 'coral' },
    rotation: { title: 'Rotation block', subtitle: 'Track site, service, dates, and learning objectives', color: 'teal' }
  }[kind] || { title: 'Clinical record', subtitle: 'De-identified clinical learning log', color: 'cyan' };
  const core = `${field('Date','date',localDate(),'date',{required:true})}${selectField('Hospital site','site',SITES,state.resident.defaultSite || 'HGH')}${selectField('Rotation / service','rotation',ROTATIONS,kind==='preop'?'Pre-op clinic':kind==='pain'?'Regional & acute pain':kind==='icu'?'Critical care':'General OR')}`;
  let fields = '';
  if (kind === 'preop') fields = `${field('Assessment title / context','title','Pre-op assessment','text',{placeholder:'Elective list / clinic session'})}${selectField('Age band','ageBand',AGE_BANDS,'18–64 yr')}${selectField('Sex','sex',[['Female','Female'],['Male','Male'],['Intersex / another','Intersex / another'],['Not recorded','Not recorded']],'Not recorded')}${selectField('ASA','asa',['I','II','III','IV','V','VI'],'II')}${selectField('Airway risk','airwayRisk',['No concern identified','Potentially difficult','Known difficult airway','Aspiration risk','Other flag'],'No concern identified')}${field('Comorbidities / risk flags','comorbidities','','text',{placeholder:'De-identified flags only'})}${field('Investigations reviewed','investigations','','text',{placeholder:'ECG, labs, imaging review, etc.'})}${field('Fasting plan','fastingPlan','','text',{placeholder:'Document plan, not patient identifiers'})}${field('Medication plan','medicationPlan','','text',{placeholder:'Per local protocol'})}${field('Anticoagulant plan','anticoagulation','','text',{placeholder:'Per local protocol'})}`;
  if (kind === 'pain') fields = `${field('Encounter label','title','Pain service review','text',{placeholder:'Use generated encounter ID; do not enter a name'})}${selectField('Visit type','visitType',[['initial','New / initial evaluation'],['followup','Follow-up']],'initial')}${selectField('Pain category','painCategory',['Acute','Chronic','Cancer-related','Post-operative','Other'],'Acute')}${selectField('Age band','ageBand',AGE_BANDS,'18–64 yr')}${field('Pain score (0–10)','painScore','', 'number',{min:0,max:10})}${field('Multimodal modalities','modalities','','text',{placeholder:'Non-identifying treatment categories'})}${field('Interventional plan','interventionalPlan','','text',{placeholder:'Block / procedure plan'})}${textareaField('Plan / reflection','plan','',{placeholder:'De-identified learning points only',full:true})}`;
  if (kind === 'catheter') fields = `${field('Follow-up label','title','Catheter follow-up','text',{placeholder:'Do not use patient name'})}${selectField('Catheter type','catheterType',['Labor epidural','Surgical epidural','Peripheral nerve catheter','Other catheter'],'Labor epidural')}${field('Analgesia score (0–10)','analgesiaScore','','number',{min:0,max:10})}${field('Dermatomes / sensory level','dermatomes','','text',{placeholder:'e.g., T10 bilateral'})}${selectField('Motor block','motorBlock',['None','Mild','Moderate','Dense','Not assessed'],'None')}${field('Side effects','sideEffects','','text',{placeholder:'Nausea, pruritus, hypotension, etc.'})}${field('Adjustment / intervention','adjustments','','text',{placeholder:'Rate change, bolus, review, etc.'})}${selectField('Removal status','removal',['In situ','Removed intact','Removal planned','Not applicable'],'In situ')}`;
  if (kind === 'icu') fields = `${field('Record title','title','ICU clinical shift','text',{placeholder:'SICU / MICU / NCCCR ICU'})}${selectField('Age band','ageBand',AGE_BANDS,'18–64 yr')}${selectField('Activity','activity',['ICU shift','Ventilation management','Arterial line','Central venous line','Bronchoscopy','Percutaneous tracheostomy','Resuscitation','Other procedure'],'ICU shift')}${selectField('Ventilation','ventilation',['Not applicable','Invasive ventilation','Non-invasive ventilation','High-flow oxygen','Weaning / extubation'],'Not applicable')}${field('Procedures / learning points','procedures','','text',{placeholder:'Procedure categories only'})}${textareaField('De-identified notes','notes','',{placeholder:'Do not include names or patient details',full:true})}`;
  if (kind === 'rotation') fields = `${field('Rotation / block name','rotationName','General OR','text',{required:true})}${selectField('Age / level','level',['CA-1','CA-2','CA-3','PGY-1 / FCS','Elective'],'CA-2')}${field('Start date','startDate',localDate(),'date')}${field('End date','endDate',localDate(),'date')}${textareaField('Learning objectives','objectives','',{placeholder:'Skills or goals for this block',full:true})}${textareaField('Notes','notes','',{placeholder:'De-identified rotation reflections',full:true})}`;
  const body = `<form id="care-form" data-form="care" data-kind="${kind}" autocomplete="off"><div class="form-grid">${core}${fields}<div class="form-field full"><div class="form-notice">${icon('shield',14)} De-identified educational log only. Do not enter patient names, QIDs, MRNs, dates of birth, or record numbers.</div></div></div><div class="form-actions"><span class="card-subtitle">Local encounter ID generated on save</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">${icon('check',15)} Save entry</button></div></div></form>`;
  openModal(modalShell(config.title, config.subtitle, body), 'wide');
}

function renderPacePage() {
  const pace = getPaceSummary();
  const coreLines = pace.lineData.filter((x) => x.group === 'core');
  const nested = pace.lineData.filter((x) => x.group === 'nested');
  const supplement = getSupplementalCounts();
  const actions = `<button class="quiet-btn" type="button" data-action="open-targets">${icon('edit',15)} Edit starter targets</button><button class="primary-btn" type="button" data-action="open-case">${icon('plus',15)} Log a case</button>`;
  const lineCard = (line) => {
    const color = line.status === 'good' ? 'var(--teal)' : line.status === 'watch' ? 'var(--amber)' : 'var(--rose)';
    return `<article class="minimum-row" title="${escapeHTML(line.detail)}"><div class="minimum-label"><span class="minimum-mark" style="--accent:var(--${line.color});--accent-soft:var(--${line.color}-soft)">${line.code}</span><div class="minimum-name"><strong>${escapeHTML(line.label)}</strong><small>${line.group === 'nested' ? `Nested · ${escapeHTML(MINIMUMS.find(x => x.key === line.parent)?.label || '')}` : escapeHTML(line.detail)}</small></div></div><div class="minimum-count"><strong>${line.count}<span style="color:var(--muted);font-size:10px;font-weight:650"> / ${line.target}</span></strong><span>${Math.round(line.pct)}% of target · ${line.status === 'good' ? 'on pace' : line.status === 'watch' ? 'watch' : 'review'}</span></div><div class="progress-track"><div class="progress-fill" style="width:${line.pct}%;--fill:${color}"></div></div></article>`;
  };
  return `${pageHeader('Minimums & pace engine', 'Twelve core case categories plus four nested lines. Cases can credit multiple lines; review attribution with your program before relying on a count.', actions)}
    <section class="pace-hero"><div class="pace-hero-copy"><span class="badge teal">ACGME-I · editable starter targets</span><h2 style="margin-top:9px">Pace to graduation, not just a raw tally.</h2><p>The color compares each current count with the expected trajectory at your program dates. A green status means the count is at or above that point-in-time pace, not that competence or accreditation is achieved.</p></div><div class="pace-hero-metrics"><div class="pace-mini-metric"><strong>${pace.onPace}<small style="font-size:11px;color:var(--muted)">/16</small></strong><span>on-pace lines</span></div><div class="pace-mini-metric"><strong>${Math.round(pace.avg)}%</strong><span>mean target coverage</span></div><div class="pace-mini-metric"><strong>${Math.round(pace.fraction*100)}%</strong><span>training elapsed</span></div></div></section>
    <div class="rule-note" style="margin-bottom:15px">${icon('alert',16)}<p><strong>Counting guardrails:</strong> C-section under spinal counts toward cesarean + spinal; CSE counts toward epidural + spinal; pediatric sub-lines are nested; cardiac with CPB counts toward both cardiac + CPB; AV-fistula creation/repair is excluded from major-vessel credit. Targets are editable and must be validated against the program’s current ACGME-I interpretation.</p></div>
    <div class="section-title"><div><h2>12 core categories</h2><p>Core case-log lines · starter targets seeded from current anesthesiology requirement structure</p></div><span class="badge teal">${coreLines.length} lines</span></div>
    <div class="minimum-list">${coreLines.map(lineCard).join('')}</div>
    <div class="section-title"><div><h2>4 nested subminimums</h2><p>Counts are also included within their parent line</p></div><span class="badge cyan">Nested</span></div>
    <div class="minimum-list">${nested.map(lineCard).join('')}</div>
    <div class="section-title"><div><h2>Supplemental experience counters</h2><p>Useful local learning metrics; not ACGME case minimums</p></div><span class="badge blue">Portfolio only</span></div>
    <div class="supplemental-grid">${Object.entries(supplement).map(([label,value]) => `<div class="supplemental-counter"><strong>${value}</strong><span>${escapeHTML(label)}</span></div>`).join('')}</div>
    <div class="card" style="margin-top:16px"><div class="card-head"><div><h3 class="card-title">How the pace colors work</h3><p class="card-subtitle">Graduation target × elapsed training fraction</p></div></div><div class="grid grid-3"><div class="duty-rule-row"><span class="legend-dot" style="--dot:var(--teal)"></span><div class="duty-rule-copy"><strong>Green · on track</strong><span>Count meets expected point-in-time trajectory.</span></div></div><div class="duty-rule-row"><span class="legend-dot" style="--dot:var(--amber)"></span><div class="duty-rule-copy"><strong>Amber · watch</strong><span>Close to trajectory; review rotation access and entry timing.</span></div></div><div class="duty-rule-row"><span class="legend-dot" style="--dot:var(--rose)"></span><div class="duty-rule-copy"><strong>Red · review</strong><span>Below the watch band; discuss a plan with program leadership.</span></div></div></div></div>`;
}
function getSupplementalCounts(records = state.entries) {
  const cases = records.filter((x) => x.type === 'case');
  const count = (fn) => cases.filter(fn).length;
  return {
    'Central / arterial lines': cases.reduce((n,x) => n + Number(Boolean(x.lines?.centralLine)) + Number(Boolean(x.lines?.arterialLine)), 0),
    'Fiberoptic airway': count((x) => Boolean(x.lines?.fiberoptic) || /fiberoptic/i.test(x.airway || '')),
    'DLT / lung isolation': count((x) => Boolean(x.lines?.dlt) || Boolean(x.lines?.oneLung) || /dlt|blocker/i.test(x.airway || '')),
    'POCUS / TTE': count((x) => Boolean(x.lines?.pocus) || Boolean(x.pocus)),
    'TEE': count((x) => Boolean(x.lines?.tee) || Boolean(x.tee)),
    'NORA cases': count((x) => x.flags?.includes('nora') || x.rotation === 'NORA' || x.modifiers?.includes?.('NORA')),
    'ICU shifts / procedures': records.filter((x) => x.type === 'icu').length,
    'Epidural / catheter follow-ups': records.filter((x) => x.type === 'catheter').length,
    'Initial pain consults': records.filter((x) => x.type === 'pain' && (x.visitType === 'initial' || x.subtype === 'initial')).length
  };
}

function calculateDutyMetrics(shifts, now = new Date()) {
  const list = (shifts || []).map((s) => ({ ...s, start: new Date(s.startAt), end: new Date(s.endAt) })).filter((s) => !Number.isNaN(s.start.getTime()) && !Number.isNaN(s.end.getTime()) && s.end > s.start);
  const todayEnd = new Date(now); todayEnd.setHours(23,59,59,999);
  const start = new Date(todayEnd); start.setDate(start.getDate() - 27); start.setHours(0,0,0,0);
  const weeks = [];
  for (let w = 0; w < 4; w++) {
    const ws = new Date(start); ws.setDate(ws.getDate() + w * 7);
    const we = new Date(ws); we.setDate(we.getDate() + 7);
    let hours = 0;
    for (const shift of list) {
      const overlap = Math.max(0, Math.min(shift.end.getTime(), we.getTime()) - Math.max(shift.start.getTime(), ws.getTime()));
      hours += overlap / 3600000;
    }
    weeks.push({ start: ws, end: we, hours });
  }
  const days = [];
  for (let i = 0; i < 28; i++) { const d = new Date(start); d.setDate(d.getDate() + i); days.push(d); }
  let workedDays = 0;
  for (const day of days) {
    const dayStart = new Date(day); dayStart.setHours(0,0,0,0);
    const dayEnd = new Date(dayStart); dayEnd.setDate(dayEnd.getDate() + 1);
    if (list.some((s) => s.start < dayEnd && s.end > dayStart)) workedDays++;
  }
  const totalHours = weeks.reduce((a, w) => a + w.hours, 0);
  const average = totalHours / 4;
  const calls = list.filter((s) => /call/i.test(s.kind || '')).filter((s) => s.start >= start && s.start <= todayEnd).length;
  const sorted = list.sort((a,b) => a.start - b.start);
  let shortRests = 0;
  let shortestRest = Infinity;
  for (let i = 1; i < sorted.length; i++) {
    const rest = (sorted[i].start - sorted[i-1].end) / 3600000;
    const minimum = ((sorted[i-1].end - sorted[i-1].start) / 3600000) >= 24 ? 14 : 8;
    if (rest < shortestRest) shortestRest = rest;
    if (rest < minimum) shortRests++;
  }
  const overCap = list.filter((s) => (s.end - s.start) / 3600000 > 28).length;
  const daysOff = 28 - workedDays;
  const status = average > 80 || overCap > 0 || shortRests > 0 ? 'alert' : average >= 75 || daysOff < 4 || calls > 10 ? 'watch' : 'good';
  return { weeks, average, totalHours, calls, workedDays, daysOff, shortRests, shortestRest, overCap, status, start, end: todayEnd };
}
function renderDutyPage() {
  const m = calculateDutyMetrics(state.dutyShifts);
  const actions = `<button class="quiet-btn" type="button" data-action="open-swap">${icon('copy',15)} Check peer swap</button><button class="primary-btn" type="button" data-action="open-duty">${icon('plus',15)} Log a shift</button>`;
  const alerts = [];
  if (m.average >= 75) alerts.push({ level: m.average > 80 ? 'alert' : 'watch', title: `${Math.round(m.average)} h/week rolling 4-week average`, body: m.average > 80 ? 'Above the 80-hour reference limit. Review entries and escalate using program policy.' : '75-hour early warning reached. Check upcoming shifts and schedule rest.' });
  if (m.daysOff < 4) alerts.push({ level: 'alert', title: `${m.daysOff} day${m.daysOff === 1 ? '' : 's'} off in the rolling 28 days`, body: 'The 1-in-7 day-off pattern may not be met. Confirm the applicable ACGME-I and local averaging window.' });
  if (m.shortRests) alerts.push({ level: 'alert', title: `${m.shortRests} short rest interval${m.shortRests === 1 ? '' : 's'} detected`, body: 'A logged gap is under the configured 8-hour / 14-hour reference. Verify shift times and local policy.' });
  if (m.overCap) alerts.push({ level: 'alert', title: `${m.overCap} shift${m.overCap === 1 ? '' : 's'} exceeds 24+4 hours`, body: 'Review the shift and transition-of-care record immediately.' });
  if (!alerts.length) alerts.push({ level: 'good', title: 'No threshold alert from current entries', body: 'This monitor is only as accurate as your local entries. Check call schedules, averaging rules, and program policy.' });
  const shifts = sortNewest(state.dutyShifts);
  return `${pageHeader('Duty hours & call', 'Rolling 4-week estimates with early warnings, rest-interval checks, days-off tracking, and a peer-swap helper.', actions)}
    ${alerts.map((a) => `<div class="duty-alert ${a.level === 'alert' ? 'alert' : ''}">${icon(a.level === 'good' ? 'check' : 'alert',16)}<p><strong>${escapeHTML(a.title)}</strong>${escapeHTML(a.body)}</p></div>`).join('')}
    <div class="grid grid-4" style="margin-bottom:15px">
      <div class="card stat-card accent-${m.average > 80 ? 'rose' : m.average >= 75 ? 'amber' : 'teal'}"><div class="stat-top"><span>4-week avg</span><span class="stat-icon">${icon('clock',15)}</span></div><div class="stat-value">${Math.round(m.average)}<small style="font-size:12px;color:var(--muted)"> h/wk</small></div><div class="stat-meta">${Math.round(m.totalHours)} total logged hours</div></div>
      <div class="card stat-card accent-cyan"><div class="stat-top"><span>Days off</span><span class="stat-icon">${icon('calendar',15)}</span></div><div class="stat-value">${m.daysOff}<small style="font-size:12px;color:var(--muted)"> / 28</small></div><div class="stat-meta">Reference: at least 4 per 4 weeks</div></div>
      <div class="card stat-card accent-violet"><div class="stat-top"><span>In-house calls</span><span class="stat-icon">${icon('duty',15)}</span></div><div class="stat-value">${m.calls}</div><div class="stat-meta">Rolling 28-day call count</div></div>
      <div class="card stat-card accent-coral"><div class="stat-top"><span>Rest flags</span><span class="stat-icon">${icon('alert',15)}</span></div><div class="stat-value">${m.shortRests + m.overCap}</div><div class="stat-meta">Short rests + >28h shifts</div></div>
    </div>
    <div class="grid grid-2">
      <section class="card"><div class="card-head"><div><h3 class="card-title">Rolling 4-week duty hours</h3><p class="card-subtitle">Hours are split across the 28-day window</p></div><span class="badge amber">75 h early warning · 80 h reference</span></div><div class="week-bars">${m.weeks.map((w, i) => { const klass = w.hours > 140 ? 'over' : w.hours >= 131 ? 'warn' : ''; return `<div class="week-bar-wrap"><strong class="week-bar-hours">${Math.round(w.hours)}h</strong><div class="week-bar"><div class="week-bar-fill ${klass}" style="height:${clamp(w.hours/160*100,3,100)}%"></div></div><span class="week-bar-label">Week ${i+1}<br>${dateLabel(w.start)}</span></div>`; }).join('')}</div><div class="form-notice" style="margin-top:13px">${icon('alert',14)} ACGME-I duty-hour calculations, exceptions, and local Qatar policy may differ; this is a screening aid, not an official submission.</div></section>
      <section class="card"><div class="card-head"><div><h3 class="card-title">Rule checks</h3><p class="card-subtitle">Current local entries · configure against program policy</p></div></div><div class="duty-rule-list">${[
        ['80 hours / week averaged over 4 weeks', `${Math.round(m.average)} h/wk current average`, m.average > 80 ? 'alert' : m.average >= 75 ? 'warn' : 'good'],
        ['1 day off in 7, averaged over 4 weeks', `${m.daysOff} days off in 28 days`, m.daysOff < 4 ? 'alert' : 'good'],
        ['24 + 4-hour cap', `${m.overCap} logged shifts >28 h`, m.overCap ? 'alert' : 'good'],
        ['Rest between duty periods', `${m.shortRests} interval${m.shortRests === 1 ? '' : 's'} under 8 / 14 h`, m.shortRests ? 'alert' : 'good'],
        ['In-house call frequency', `${m.calls} calls / 28 days`, m.calls > 10 ? 'warn' : 'good']
      ].map(([name,value,status]) => `<div class="duty-rule-row"><div class="duty-rule-copy"><strong>${escapeHTML(name)}</strong><span>${escapeHTML(value)}</span></div><span class="duty-status-icon ${status}">${icon(status === 'good' ? 'check' : 'alert',16)}</span></div>`).join('')}</div></section>
    </div>
    <div class="section-title"><div><h2>Shift log</h2><p>${shifts.length} locally stored shift records</p></div><button class="text-btn" type="button" data-action="open-swap">Swap helper ${icon('arrow',13)}</button></div>
    <div class="record-list">${shifts.length ? shifts.slice(0,30).map((x) => `<article class="record-card"><span class="record-marker" style="--accent:var(--amber);--accent-soft:var(--amber-soft)">${icon('clock',16)}</span><div class="record-main"><h3>${escapeHTML(x.kind || 'Clinical shift')} · ${escapeHTML(x.rotation || 'Service not set')}</h3><p>${dateTimeLabel(x.startAt)} → ${dateTimeLabel(x.endAt)} · ${Math.round((new Date(x.endAt)-new Date(x.startAt))/3600000*10)/10} h</p></div><div class="record-side"><span class="site-chip">${escapeHTML(x.site || 'HMC')}</span></div></article>`).join('') : `<div class="empty-state"><div><span class="empty-state-icon">${icon('clock',22)}</span><h3>No shifts logged</h3><p>Add recent shifts for an informative rolling view. Sample data shows a synthetic near-threshold example.</p><button class="primary-btn" type="button" data-action="open-duty">Log first shift</button></div></div>`}</div>`;
}

function latestBy(rows, key) {
  return rows.filter((x) => x[key]).reduce((out, row) => { if (!out[row[key]] || new Date(row.updatedAt) > new Date(out[row[key]].updatedAt)) out[row[key]] = row; return out; }, {});
}
function renderMilestonesPage() {
  const latest = latestBy(state.milestones, 'competency');
  const evaluations = sortNewest(state.evaluations);
  const levels = COMPETENCIES.map((c) => latest[c.key]?.level || 0);
  const assessed = levels.filter(Boolean).length;
  const average = assessed ? (levels.reduce((a,b) => a+b,0) / assessed).toFixed(1) : '—';
  const actions = `<button class="quiet-btn" type="button" data-action="qr-evaluation">${icon('qr',15)} Consultant QR / link</button><button class="secondary-btn" type="button" data-action="open-360">${icon('list',15)} Rotation / 360°</button><button class="primary-btn" type="button" data-action="open-milestone">${icon('plus',15)} Add milestone</button>`;
  return `${pageHeader('Assessments & Milestones 2.0', 'Track the six ACGME core competencies with formative levels 1–5, feedback, and device-local consultant evaluations.', actions)}
    <div class="grid grid-3" style="margin-bottom:15px"><div class="card stat-card accent-violet"><div class="stat-top"><span>Competencies assessed</span><span class="stat-icon">${icon('milestones',15)}</span></div><div class="stat-value">${assessed}<small style="font-size:12px;color:var(--muted)"> / 6</small></div><div class="stat-meta">Current highest recorded level</div></div><div class="card stat-card accent-cyan"><div class="stat-top"><span>Mean current level</span><span class="stat-icon">${icon('spark',15)}</span></div><div class="stat-value">${average}</div><div class="stat-meta">Formative, not a pass/fail score</div></div><div class="card stat-card accent-blue"><div class="stat-top"><span>Micro-evaluations</span><span class="stat-icon">${icon('qr',15)}</span></div><div class="stat-value">${evaluations.length}</div><div class="stat-meta">Locally stored submissions</div></div></div>
    <div class="card"><div class="card-head"><div><h3 class="card-title">Six core competencies</h3><p class="card-subtitle">Use the most recent entry per competency; review trajectory and evidence with your CCC.</p></div><span class="badge violet">Milestones 2.0 · formative</span></div><div class="competency-grid">${COMPETENCIES.map((c) => { const row = latest[c.key]; const level = row?.level || 0; return `<article class="competency-card"><div class="competency-top"><span class="competency-symbol">${c.key}</span><div><strong>${escapeHTML(c.name)}</strong><span>${row ? `Level ${level} · ${dateLabel(row.date)}` : 'Not assessed yet'}</span></div></div><div class="level-scale">${[1,2,3,4,5].map((n) => `<span class="level-step ${level >= n ? 'active' : ''}"></span>`).join('')}</div><div class="level-meta"><span>${escapeHTML(row?.evidence || 'Add narrative evidence and next steps')}</span><span>${level ? `Level ${level}` : '—'}</span></div></article>`; }).join('')}</div></div>
    <div class="section-title"><div><h2>CCC / ILP gap summary</h2><p>Latest per-competency learning priorities to discuss with the CCC.</p></div><span class="badge violet">${COMPETENCIES.filter((c) => latest[c.key]?.gap).length} active notes</span></div>
    <div class="grid grid-3">${COMPETENCIES.filter((c) => latest[c.key]?.gap).map((c) => `<div class="card" style="padding:14px"><span class="badge violet">${c.key} · Level ${latest[c.key].level}</span><h3 class="card-title" style="margin-top:9px">${escapeHTML(c.short)}</h3><p class="card-subtitle">${escapeHTML(latest[c.key].gap)}</p></div>`).join('') || `<div class="card"><p class="card-subtitle">No active gap notes yet. Add a milestone or 360° evaluation to seed an ILP discussion.</p></div>`}</div>
    <div class="section-title"><div><h2>Recent consultant micro-evaluations</h2><p>QR opens a static, device-local feedback form. No server receives a submission.</p></div><button class="text-btn" type="button" data-action="qr-evaluation">Create QR ${icon('qr',13)}</button></div>
    <div class="record-list">${evaluations.length ? evaluations.slice(0,12).map((e) => `<article class="record-card"><span class="record-marker" style="--accent:var(--violet);--accent-soft:var(--violet-soft)">${icon('milestones',16)}</span><div class="record-main"><h3>${escapeHTML(e.rotation || 'Rotation feedback')} · ${escapeHTML(e.evaluationType || 'Entrustability')} ${escapeHTML(e.entrustability || e.level || '—')}/5</h3><p>${escapeHTML(e.residentId || getResidentId())} · ${escapeHTML(e.consultantInitials || 'Initials not entered')} · ${dateLabel(e.date || e.createdAt)}</p>${e.feedbackText ? `<div class="record-meta"><span class="tag">${escapeHTML(e.feedbackText.slice(0,110))}${e.feedbackText.length > 110 ? '…' : ''}</span>${e.voiceNoteDataUrl ? '<span class="badge cyan">Voice note</span>' : ''}</div>` : ''}</div><div class="record-side"><button class="icon-btn" type="button" data-action="download-feedback" data-id="${escapeHTML(e.entryId)}" aria-label="Export evaluation">${icon('download',15)}</button></div></article>`).join('') : `<div class="empty-state"><div><span class="empty-state-icon">${icon('milestones',22)}</span><h3>No assessments logged yet</h3><p>Start with a formative competency note or generate a QR link for a consultant's brief evaluation.</p><button class="secondary-btn" type="button" data-action="open-milestone">Add a milestone note</button></div></div>`}</div>
    <div class="rule-note" style="margin-top:15px">${icon('shield',15)}<p><strong>Serverless QR limitation:</strong> a consultant who scans on another device saves the evaluation to that device only. Export that evaluation JSON and import it through Backup & Restore. No PIN is validated or sent by this client-only app; use initials and institution-approved processes.</p></div>`;
}

function renderAcademicsPage() {
  const groups = [
    ['cpd','CPD / CME & conferences','academics','teal','Log credit hours, conference attendance, or an academic meeting.'],
    ['presentation','Presentations delivered','milestones','violet','Grand Rounds, M&M, Journal Club, or teaching for WCM-Q / QU learners.'],
    ['scholarly','QI & scholarly work','spark','cyan','Track a quality-improvement or scholarly project and its next milestone.'],
    ['exam','ITE / board preparation','brain','amber','Log practice blocks, topics, and exam-prep milestones.']
  ];
  const rows = sortNewest(state.academics);
  const cpd = rows.filter(x => x.kind === 'cpd').length;
  const presentation = rows.filter(x => x.kind === 'presentation').length;
  const hours = rows.reduce((s,x) => s + safeNumber(x.hours), 0);
  const actions = `<button class="primary-btn" type="button" data-action="open-academic" data-kind="cpd">${icon('plus',15)} Add activity</button>`;
  return `${pageHeader('Academics, CPD & teaching', 'A simple portfolio for continuing education, your own presentations, QI/scholarship, and exam preparation.', actions)}
    <div class="grid grid-3" style="margin-bottom:15px"><div class="card stat-card accent-teal"><div class="stat-top"><span>Activities</span><span class="stat-icon">${icon('academics',15)}</span></div><div class="stat-value">${rows.length}</div><div class="stat-meta">Across all academic categories</div></div><div class="card stat-card accent-violet"><div class="stat-top"><span>Presentations delivered</span><span class="stat-icon">${icon('milestones',15)}</span></div><div class="stat-value">${presentation}</div><div class="stat-meta">Talks, M&M, teaching, journal club</div></div><div class="card stat-card accent-cyan"><div class="stat-top"><span>Credit hours</span><span class="stat-icon">${icon('clock',15)}</span></div><div class="stat-value">${Math.round(hours*10)/10}</div><div class="stat-meta">CPD / CME and conferences</div></div></div>
    <div class="academic-grid">${groups.map(([kind,title,glyph,color,desc]) => `<article class="academic-card" style="--accent:var(--${color});--accent-soft:var(--${color}-soft)"><span class="academic-card-icon">${icon(glyph,17)}</span><h3>${title}</h3><p>${desc}</p><button class="text-btn" style="padding-left:0" type="button" data-action="open-academic" data-kind="${kind}">Add ${kind === 'presentation' ? 'presentation' : kind === 'exam' ? 'prep entry' : 'entry'} ${icon('arrow',13)}</button></article>`).join('')}</div>
    <div class="section-title"><div><h2>Recent academic activity</h2><p>Topic, date, audience / status — no private patient details</p></div><span class="badge violet">${rows.length} entries</span></div>
    <div class="record-list">${rows.length ? rows.slice(0,40).map((x) => `<article class="record-card"><span class="record-marker" style="--accent:var(--violet);--accent-soft:var(--violet-soft)">${icon(x.kind === 'presentation' ? 'milestones' : x.kind === 'exam' ? 'brain' : 'academics',16)}</span><div class="record-main"><h3>${escapeHTML(x.title || x.topic || titleCase(x.kind || 'Academic activity'))}</h3><p>${escapeHTML(titleCase(x.kind || 'activity'))} · ${dateLabel(x.date)}${x.audience ? ` · ${escapeHTML(x.audience)}` : ''}${x.hours ? ` · ${escapeHTML(x.hours)} h` : ''}</p><div class="record-meta">${x.status ? `<span class="badge violet">${escapeHTML(x.status)}</span>` : ''}${x.category ? `<span class="tag">${escapeHTML(x.category)}</span>` : ''}</div></div><div class="record-side"><span class="record-date">${escapeHTML(x.stage || '')}</span></div></article>`).join('') : `<div class="empty-state"><div><span class="empty-state-icon">${icon('academics',22)}</span><h3>Give your learning work a home</h3><p>Log your own talks, teaching sessions, conferences, QI work, and board preparation.</p><button class="primary-btn" type="button" data-action="open-academic" data-kind="presentation">Add first presentation</button></div></div>`}</div>`;
}

function renderToolkitPage() {
  const events = sortNewest(state.entries.filter((row) => row.type === 'event'));
  const recentRows = events.slice(0, 10).map((row) => {
    const actions = Array.isArray(row.actions) ? row.actions : [];
    const checked = actions.filter((action) => action.checked).length;
    const status = row.completedAt ? 'Complete' : 'In progress';
    return `<article class="record-card"><span class="record-marker" style="--accent:var(--coral);--accent-soft:var(--coral-soft)">${icon('alert',16)}</span><div class="record-main"><h3>${escapeHTML(row.checklistTitle || 'Emergency checklist event')}</h3><p>Started ${dateTimeLabel(row.startedAt)} · ${checked}/${actions.length} prompts checked · ${status}</p></div><div class="record-side"><button class="icon-btn" type="button" data-action="export-event" data-id="${escapeHTML(row.entryId)}" aria-label="Export event">${icon('download',15)}</button></div></article>`;
  }).join('');
  const headerActions = `<button class="quiet-btn" type="button" data-action="clear-clinical-session">Clear calculator memory</button><button class="secondary-btn" type="button" data-action="open-checklist" data-checklist="airway">${icon('alert',14)} Start airway event</button><button class="quiet-btn" type="button" data-action="export-events">${icon('download',14)} Export events</button>`;
  return `${pageHeader('Bedside clinical tools', 'Educational calculators and cognitive aids for supervised reference. Confirm every score, dose, concentration, and emergency action against current primary sources and approved HMC/Qatar pathways.', headerActions)}
    <div id="clinical-tools-root">${renderClinicalTools(undefined, events.length)}</div>
    <div class="section-title"><div><h2>Recent crisis events</h2><p>Timestamped checklist actions · no patient identifiers · stored in the resident workspace</p></div><span class="badge coral">${events.length} logged</span></div>
    <div class="record-list">${recentRows || `<div class="empty-state" style="min-height:140px"><div><h3>No crisis events recorded</h3><p>Open the Crisis · transfer tab to start a local timestamped checklist.</p></div></div>`}</div>
    <div class="rule-note" style="margin-top:15px">${icon('shield',15)}<p><strong>Privacy boundary:</strong> calculator drafts remain in the page’s in-memory session store and never enter backups or exports. Crisis event logs are separate resident-workspace entries; keep all notes de-identified and protect exported backups.</p></div>`;
}

function renderBackupPage() {
  const b = backupBadge();
  const entries = state.entries.length + state.dutyShifts.length + state.evaluations.length + state.milestones.length + state.academics.length;
  const statusClass = b.age === null || b.age >= 30 ? 'copy-old' : b.age >= 14 ? 'copy-stale' : '';
  return `${pageHeader('Backup & restore', 'Your portfolio lives in this browser profile. Export weekly, keep the JSON in an approved private location, and never commit it to a public repo.', `<button class="primary-btn" type="button" data-action="export-json">${icon('download',15)} Export full JSON</button>`)}
    <section class="backup-status ${statusClass}" style="margin-bottom:15px"><div class="backup-status-icon">${icon('backup',21)}</div><div class="backup-status-copy"><strong>${escapeHTML(b.title)}</strong><span>${b.age === null ? 'No export recorded yet · weekly export recommended.' : b.age >= 30 ? 'Red · backup is overdue by 30 days or more.' : b.age >= 14 ? 'Amber · weekly backup recommended.' : 'Your last local JSON export is recent.'}</span></div><span class="status-chip ${b.klass}">${b.age === null ? 'Export now' : b.age >= 30 ? 'Overdue' : b.age >= 14 ? 'Due soon' : 'Recent'}</span></section>
    <div class="grid grid-3" style="margin-bottom:15px"><div class="card stat-card accent-teal"><div class="stat-top"><span>Local records</span><span class="stat-icon">${icon('file',15)}</span></div><div class="stat-value">${entries}</div><div class="stat-meta">Across clinical, duty, and academic logs</div></div><div class="card stat-card accent-cyan"><div class="stat-top"><span>Resident code</span><span class="stat-icon">${icon('shield',15)}</span></div><div class="stat-value" style="font-size:19px;letter-spacing:-.025em">${escapeHTML(state.resident.residentId)}</div><div class="stat-meta">Pseudonymous / configurable</div></div><div class="card stat-card accent-violet"><div class="stat-top"><span>Schema version</span><span class="stat-icon">${icon('spark',15)}</span></div><div class="stat-value">v${SCHEMA_VERSION}</div><div class="stat-meta">Current data snapshot format</div></div></div>
    <div class="backup-action-grid">
      <article class="backup-action-card"><span class="academic-card-icon" style="--accent:var(--teal);--accent-soft:var(--teal-soft)">${icon('download',17)}</span><h3>Full JSON snapshot</h3><p>Includes resident settings, all de-identified entries, assessments, milestones, duty shifts, and academics.</p><button class="primary-btn" style="align-self:start" type="button" data-action="export-json">${icon('download',15)} Export .json</button></article>
      <article class="backup-action-card"><span class="academic-card-icon" style="--accent:var(--cyan);--accent-soft:var(--cyan-soft)">${icon('upload',17)}</span><h3>Restore / merge JSON</h3><p>Import one <code>.json</code> snapshot. Choose full restore or deduplicated merge by resident code + entry ID. Schema v1 is migrated in the browser.</p><label class="secondary-btn" style="align-self:start;cursor:pointer" for="restore-json">${icon('upload',15)} Choose backup<input id="restore-json" type="file" accept=".json,application/json" style="display:none"></label></article>
      <article class="backup-action-card"><span class="academic-card-icon" style="--accent:var(--violet);--accent-soft:var(--violet-soft)">${icon('file',17)}</span><h3>Portfolio CSV</h3><p>Spreadsheet-ready rows for clinical entries, case-line credits, duty shifts, assessments, and academic activity. Open in Excel.</p><button class="quiet-btn" style="align-self:start" type="button" data-action="export-csv">${icon('download',15)} Export CSV</button></article>
      <article class="backup-action-card"><span class="academic-card-icon" style="--accent:var(--amber);--accent-soft:var(--amber-soft)">${icon('file',17)}</span><h3>Portfolio PDF</h3><p>Creates a dedicated local report preview with pace, milestone, duty, and recent-activity summaries. Choose Print / Save as PDF.</p><button class="quiet-btn" style="align-self:start" type="button" data-action="print-summary">${icon('file',15)} Generate PDF report</button></article>
    </div>
    <div class="section-title"><div><h2>Resident profile & program targets</h2><p>Local alias, training dates, hospital site, and editable case-line targets.</p></div><button class="quiet-btn" type="button" data-action="open-profile">${icon('edit',14)} Edit profile</button></div>
    <div class="card"><div class="grid grid-3"><div><span class="card-subtitle">Alias</span><strong style="display:block;margin-top:4px">${escapeHTML(state.resident.alias)}</strong></div><div><span class="card-subtitle">Training level</span><strong style="display:block;margin-top:4px">${escapeHTML(state.resident.level)}</strong></div><div><span class="card-subtitle">Default HMC site</span><strong style="display:block;margin-top:4px">${escapeHTML(state.resident.defaultSite)}</strong></div><div><span class="card-subtitle">Program start</span><strong style="display:block;margin-top:4px">${dateLabel(state.resident.programStart, {year:true})}</strong></div><div><span class="card-subtitle">Expected graduation</span><strong style="display:block;margin-top:4px">${dateLabel(state.resident.graduationDate, {year:true})}</strong></div><div><span class="card-subtitle">Sample data</span><strong style="display:block;margin-top:4px">${state.settings.sampleData ? 'On · synthetic records marked' : 'Off'}</strong></div></div><div class="form-actions" style="margin-top:15px"><span class="card-subtitle">Starter targets are not accreditation determinations.</span><button class="secondary-btn" type="button" data-action="open-targets">${icon('edit',14)} Edit 16 targets</button></div></div>
    <div class="rule-note" style="margin-top:15px">${icon('alert',15)}<p><strong>Privacy note:</strong> backups are unencrypted plain JSON. They may contain sensitive career and evaluation data. The public GitHub repository should contain only source code and synthetic examples — never exported resident data.</p></div>
    <section class="print-only print-summary"><h1>EtherLog portfolio summary</h1><p>${escapeHTML(state.resident.alias)} · ${escapeHTML(state.resident.level)} · ${escapeHTML(state.resident.residentId)} · ${new Date().toLocaleDateString()}</p><p>Clinical entries: ${state.entries.length} · duty shifts: ${state.dutyShifts.length} · milestones: ${state.milestones.length} · evaluations: ${state.evaluations.length} · academic entries: ${state.academics.length}</p><h2>Minimums</h2><div>${getPaceSummary().lineData.map(x => `<p>${escapeHTML(x.label)}: ${x.count} / ${x.target}</p>`).join('')}</div></section>`;
}
function renderPDPage() {
  const hasData = pdStore.residents.length > 0;
  const dropzone = `<label id="pd-dropzone" class="dropzone" for="pd-files"><input id="pd-files" type="file" accept=".json,application/json" multiple><span class="dropzone-icon">${icon('upload',20)}</span><h3>Drop resident JSON snapshots here</h3><p>Multiple files accepted. Merge key: <strong>residentId + entryId</strong>; newest <code>updatedAt</code> wins. Imported files are parsed in this browser tab and are not saved.</p><span class="drop-actions"><span class="secondary-btn" style="pointer-events:none">${icon('upload',14)} Choose multiple files</span><button class="pill-btn" type="button" data-action="load-sample-cohort" onclick="event.preventDefault()">${icon('spark',13)} Load Sample Cohort (.json)</button></span></label>`;
  if (!hasData) {
    return `${pageHeader('Program Director dashboard', 'A browser-only cohort workspace. Drop de-identified resident JSON snapshots to deduplicate, compare pace, and prepare a CCC summary.', `<button class="secondary-btn" type="button" data-action="load-sample-cohort">${icon('spark',15)} Load Sample Cohort (.json)</button>`)}
      ${dropzone}<div class="grid grid-3" style="margin-top:15px"><div class="card"><span class="badge teal">No server</span><h3 class="card-title" style="margin-top:10px">Merge in memory</h3><p class="card-subtitle">Uploaded JSON is not copied to IndexedDB or sent to an API.</p></div><div class="card"><span class="badge violet">CCC-ready</span><h3 class="card-title" style="margin-top:10px">Heatmap + duty alerts</h3><p class="card-subtitle">Review case-line coverage, snapshot staleness, and rolling duty-hour flags.</p></div><div class="card"><span class="badge amber">Synthetic cohort</span><h3 class="card-title" style="margin-top:10px">Test immediately</h3><p class="card-subtitle">Sample data uses fictional resident codes and includes duplicate snapshots.</p></div></div>
      <div class="rule-note" style="margin-top:15px">${icon('shield',15)}<p><strong>Program privacy boundary:</strong> this view is a local dashboard, not an access-control system. Use only with de-identified snapshots and institution-approved devices. Do not publish CCC exports or resident data.</p></div>`;
  }
  const residents = [...pdStore.residents].sort(sortResidentsByLevel);
  const totalRecords = pdStore.records.length;
  const staleCount = residents.filter((r) => daysBetween(r.lastSnapshotAt) >= 30).length;
  let cohortOnPace = 0; let cohortLines = 0; let coverageSum = 0;
  for (const resident of residents) {
    const start = new Date(`${resident.programStart || state.resident.programStart}T00:00:00`);
    const end = new Date(`${resident.graduationDate || state.resident.graduationDate}T23:59:59`);
    const fraction = Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start ? getTrainingFraction() : clamp((Date.now()-start.getTime())/(end.getTime()-start.getTime()),0.04,0.98);
    const items = pdStore.records.filter((r) => r.residentId === resident.residentId && r.collection === 'entries');
    const counts = computeMinimumCounts(items);
    for (const line of MINIMUMS) { const target = getTarget(line.key); const count = counts[line.key] || 0; cohortLines++; coverageSum += target ? Math.min(1,count/target) : 0; if (count >= target*fraction) cohortOnPace++; }
  }
  const cohortCoverage = cohortLines ? Math.round(coverageSum/cohortLines*100) : 0;
  const cohortCircumference = 2*Math.PI*38;
  const cohortOffset = cohortCircumference*(1-(cohortLines?cohortOnPace/cohortLines:0));
  const alertRows = residents.map((resident) => ({ resident, metrics: calculateDutyMetrics(pdStore.records.filter((x) => x.residentId === resident.residentId && x.collection === 'dutyShifts')) }))
    .filter((x) => x.metrics.average >= 75 || x.metrics.daysOff < 4 || x.metrics.shortRests || x.metrics.overCap);
  const headers = MINIMUMS.map((m) => `<th title="${escapeHTML(m.label)} · target ${getTarget(m.key)}">${escapeHTML(m.code)}<br>${escapeHTML(m.label.replace('Pediatric patients ','Peds ').replace('procedures','proc.').replace('anesthetics / catheters','epi. / cath.').replace('patients','pt.').replace('Major-vessel','Major vessel'))}</th>`).join('');
  const rows = residents.map((resident) => {
    const residentEntries = pdStore.records.filter((r) => r.residentId === resident.residentId && r.collection === 'entries');
    const counts = computeMinimumCounts(residentEntries);
    const cells = MINIMUMS.map((m) => {
      const count = counts[m.key] || 0; const target = getTarget(m.key); const ratio = target ? count / target : 0;
      const klass = ratio >= 1 ? 'heat-green' : ratio >= .75 ? 'heat-amber' : 'heat-red';
      return `<td><span class="heat-cell ${klass}" title="${escapeHTML(m.label)}: ${count} / ${target}">${count}/${target}</span></td>`;
    }).join('');
    const stale = daysBetween(resident.lastSnapshotAt);
    const staleClass = stale >= 30 ? 'alert' : stale >= 14 ? 'watch' : '';
    return `<tr><td><div class="pd-resident"><strong>${escapeHTML(resident.residentId)}</strong><span>${escapeHTML(resident.alias || 'Synthetic / unnamed')} · ${escapeHTML(resident.level || 'Level not supplied')}</span><span class="stale-pill ${staleClass}">${stale === null ? 'Snapshot unknown' : stale === 0 ? 'Today' : `${stale}d snapshot`}</span></div></td>${cells}<td><span class="heat-cell ${stale >= 30 ? 'heat-red' : stale >= 14 ? 'heat-amber' : 'heat-green'}">${stale === null ? '—' : `${stale}d`}</span></td></tr>`;
  }).join('');
  const gapRows = residents.flatMap((resident) => {
    const latest = new Map();
    for (const row of pdStore.records.filter((r) => r.residentId === resident.residentId && r.collection === 'milestones')) {
      if (!latest.has(row.competency) || new Date(row.updatedAt || 0) > new Date(latest.get(row.competency).updatedAt || 0)) latest.set(row.competency,row);
    }
    return [...latest.values()].filter((row) => row.gap).map((row) => ({ resident, row }));
  });
  const warningBlock = pdStore.warnings.length ? `<div class="duty-alert"><span>${icon('alert',16)}</span><p><strong>Import notes</strong>${pdStore.warnings.map(escapeHTML).join(' · ')}</p></div>` : '';
  return `${pageHeader('Program Director dashboard', 'Merged cohort snapshots · in-memory only · download reports before closing this tab.', `<button class="quiet-btn" type="button" data-action="clear-cohort">${icon('x',14)} Clear cohort</button><button class="secondary-btn" type="button" data-action="export-cohort">${icon('download',14)} Cohort CSV</button><button class="secondary-btn" type="button" data-action="export-ccc">${icon('file',14)} CCC CSV</button><button class="secondary-btn" type="button" data-action="export-pd-workbook">${icon('file',14)} Excel workbook</button><button class="primary-btn" type="button" data-action="export-pd-pdf">${icon('file',14)} PDF report</button>`)}
    ${dropzone}${warningBlock}
    <div class="pd-kpis"><div class="pd-kpi"><strong>${pdStore.sourceNames.length}</strong><span>snapshot files loaded</span></div><div class="pd-kpi"><strong>${residents.length}</strong><span>unique residents</span></div><div class="pd-kpi"><strong>${totalRecords}</strong><span>deduplicated rows</span></div><div class="pd-kpi"><strong>${pdStore.duplicateCount}</strong><span>duplicates collapsed · ${staleCount} stale ≥30d</span></div></div>
    <section class="card" style="margin-bottom:15px"><div class="card-head"><div><h3 class="card-title">Cohort pace ring</h3><p class="card-subtitle">Lines at or above the resident-specific point-in-time pace · not a competence score.</p></div><span class="badge teal">${cohortLines} resident-lines</span></div><div class="pace-summary"><div class="pace-donut"><svg width="112" height="112" viewBox="0 0 112 112"><circle class="track" cx="56" cy="56" r="38" fill="none" stroke-width="8"/><circle class="arc" cx="56" cy="56" r="38" fill="none" stroke-width="8" stroke-dasharray="${cohortCircumference.toFixed(1)}" stroke-dashoffset="${cohortOffset.toFixed(1)}"/></svg><div class="pace-donut-copy"><strong>${cohortLines?Math.round(cohortOnPace/cohortLines*100):0}%</strong><span>on pace</span></div></div><div class="pace-legend"><div class="pace-legend-row"><span>On-pace line count</span><strong>${cohortOnPace} / ${cohortLines}</strong></div><div class="pace-legend-row"><span>Mean target coverage</span><strong>${cohortCoverage}%</strong></div><div class="pace-legend-row"><span>Unique residents</span><strong>${residents.length}</strong></div></div></div></section>
    ${pdStore.sourceNames.length ? `<p class="card-subtitle" style="margin:-4px 0 13px">Files in memory: ${pdStore.sourceNames.map(escapeHTML).join(' · ')}</p>` : ''}
    <div class="section-title"><div><h2>Cohort ACGME-I heatmap</h2><p>Count / editable starter target · green = target met, amber = 75–99%, rose = under 75%.</p></div><span class="badge violet">12 core · 4 nested</span></div>
    <div class="pd-table-wrap"><table class="pd-table"><thead><tr><th>Resident / snapshot</th>${headers}<th>Staleness</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="section-title"><div><h2>CCC / ILP gap notes</h2><p>Latest competency-level learning priorities included in the CCC CSV.</p></div><span class="badge violet">${gapRows.length} notes</span></div>
    <div class="pd-alert-list">${gapRows.length ? gapRows.slice(0,16).map(({resident,row}) => `<div class="pd-alert-row"><span class="badge violet">${escapeHTML(row.competency)} · L${escapeHTML(row.level)}</span><strong>${escapeHTML(resident.residentId)}</strong><span style="max-width:48%;overflow:hidden;text-overflow:ellipsis">${escapeHTML(row.gap)}</span></div>`).join('') : `<div class="empty-state" style="min-height:110px"><div><h3>No milestone gap notes in uploaded snapshots</h3><p>Import milestone or 360° records to build a CCC / ILP gap summary.</p></div></div>`}</div>
    <div class="section-title"><div><h2>Rolling duty-hour alerts</h2><p>Calculated from uploaded shift rows only. Empty shift logs appear as zero hours; check snapshots for completeness.</p></div><span class="badge amber">${alertRows.length} flagged</span></div>
    <div class="pd-alert-list">${alertRows.length ? alertRows.map(({resident,metrics}) => `<div class="pd-alert-row"><span class="badge ${metrics.average > 80 ? 'rose' : metrics.average >= 75 ? 'amber' : 'cyan'}">${Math.round(metrics.average)} h/wk</span><strong>${escapeHTML(resident.residentId)} · ${escapeHTML(resident.alias || '')}</strong><span>${metrics.daysOff} day${metrics.daysOff===1?'':'s'} off · ${metrics.calls} calls${metrics.shortRests ? ` · ${metrics.shortRests} rest flags` : ''}</span></div>`).join('') : `<div class="empty-state" style="min-height:120px"><div><h3>No duty-hour alerts from imported rows</h3><p>Zero hours may mean shifts were not included in the snapshot.</p></div></div>`}</div>
    <div class="rule-note" style="margin-top:15px">${icon('shield',15)}<p><strong>Snapshot staleness:</strong> “lastSnapshotAt” comes from the exported file. Files older than 14 days show amber and 30+ days show red. Cohort import and sample cohort data stay in browser memory only.</p></div>`;
}
function renderFeedbackPage() {
  const params = new URLSearchParams(location.search);
  const rid = params.get('r') || state.resident.residentId || 'Resident';
  const rot = params.get('rot') || 'GEN';
  const rotationNames = { OB: 'Obstetric anesthesia', PEDS: 'Pediatric anesthesia', OR: 'General OR', ICU: 'Critical care', REG: 'Regional & acute pain', GEN: 'Clinical rotation' };
  const rotation = rotationNames[rot] || rot;
  return `<div class="feedback-shell"><main class="feedback-card"><div class="feedback-brand"><span class="brand-mark">E</span><div class="brand-name"><strong>EtherLog</strong><span>Consultant micro-evaluation</span></div><button class="icon-btn" style="margin-left:auto" type="button" data-action="toggle-theme" aria-label="Switch theme">${state.settings.theme === 'dark' ? icon('theme',16) : icon('moon',16)}</button></div><h1>Quick clinical feedback</h1><p class="feedback-intro">A brief formative evaluation for a de-identified resident code. Do not include patient identifiers or confidential clinical details. This form saves only on this device.</p><div class="grid grid-2" style="margin-bottom:16px"><div class="detail-stat"><strong>${escapeHTML(rid)}</strong><span>Resident code</span></div><div class="detail-stat"><strong>${escapeHTML(rotation)}</strong><span>Rotation</span></div></div><form id="feedback-form" data-form="feedback" data-resident="${escapeHTML(rid)}" data-rotation="${escapeHTML(rotation)}"><div class="form-grid"><div class="form-field full"><label>Entrustability (1–5)</label><div class="entrust-scale">${[[1,'Observe'],[2,'Direct'],[3,'Indirect'],[4,'Entrusted'],[5,'Supervise']].map(([n,label]) => `<label class="entrust-option"><input type="radio" name="entrustability" value="${n}" ${n === 3 ? 'checked' : ''} required><span>${n}<small>${label}</small></span></label>`).join('')}</div><small>Use the program’s Milestones framework and local evaluation policy.</small></div>${selectField('Competency / focus','focus',COMPETENCIES.map((c)=>[c.key,`${c.key} · ${c.name}`]),'PC',{full:true})}${field('Consultant initials','consultantInitials','','text',{required:true,placeholder:'Initials only · no secret PIN'})}<div class="form-field"><label for="feedback-date">Date</label><input id="feedback-date" name="date" type="date" value="${localDate()}" required></div><div class="form-field full"><label for="feedback-text">Voice or text feedback</label><textarea id="feedback-text" name="feedbackText" placeholder="Brief strengths, next step, and follow-up. No patient identifiers."></textarea><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><button class="quiet-btn" type="button" data-action="record-voice-feedback">${icon('mic',14)} Record voice note</button><small>Records up to 20 seconds on this device; no speech-recognition service is used.</small><input type="hidden" name="voiceData" value=""><input type="hidden" name="voiceMimeType" value=""><span id="voice-record-status" class="card-subtitle">Optional audio note · saved inside your feedback JSON</span><audio id="voice-preview" controls style="display:none;width:100%;margin-top:8px"></audio></div></div><div class="form-field full"><div class="form-notice">${icon('shield',14)} Client-only limitation: no account or server verifies supervisor identity or signature. This records typed initials, not a verified electronic signature. After saving, export a feedback JSON (including any attached local audio note) and share it with the resident for import.</div></div></div><div class="form-actions"><span class="card-subtitle">Local storage · no network submission</span><div class="form-actions-right"><button class="primary-btn" type="submit">${icon('check',15)} Save feedback</button></div></div></form><div id="feedback-success"></div><p class="feedback-footer">EtherLog v${APP_VERSION} · formative learning record · not a patient record or formal institutional evaluation service.</p></main><div class="toast-stack" id="toast-stack" aria-live="polite"></div></div>`;
}

function textareaField(label, name, value = '', options = {}) {
  const cls = options.full ? ' full' : '';
  const placeholder = options.placeholder ? `placeholder="${escapeHTML(options.placeholder)}"` : '';
  const rows = options.rows || 4;
  const help = options.help ? `<small>${options.help}</small>` : '';
  return `<div class="form-field${cls}"><label for="${escapeHTML(name)}">${label}</label><textarea id="${escapeHTML(name)}" name="${escapeHTML(name)}" rows="${rows}" ${placeholder}>${escapeHTML(value)}</textarea>${help}</div>`;
}
function openDutyModal() {
  const body = `<form id="duty-form" data-form="duty" autocomplete="off"><div class="form-grid">
    ${field('Shift date','date',localDate(),'date',{required:true})}${selectField('Hospital site','site',SITES,state.resident.defaultSite || 'HGH')}
    ${field('Start time','startTime','07:00','time',{required:true})}${field('End time','endTime','16:00','time',{required:true})}
    ${selectField('Duty type','kind',['Day shift','Night shift','In-house call','Home call','ICU shift','Teaching / required education','Other'],'Day shift')}
    ${selectField('Rotation / service','rotation',ROTATIONS,'General OR')}
    ${textareaField('Transition / brief note','notes','',{full:true,rows:3,placeholder:'No patient-identifying information'})}
    <div class="form-field full"><div class="form-notice">${icon('alert',14)} This entry only estimates work hours. Record actual duty per your institutional rules; an exported snapshot is not an official duty-hour submission.</div></div>
  </div><div class="form-actions"><span class="card-subtitle">Overnight shifts supported</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">${icon('check',15)} Save shift</button></div></div></form>`;
  openModal(modalShell('Log a duty shift', 'Start and end times · rolling-hour checks', body), 'compact');
}
function openSwapModal() {
  const shifts = sortNewest(state.dutyShifts);
  const selectOptions = shifts.map((s) => [`${s.entryId}`, `${dateLabel(s.startAt)} · ${s.kind || 'shift'} · ${dateTimeLabel(s.startAt)}`]);
  const body = `<form id="swap-form" data-form="swap" autocomplete="off"><div class="form-grid">
    ${selectField('Your shift to offer','offeredShift',selectOptions,'',{placeholder:selectOptions.length ? 'Choose a logged shift' : 'No shift logged yet'})}
    ${field('Peer shift date','peerDate',localDate(),'date',{required:true})}${field('Peer shift starts','peerStart','07:00','time',{required:true})}${field('Peer shift ends','peerEnd','19:00','time',{required:true})}
    ${selectField('Peer shift type','peerKind',['Day shift','Night shift','In-house call','ICU shift','Other'],'Day shift')}
    <div class="form-field full"><div class="form-notice">${icon('alert',14)} This helper checks your schedule after a proposed incoming shift. It cannot inspect a peer roster. Both residents must independently check their schedule and institution approval rules.</div></div>
    <div class="form-field full" id="swap-results"></div>
  </div><div class="form-actions"><span class="card-subtitle">No roster / no peer data collected</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Close</button><button class="secondary-btn" type="submit">${icon('check',15)} Check my side</button></div></div></form>`;
  openModal(modalShell('Peer shift-swap helper', 'Client-side schedule check · not an approval', body), 'compact');
}
function openMilestoneModal() {
  const body = `<form id="milestone-form" data-form="milestone" autocomplete="off"><div class="form-grid">
    ${selectField('Core competency','competency',COMPETENCIES.map((c) => [c.key,`${c.key} · ${c.name}`]),'PC',{required:true})}
    ${selectField('Milestones 2.0 level','level',[['1','Level 1'],['2','Level 2'],['3','Level 3'],['4','Level 4'],['5','Level 5']],'2',{required:true})}
    ${field('Date','date',localDate(),'date',{required:true})}${selectField('Rotation','rotation',ROTATIONS,'General OR')}
    ${field('Assessor initials (optional)','assessorInitials','','text',{placeholder:'Initials only'})}
    ${textareaField('Evidence / observed behaviors','evidence','',{full:true,rows:3,placeholder:'Concrete, de-identified observed behaviors'})}
    ${textareaField('Next learning step / ILP gap','gap','',{full:true,rows:3,placeholder:'Specific practice, supervision, or reading goal'})}
    <div class="form-field full"><div class="form-notice">${icon('shield',14)} Formative notes are stored locally. Avoid patient details and use institution-approved evaluation processes.</div></div>
  </div><div class="form-actions"><span class="card-subtitle">Not an official CCC determination</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">${icon('check',15)} Save milestone</button></div></div></form>`;
  openModal(modalShell('Add a formative milestone', 'Six core competencies · levels 1–5', body), 'wide');
}
function openAcademicModal(kind = 'cpd') {
  const names = { cpd: ['CPD / CME activity','Credit hours, conference attendance, and learning events'], presentation: ['Presentation delivered','Topic, audience, date, and delivery status'], scholarly: ['QI / scholarly work','A project entry with a next milestone'], exam: ['ITE / board preparation','Study activity, topic, and exam-prep progress'] };
  const [title, subtitle] = names[kind] || names.cpd;
  let specific = '';
  if (kind === 'cpd') specific = `${selectField('Activity type','category',['Conference','CME session','Simulation course','Grand Rounds attendance','Journal Club','Other'],'Conference')}${field('Credit hours','hours','','number',{min:0,step:0.25,placeholder:'e.g., 1.5'})}${field('Organizer / event','organizer','','text',{placeholder:'Event name only; no personal details'})}${selectField('Status','status',['Attended','Completed','Planned'],'Attended')}`;
  if (kind === 'presentation') specific = `${selectField('Presentation type','category',['Grand Rounds','M&M','Journal Club','Teaching session','Case conference','QI presentation','Other'],'Grand Rounds')}${field('Topic / title','topic','','text',{required:true,placeholder:'Title only · no patient identifiers'})}${selectField('Audience','audience',['Anesthesia residents','Faculty / consultants','WCM-Q students','Qatar University students','Interns','Multidisciplinary team','Other'],'Anesthesia residents')}${selectField('Delivery status','status',['Delivered','Scheduled','Draft / in preparation'],'Delivered')}${field('Duration (minutes)','durationMinutes','','number',{min:1,step:1})}`;
  if (kind === 'scholarly') specific = `${selectField('Work type','category',['Quality improvement','Patient safety','Research','Scholarly project','Teaching innovation','Other'],'Quality improvement')}${field('Project / topic','topic','','text',{required:true,placeholder:'Project title only'})}${selectField('Status','status',['Idea','Planning','Active','Data collection','Analysis','Presented','Published / completed'],'Active')}${field('Next milestone','nextStep','','text',{placeholder:'Next action / date'})}`;
  if (kind === 'exam') specific = `${selectField('Exam / prep type','category',['ITE','Board exam','Question-bank block','Oral board practice','Topic review','Other'],'ITE')}${field('Topic / study block','topic','','text',{placeholder:'e.g., cardiac anesthesia / pharmacology'})}${field('Practice score (optional)','score','','number',{min:0,max:100,step:0.1})}${selectField('Progress','status',['Planned','In progress','Completed','Needs review'],'In progress')}`;
  const body = `<form id="academic-form" data-form="academic" data-kind="${kind}" autocomplete="off"><div class="form-grid">${field('Date','date',localDate(),'date',{required:true})}${selectField('Training level','stage',['CA-1','CA-2','CA-3','PGY-1 / FCS','All levels'],state.resident.level)}${specific}${textareaField('Reflection / next learning step','reflection','',{full:true,rows:3,placeholder:'No patient-identifying details'})}<div class="form-field full"><div class="form-notice">${icon('shield',14)} Keep all titles and reflections free of patient names, QIDs, MRNs, dates of birth, and identifiers.</div></div></div><div class="form-actions"><span class="card-subtitle">Portfolio entry · local only</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">${icon('check',15)} Save activity</button></div></div></form>`;
  openModal(modalShell(title, subtitle, body), 'wide');
}
function openProfileModal() {
  const body = `<form id="profile-form" data-form="profile" autocomplete="off"><div class="form-grid">
    ${field('Resident code / alias','residentId',state.resident.residentId,'text',{required:true,placeholder:'e.g., Res014'})}${field('Display alias','alias',state.resident.alias,'text',{required:true,placeholder:'Resident 014'})}
    ${selectField('Training level','level',['PGY-1 / FCS','CA-1','CA-2','CA-3','Fellow','Other'],state.resident.level)}${selectField('Default hospital site','defaultSite',SITES,state.resident.defaultSite || 'HGH')}
    ${field('Program start','programStart',state.resident.programStart,'date')}${field('Expected graduation','graduationDate',state.resident.graduationDate,'date')}
    <div class="form-field full"><div class="form-notice">${icon('shield',14)} Use a pseudonymous local code only. Do not store full names, QIDs, or patient identifiers. The code appears in backups and QR evaluation links.</div></div>
  </div><div class="form-actions"><span class="card-subtitle">Pseudonymous, configurable identity</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">${icon('check',15)} Save profile</button></div></div></form>`;
  openModal(modalShell('Profile & local settings', 'Pseudonymous resident settings', body), 'compact');
}
function openTargetsModal() {
  const body = `<form id="targets-form" data-form="targets" autocomplete="off"><div class="form-grid three">${MINIMUMS.map((m) => field(m.label,m.key,getTarget(m.key),'number',{min:0,step:1})).join('')}</div><div class="form-notice" style="margin-top:14px">${icon('alert',14)} Starter values align to the 2026 ACGME anesthesiology structure where available. Confirm ACGME-I applicability, local case attribution, and any current revisions with the program director before use.</div><div class="form-actions"><span class="card-subtitle">Saved locally in IndexedDB</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="reset-targets">Reset starter values</button><button class="primary-btn" type="submit">${icon('check',15)} Save targets</button></div></div></form>`;
  openModal(modalShell('Edit case-line targets', 'Configurable starter minima · program validation required', body), 'wide');
}

function openQRModal() {
  const params = new URLSearchParams(); params.set('f','1'); params.set('r',state.resident.residentId || 'Res014'); params.set('rot','GEN');
  const link = `${location.origin}${APP_BASE}?${params.toString()}`;
  let qr = '';
  try { qr = renderQRSVG(link); } catch (error) { qr = `<div style="width:150px;height:150px;display:grid;place-items:center;color:#b23;text-align:center;font-size:10px">Link too long for the compact offline QR encoder.<br>Copy the link instead.</div>`; }
  const body = `<div class="qr-layout"><div class="qr-frame">${qr}</div><div class="qr-copy"><span class="badge violet">Consultant device form</span><h3 style="margin:10px 0 5px;font-size:14px">Scan or open the link</h3><p class="card-subtitle">The QR contains only the app URL, pseudonymous resident code, and generic rotation. The feedback is stored on the consultant's device; there is no server transfer.</p><div class="form-field" style="margin-top:12px"><label for="eval-link">Shareable link</label><input id="eval-link" class="form-control" readonly value="${escapeHTML(link)}"></div><div class="chip-row" style="margin-top:10px"><button class="secondary-btn" type="button" data-action="copy-eval-link">${icon('copy',14)} Copy link</button><a class="quiet-btn" href="${escapeHTML(link)}" target="_blank" rel="noopener">${icon('arrow',14)} Open form</a></div></div></div><div class="form-notice" style="margin-top:15px">${icon('alert',14)} Client-only limitation: this QR does not authenticate a supervisor or capture a verified signature; it collects typed initials only. After completion, the consultant exports a JSON feedback file for the resident to import. Do not use this as a substitute for required institutional evaluation systems.</div>`;
  openModal(modalShell('Consultant micro-evaluation', 'Device-local feedback · no upload or account required', body), 'wide');
}

function generateDemoData() {
  const rid = getResidentId();
  const entries = [];
  const shifts = [];
  const milestones = [];
  const academics = [];
  const evaluations = [];
  let seq = 0;
  const makeCase = (procedure, ageBand, technique, flags = [], extra = {}) => {
    seq++;
    const d = dateFromDaysAgo((seq * 7) % 520);
    const lineFlags = [...flags];
    const createdAt = d.toISOString();
    entries.push({
      entryId: `DEMO-CASE-${String(seq).padStart(4,'0')}`, residentId: rid, type: 'case', isDemo: true,
      createdAt, updatedAt: createdAt, date: localDate(d), encounterId: `ENC-${String(seq).padStart(4,'0')}`,
      procedure, ageBand, sex: seq % 2 ? 'Female' : 'Male', asa: seq % 4 === 0 ? 'III' : 'II', asaEmergency: seq % 19 === 0,
      site: SITES[seq % SITES.length], rotation: extra.rotation || ROTATIONS[seq % ROTATIONS.length],
      primaryTechnique: technique, secondaryTechnique: extra.secondaryTechnique || 'None', supervision: seq % 3 ? 'Direct supervision' : 'Indirect supervision', role: 'Primary anesthetic',
      airway: extra.airway || (technique === 'Spinal' || technique === 'Epidural' ? 'None / not instrumented' : 'Direct laryngoscopy · ETT'),
      flags: lineFlags, blocks: extra.blocks || [], blockType: extra.blockType || '', guidance: extra.guidance || '',
      lines: { centralLine: seq % 9 === 0, arterialLine: seq % 7 === 0, paCatheter: seq % 23 === 0, tee: Boolean(extra.tee), pocus: seq % 11 === 0, fiberoptic: seq % 18 === 0, dlt: seq % 21 === 0, oneLung: seq % 19 === 0 },
      modifiers: extra.modifiers || (seq % 17 === 0 ? ['CPB'] : []), difficultAirway: seq % 31 === 0,
      criticalIncident: seq % 47 === 0, incidentCategory: seq % 47 === 0 ? 'Communication' : '', reflection: seq % 47 === 0 ? 'Synthetic sample reflection: clarify escalation roles during handover.' : '',
      phases: { anesthesiaStart: createdAt, induction: new Date(d.getTime()+12*60000).toISOString(), surgicalStart: new Date(d.getTime()+35*60000).toISOString() }, ...extra
    });
  };
  for (let i = 0; i < 70; i++) {
    const age = i < 6 ? '<3 mo' : i < 25 ? '3 mo–<3 yr' : '3–<12 yr';
    makeCase(i % 4 === 0 ? 'Pediatric tonsillectomy' : i % 4 === 1 ? 'Pediatric hernia repair' : i % 4 === 2 ? 'Pediatric MRI under anesthesia' : 'Pediatric fracture reduction', age, i % 11 === 0 ? 'TIVA' : 'Volatile', i % 8 === 0 ? ['nora'] : [], { rotation: 'Pediatric anesthesia', airway: i % 3 === 0 ? 'SGA / LMA' : 'Direct laryngoscopy · ETT' });
  }
  for (let i = 0; i < 20; i++) {
    const technique = ['Spinal','CSE','Epidural','Volatile'][i % 4];
    makeCase('Cesarean section', '18–64 yr', technique, ['cesarean'], { rotation: 'Obstetric anesthesia', airway: technique === 'Volatile' ? 'Video laryngoscopy · ETT' : 'None / not instrumented' });
  }
  for (let i = 0; i < 28; i++) makeCase('Vaginal delivery analgesia', '18–64 yr', i % 5 === 0 ? 'CSE' : 'Epidural', ['vaginal'], { rotation: 'Obstetric anesthesia', airway: 'None / not instrumented' });
  for (let i = 0; i < 14; i++) makeCase(i % 2 ? 'Valve replacement' : 'CABG', '18–64 yr', 'Combined (GA + regional)', ['cardiac', ...(i < 8 ? ['cpb'] : [])], { rotation: 'Cardiac anesthesia', tee: true, airway: 'Direct laryngoscopy · ETT', modifiers: i < 8 ? ['CPB'] : [] });
  for (let i = 0; i < 18; i++) makeCase(i < 2 ? 'AV fistula creation' : i % 2 ? 'Aortic repair' : 'Carotid endarterectomy', '18–64 yr', 'Volatile', ['majorVessel', ...(i < 2 ? ['avAccess'] : [])], { rotation: 'General OR', airway: 'Direct laryngoscopy · ETT' });
  for (let i = 0; i < 14; i++) makeCase(i % 2 ? 'VATS lung resection' : 'Thoracotomy', '18–64 yr', 'Volatile', ['intrathoracic'], { rotation: 'General OR', airway: 'DLT / bronchial blocker', lines: { centralLine: true, arterialLine: true, paCatheter: false, tee: false, pocus: false, fiberoptic: false, dlt: true, oneLung: true } });
  for (let i = 0; i < 17; i++) makeCase(i % 2 ? 'Craniotomy for tumor' : 'Intracerebral endovascular procedure', '18–64 yr', 'TIVA', ['intracerebral', ...(i < 10 ? ['openCranium'] : [])], { rotation: 'Neuroanesthesia', airway: 'Direct laryngoscopy · ETT' });
  for (let i = 0; i < 15; i++) makeCase('Polytrauma / complex injury', '18–64 yr', 'Combined (GA + regional)', ['complex'], { rotation: 'Critical care', modifiers: ['Massive transfusion'] });
  for (let i = 0; i < 28; i++) makeCase('Elective surgical procedure with epidural', '18–64 yr', 'Epidural', [], { rotation: i % 2 ? 'Regional & acute pain' : 'General OR', airway: 'Direct laryngoscopy · ETT' });
  for (let i = 0; i < 28; i++) makeCase('Surgical procedure under spinal', '18–64 yr', 'Spinal', [], { rotation: 'General OR', airway: 'None / not instrumented' });
  for (let i = 0; i < 34; i++) makeCase(['Total knee replacement','Hip arthroplasty','Shoulder arthroscopy','Femur fixation'][i%4], '18–64 yr', 'Combined (GA + regional)', [], { rotation: 'Regional & acute pain', blocks: [i%2 ? 'Adductor canal' : 'Interscalene'], blockType: i%5 ? 'Single-shot' : 'Catheter', guidance: 'Ultrasound' });
  for (let i = 0; i < 18; i++) {
    const d = dateFromDaysAgo(i * 13);
    entries.push({ entryId: `DEMO-PAIN-${String(i+1).padStart(3,'0')}`, residentId: rid, type: 'pain', isDemo: true, createdAt: d.toISOString(), updatedAt: d.toISOString(), date: localDate(d), title: i < 13 ? 'Initial pain consultation' : 'Pain service follow-up', visitType: i < 13 ? 'initial' : 'followup', painCategory: ['Acute','Chronic','Cancer-related'][i%3], painScore: 3 + (i%7), modalities: 'Multimodal analgesia · function-focused plan', interventionalPlan: i%4===0 ? 'Consider ultrasound-guided intervention' : '', site: SITES[i%SITES.length], rotation: 'Regional & acute pain' });
  }
  for (let i = 0; i < 9; i++) {
    const d = dateFromDaysAgo(i*28+4);
    entries.push({ entryId: `DEMO-PREOP-${i+1}`, residentId: rid, type: 'preop', isDemo: true, createdAt:d.toISOString(), updatedAt:d.toISOString(), date:localDate(d), title:'Pre-op assessment', site:SITES[i%SITES.length], rotation:'Pre-op clinic', asa:i%3?'II':'III', ageBand:'18–64 yr', airwayRisk:i===3?'Potentially difficult':'No concern identified', investigations:'Targeted investigations reviewed', fastingPlan:'Fasting plan reviewed', medicationPlan:'Continue / withhold per local protocol', anticoagulation:'Plan confirmed with responsible team' });
  }
  for (let i = 0; i < 16; i++) {
    const d = dateFromDaysAgo(i*9+1);
    entries.push({ entryId: `DEMO-CATH-${i+1}`, residentId: rid, type:'catheter', isDemo:true, createdAt:d.toISOString(), updatedAt:d.toISOString(), date:localDate(d), title:'Daily catheter review', site:i%2?'WWRC':'HGH', rotation:'Regional & acute pain', catheterType:i%2?'Labor epidural':'Peripheral nerve catheter', analgesiaScore:7+i%3, dermatomes:'T10–L2, documented in demo', motorBlock:i%5===0?'Mild':'None', sideEffects:i%4===0?'Pruritus reviewed':'None reported in sample', adjustments:i%4===0?'Infusion adjusted per local plan':'No adjustment', removal:i%6===0?'Removed intact':'In situ' });
  }
  for (let i = 0; i < 12; i++) {
    const d = dateFromDaysAgo(i*16+3);
    entries.push({ entryId:`DEMO-ICU-${i+1}`, residentId:rid, type:'icu', isDemo:true, createdAt:d.toISOString(), updatedAt:d.toISOString(), date:localDate(d), title:'Critical-care learning shift', site:['HGH','NCCCR','Heart Hospital'][i%3], rotation:'Critical care', activity:['ICU shift','Ventilation management','Central venous line','Bronchoscopy','Resuscitation'][i%5], ventilation:i%2?'Invasive ventilation':'Weaning / extubation', procedures:'Synthetic procedure categories; no patient details' });
  }
  ROTATIONS.slice(0,6).forEach((rotation, i) => { const d = dateFromDaysAgo(150-i*20); entries.push({ entryId:`DEMO-ROT-${i+1}`, residentId:rid, type:'rotation', isDemo:true, createdAt:d.toISOString(), updatedAt:d.toISOString(), date:localDate(d), title:rotation, rotationName:rotation, site:SITES[i%SITES.length], startDate:localDate(dateFromDaysAgo(180-i*20)), endDate:localDate(d), objectives:'Synthetic block reflection and objectives.' }); });
  const today = new Date();
  const shiftDays = [0,1,3,4,6,7,9,10,12,13,15,16,18,19,21,22,24,25];
  shiftDays.forEach((ago, i) => {
    const start = dateFromDaysAgo(ago); start.setHours(5,0,0,0);
    const end = new Date(start); end.setHours(end.getHours() + 17);
    shifts.push({ entryId:`DEMO-SHIFT-${i+1}`, residentId:rid, isDemo:true, createdAt:start.toISOString(), updatedAt:start.toISOString(), date:localDate(start), startAt:start.toISOString(), endAt:end.toISOString(), kind:i%4===0?'In-house call':'Day shift', rotation:i%2?'General OR':'Critical care', site:SITES[i%SITES.length] });
  });
  COMPETENCIES.forEach((c, i) => { const d = dateFromDaysAgo(25+i*3); milestones.push({ entryId:`DEMO-MILE-${c.key}`, residentId:rid, isDemo:true, createdAt:d.toISOString(), updatedAt:d.toISOString(), date:localDate(d), competency:c.key, level:2+(i%3), rotation:ROTATIONS[i], evidence:'Synthetic observed behaviors used for layout preview.', gap:'Practice one next-step learning objective.' }); });
  [
    ['cpd','Regional anesthesia update','Conference','Attended',3],['presentation','Safer neuraxial pathways','Grand Rounds','Delivered',0],['presentation','Critical incident debrief','M&M','Delivered',0],['scholarly','PACU handover QI','Quality improvement','Active',0],['exam','Cardiac anesthesia review','ITE','In progress',0],['cpd','Airway simulation course','Simulation course','Completed',6]
  ].forEach(([kind,title,category,status,hours],i) => { const d=dateFromDaysAgo(i*18+6); academics.push({ entryId:`DEMO-ACAD-${i+1}`, residentId:rid, isDemo:true, createdAt:d.toISOString(), updatedAt:d.toISOString(), date:localDate(d), kind, title, topic:title, category, status, hours, audience:kind==='presentation'?'Anesthesia residents':'', stage:state.resident.level, reflection:'Synthetic portfolio example.' }); });
  evaluations.push({ entryId:'DEMO-EVAL-1', residentId:rid, isDemo:true, createdAt:dateFromDaysAgo(7).toISOString(), updatedAt:dateFromDaysAgo(7).toISOString(), date:localDate(dateFromDaysAgo(7)), rotation:'Obstetric anesthesia', entrustability:4, competency:'PC', consultantInitials:'AB', feedbackText:'Synthetic feedback example: clear plan, next step is earlier anticipation of rescue equipment.' });
  state.entries.push(...entries);
  state.dutyShifts.push(...shifts);
  state.milestones.push(...milestones);
  state.academics.push(...academics);
  state.evaluations.push(...evaluations);
  state.settings.sampleData = true;
}
function removeDemoData() {
  state.entries = state.entries.filter((x) => !x.isDemo);
  state.dutyShifts = state.dutyShifts.filter((x) => !x.isDemo);
  state.milestones = state.milestones.filter((x) => !x.isDemo);
  state.academics = state.academics.filter((x) => !x.isDemo);
  state.evaluations = state.evaluations.filter((x) => !x.isDemo);
  state.settings.sampleData = false;
}
async function toggleSampleData() {
  if (state.settings.sampleData) { removeDemoData(); await persist(true); toast('Synthetic sample records removed. Your other entries were kept.'); }
  else { generateDemoData(); await persist(true); toast('Synthetic sample workspace loaded. All added rows are marked as demo data.'); }
}

function makeMockCase(residentId, category, index, daysAgo, fields = {}) {
  const d = dateFromDaysAgo(daysAgo);
  return { entryId:`${residentId}-${category}-${String(index).padStart(3,'0')}`, residentId, type:'case', createdAt:d.toISOString(), updatedAt:d.toISOString(), date:localDate(d), encounterId:`ENC-${residentId.slice(-3)}-${category}-${index}`, site:SITES[(index+category.length)%SITES.length], ageBand:'18–64 yr', sex:index%2?'Female':'Male', asa:'II', primaryTechnique:'Volatile', secondaryTechnique:'None', rotation:'General OR', flags:[], blocks:[], lines:{}, ...fields };
}
function buildMockSnapshot(residentId, alias, level, profile, snapshotDaysAgo = 0, seed = 1) {
  const entries = [];
  let seq = 0;
  const add = (category, count, makeFields) => {
    for (let i=0;i<count;i++) { seq++; const fields=makeFields ? makeFields(i) : {}; entries.push(makeMockCase(residentId,category,i+1,Math.min(620, 50 + i*2 + seed*13),fields)); }
  };
  add('PED',profile.peds,(i)=>({ procedure:['Pediatric hernia repair','Tonsillectomy / adenoidectomy','MRI under anesthesia','Pediatric fracture fixation'][i%4], ageBand:i<profile.peds3mo?'<3 mo':i<profile.peds3mo+Math.max(0,profile.peds3-profile.peds3mo)?'3 mo–<3 yr':'3–<12 yr', rotation:'Pediatric anesthesia', primaryTechnique:'Volatile', airway:i%3?'SGA / LMA':'Direct laryngoscopy · ETT' }));
  add('VAG',profile.vaginal,(i)=>({ procedure:'Vaginal delivery analgesia', rotation:'Obstetric anesthesia', primaryTechnique:i%5===0?'CSE':'Epidural', flags:['vaginal'], airway:'None / not instrumented' }));
  const csSpinal = Math.floor(profile.cesarean*.65); const csEpidural = Math.max(0,profile.cesarean-csSpinal-Math.floor(profile.cesarean*.1));
  add('CS',profile.cesarean,(i)=>({ procedure:'Cesarean section', rotation:'Obstetric anesthesia', primaryTechnique:i<csSpinal?'Spinal':i<csSpinal+csEpidural?'CSE':'Volatile', flags:['cesarean'], airway:i<csSpinal+csEpidural?'None / not instrumented':'Video laryngoscopy · ETT' }));
  add('CARD',profile.cardiac,(i)=>({ procedure:i%2?'Valve replacement':'CABG', rotation:'Cardiac anesthesia', primaryTechnique:'Combined (GA + regional)', flags:['cardiac',...(i<profile.cpb?['cpb']:[])], lines:{tee:true,centralLine:true,arterialLine:true} }));
  add('VES',profile.major,(i)=>({ procedure:i%3?'Aortic repair':'Carotid endarterectomy', rotation:'General OR', flags:['majorVessel'] }));
  add('AVF',2,(i)=>({ procedure:'AV fistula creation', rotation:'General OR', flags:['majorVessel','avAccess'] }));
  add('THOR',profile.intrathoracic,(i)=>({ procedure:i%2?'VATS lung resection':'Thoracotomy', rotation:'General OR', flags:['intrathoracic'], airway:'DLT / bronchial blocker', lines:{arterialLine:true,dlt:true,oneLung:true} }));
  add('NEURO',profile.intracerebral,(i)=>({ procedure:i<profile.openCranium?'Craniotomy for tumor':'Intracerebral endovascular procedure', rotation:'Neuroanesthesia', flags:['intracerebral',...(i<profile.openCranium?['openCranium']:[])], primaryTechnique:'TIVA' }));
  add('TRAUMA',profile.complex,(i)=>({ procedure:'Complex life-threatening injury', rotation:'Critical care', flags:['complex'], modifiers:['Massive transfusion'] }));
  const csEpiduralCredits = csSpinal + csEpidural; // CSE / epidural overlap in the cesarean series
  add('EPI',Math.max(0,profile.epidural-csEpiduralCredits),(i)=>({ procedure:'Surgical procedure with epidural', rotation:'Regional & acute pain', primaryTechnique:'Epidural' }));
  const csSpinalCredits = csSpinal + Math.max(0,profile.cesarean-csSpinal-csEpidural); // CSE is counted in this approximation too
  add('SPINAL',Math.max(0,profile.spinal-csSpinalCredits),(i)=>({ procedure:'Surgical procedure under spinal', rotation:'General OR', primaryTechnique:'Spinal' }));
  add('PNB',profile.pnb,(i)=>({ procedure:['Knee arthroplasty','Shoulder arthroscopy','Femur fixation'][i%3], rotation:'Regional & acute pain', primaryTechnique:'Combined (GA + regional)', blocks:[i%2?'Adductor canal':'Interscalene'], blockType:i%5?'Single-shot':'Catheter', guidance:'Ultrasound' }));
  add('PAIN',profile.pain,(i)=>({ type:'pain', subtype:'initial', visitType:'initial', title:'Initial pain evaluation', painCategory:['Acute','Chronic','Cancer-related'][i%3], date:localDate(dateFromDaysAgo(45+i*3)), createdAt:dateFromDaysAgo(45+i*3).toISOString(), updatedAt:dateFromDaysAgo(45+i*3).toISOString(), site:SITES[i%SITES.length], rotation:'Regional & acute pain' }));
  // Distinct non-case education rows make the snapshot useful beyond the heatmap.
  const dutyShifts=[];
  const loadFactor = profile.dutyFactor || 1;
  for(let i=0;i<18;i++){
    const d=dateFromDaysAgo((i*2)%28); d.setHours(5,0,0,0);
    const hours=(15+((i+seed)%4))*loadFactor; const end=new Date(d); end.setTime(end.getTime()+hours*3600000);
    dutyShifts.push({entryId:`${residentId}-SHIFT-${i+1}`,residentId,createdAt:d.toISOString(),updatedAt:d.toISOString(),date:localDate(d),startAt:d.toISOString(),endAt:end.toISOString(),kind:i%4===0?'In-house call':'Day shift',rotation:i%3?'General OR':'Critical care',site:SITES[i%SITES.length]});
  }
  const milestones=COMPETENCIES.map((competency,index)=>{const d=dateFromDaysAgo(18+index*5+seed);return{entryId:`${residentId}-MILE-${competency.key}`,residentId,createdAt:d.toISOString(),updatedAt:d.toISOString(),date:localDate(d),competency:competency.key,level:Math.max(1,Math.min(5,2+((index+seed)%3))),rotation:ROTATIONS[(index+seed)%ROTATIONS.length],evidence:'Synthetic sample: observed behaviors recorded for CCC layout testing.',gap:index%2===0?'Practice one escalation / communication step; review in next ILP.':'Seek a supervised repetition and capture feedback.'};});
  const evaluations=[{entryId:`${residentId}-EVAL-1`,residentId,createdAt:dateFromDaysAgo(9+seed).toISOString(),updatedAt:dateFromDaysAgo(9+seed).toISOString(),date:localDate(dateFromDaysAgo(9+seed)),rotation:'Obstetric anesthesia',evaluationType:'Consultant micro-evaluation',entrustability:3+(seed%2),competency:'PC',consultantInitials:'XY',feedbackText:'Synthetic coaching feedback for cohort testing.'}];
  const lastSnapshotAt = dateFromDaysAgo(snapshotDaysAgo).toISOString();
  return { schemaVersion:SCHEMA_VERSION, appVersion:APP_VERSION, resident:{residentId,alias,level,programStart:'2024-07-01',graduationDate:'2027-06-30'}, settings:{targets:{...DEFAULT_TARGETS}}, entries, dutyShifts, evaluations, milestones, academics:[], exportedAt:lastSnapshotAt,lastSnapshotAt };
}
function sampleCohortSnapshots() {
  const profiles = [
    { id:'Res014', alias:'Resident 014 · demo', level:'CA-2', peds:78,peds3:20,peds3mo:6,pain:18,vaginal:32,cesarean:19,cardiac:15,cpb:8,major:17,intrathoracic:15,intracerebral:18,openCranium:10,epidural:37,complex:18,spinal:39,pnb:36,dutyFactor:1 },
    { id:'Res021', alias:'Resident 021 · demo', level:'CA-2', peds:58,peds3:17,peds3mo:4,pain:13,vaginal:22,cesarean:11,cardiac:10,cpb:5,major:13,intrathoracic:12,intracerebral:13,openCranium:7,epidural:29,complex:13,spinal:29,pnb:31,dutyFactor:.88 },
    { id:'Res035', alias:'Resident 035 · demo', level:'CA-3', peds:96,peds3:23,peds3mo:7,pain:21,vaginal:39,cesarean:22,cardiac:21,cpb:11,major:23,intrathoracic:22,intracerebral:23,openCranium:14,epidural:44,complex:22,spinal:45,pnb:52,dutyFactor:1.12 },
    { id:'Res042', alias:'Resident 042 · demo', level:'CA-1', peds:35,peds3:12,peds3mo:3,pain:7,vaginal:12,cesarean:8,cardiac:7,cpb:4,major:9,intrathoracic:8,intracerebral:8,openCranium:4,epidural:17,complex:8,spinal:21,pnb:18,dutyFactor:.94 }
  ];
  const residents=profiles.map((p,i)=>buildMockSnapshot(p.id,p.alias,p.level,p, [5,18,34,43][i],i+1));
  const old=residents[0];
  const oldDate=dateFromDaysAgo(26).toISOString();
  const oldSnapshot={...old,exportedAt:oldDate,lastSnapshotAt:oldDate,entries:old.entries.map((x)=>({...x,updatedAt:oldDate}))};
  const recentDate=dateFromDaysAgo(4).toISOString();
  const partialEntries=[...old.entries.slice(0,24).map((x)=>({...x,updatedAt:recentDate,reflection:'Synthetic refreshed duplicate for merge testing.'})), ...old.entries.slice(-6).map((x)=>({...x,entryId:x.entryId+'-NEW',updatedAt:recentDate,createdAt:recentDate}))];
  const recentSnapshot={...old,entries:partialEntries,dutyShifts:old.dutyShifts.slice(0,5).map((x)=>({...x,updatedAt:recentDate})),exportedAt:recentDate,lastSnapshotAt:recentDate};
  return [
    {name:'CA2_Res014_snapshot-older.json',payload:oldSnapshot},
    {name:'CA2_Res014_snapshot-latest.json',payload:recentSnapshot},
    {name:'CA2_Res021_mock.json',payload:residents[1]},
    {name:'CA3_Res035_mock.json',payload:residents[2]},
    {name:'CA1_Res042_mock.json',payload:residents[3]}
  ];
}
function normalizeSnapshot(raw, fallbackId = 'Unknown') {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!data || typeof data !== 'object') throw new Error('JSON root must be an object');
  const version = Number(data.schemaVersion || 1);
  const resident = { ...(data.resident || {}) };
  resident.residentId = resident.residentId || data.residentId || fallbackId;
  const rows = normalizeRows(data.entries || data.cases || [], resident.residentId, 'entry');
  const dutyShifts = normalizeRows(data.dutyShifts || data.shifts || [], resident.residentId, 'shift');
  const evaluations = normalizeRows(data.evaluations || [], resident.residentId, 'eval');
  const milestones = normalizeRows(data.milestones || [], resident.residentId, 'mile');
  const academics = normalizeRows(data.academics || [], resident.residentId, 'acad');
  rows.forEach((r) => { if (!r.type) r.type='case'; });
  return {
    schemaVersion: version, appVersion: data.appVersion || 'unknown', resident,
    settings: { targets: { ...DEFAULT_TARGETS, ...(data.settings?.targets || {}) } },
    entries: rows, dutyShifts, evaluations, milestones, academics,
    exportedAt: data.exportedAt || data.lastSnapshotAt || null,
    lastSnapshotAt: data.lastSnapshotAt || data.exportedAt || null
  };
}
function rebuildPDStore(snapshots, warnings = [], synthetic = false) {
  const rowMap = new Map(); const residentMap = new Map();
  let rawRows = 0;
  for (const snap of snapshots) {
    const rid = snap.payload.resident?.residentId || 'Unknown';
    const info = snap.payload.resident || { residentId:rid };
    const prev = residentMap.get(rid);
    const snapshotTime = snap.payload.lastSnapshotAt || snap.payload.exportedAt;
    if (!prev || (snapshotTime && new Date(snapshotTime) > new Date(prev.lastSnapshotAt || 0))) residentMap.set(rid, { ...info, residentId:rid, lastSnapshotAt:snapshotTime || prev?.lastSnapshotAt || null });
    for (const collection of ['entries','dutyShifts','evaluations','milestones','academics']) {
      for (const row of snap.payload[collection] || []) {
        rawRows++;
        const item = { ...row, residentId:row.residentId || rid, collection };
        const key = `${item.residentId}::${item.entryId}`;
        const existing = rowMap.get(key);
        if (!existing || new Date(item.updatedAt || item.createdAt || 0) > new Date(existing.updatedAt || existing.createdAt || 0)) rowMap.set(key,item);
      }
    }
  }
  pdStore = { snapshots, residents:[...residentMap.values()].sort((a,b)=>a.residentId.localeCompare(b.residentId)), records:[...rowMap.values()], duplicateCount:Math.max(0,rawRows-rowMap.size), warnings, sourceNames:snapshots.map((s)=>s.name), synthetic:Boolean(synthetic) };
}
async function loadPDCohort(files) {
  const snapshots=[]; const warnings=[];
  for (const file of files) {
    try {
      const raw=JSON.parse(await file.text());
      const payload=normalizeSnapshot(raw,file.name.replace(/\.json$/i,''));
      snapshots.push({name:file.name,payload});
      if(payload.schemaVersion>SCHEMA_VERSION) warnings.push(`${file.name}: future schema v${payload.schemaVersion}, best-effort view.`);
      else if(payload.schemaVersion<SCHEMA_VERSION) warnings.push(`${file.name}: legacy schema v${payload.schemaVersion} normalized in memory.`);
    } catch(error) { warnings.push(`${file.name}: skipped (${error.message}).`); }
  }
  rebuildPDStore(snapshots,warnings);
  renderApp();
  toast(`${pdStore.residents.length} unique mock/loaded resident${pdStore.residents.length===1?'':'s'} merged in memory.`);
}
async function loadSampleCohort() {
  const snapshots=sampleCohortSnapshots();
  // Round-trip through JSON strings to exercise the same parser shape as multi-file import.
  const parsed=snapshots.map((x)=>({name:x.name,payload:normalizeSnapshot(JSON.parse(JSON.stringify(x.payload)),x.name)}));
  rebuildPDStore(parsed,[],true);
  renderApp();
  toast(`Sample cohort loaded: ${pdStore.residents.length} residents · ${pdStore.duplicateCount} duplicate rows collapsed.`);
}

function hasPIIConcern(text) {
  const value = String(text || '');
  return /\b(?:patient\s*name|mrn|medical\s*record|qid|national\s*id|date\s*of\s*birth|dob)\s*[:=#-]/i.test(value) || /\b\d{11}\b/.test(value);
}
function validateFormText(form) {
  const textFields = [...form.querySelectorAll('textarea, input[type="text"]')];
  const flagged = textFields.some((el) => hasPIIConcern(el.value));
  if (flagged) {
    toast('Possible identifier detected. Remove patient name / MRN / QID / DOB before saving.', true);
    return false;
  }
  return true;
}
function readFormObject(form) {
  const out = {};
  new FormData(form).forEach((value,key) => {
    if (key in out) out[key] = Array.isArray(out[key]) ? [...out[key], value] : [out[key], value];
    else out[key] = value;
  });
  return out;
}
function checkedValues(form, name) { return [...form.querySelectorAll(`input[name="${CSS.escape(name)}"]:checked`)].map((el) => el.value); }
function setBaseMeta(row, prefix) {
  const now = isoNow();
  return { entryId:id(prefix), residentId:getResidentId(), createdAt:now, updatedAt:now, ...row };
}
function saveCaseForm(form) {
  if (!validateFormText(form)) return;
  const fd = readFormObject(form);
  const flags = checkedValues(form,'flags');
  const modifiers = checkedValues(form,'modifiers');
  const blocks = checkedValues(form,'blocks');
  if (fd.rotation === 'NORA' && !flags.includes('nora')) flags.push('nora');
  if (modifiers.includes('NORA') && !flags.includes('nora')) flags.push('nora');
  const lines = {
    centralLine:form.elements.centralLine?.checked || false,
    arterialLine:form.elements.arterialLine?.checked || false,
    paCatheter:form.elements.paCatheter?.checked || false,
    tee:form.elements.tee?.checked || false,
    pocus:form.elements.pocus?.checked || false,
    fiberoptic:form.elements.fiberoptic?.checked || false,
    dlt:form.elements.dlt?.checked || false,
    oneLung:form.elements.oneLung?.checked || false
  };
  const row = setBaseMeta({
    type:'case', encounterId:id('ENC'), date:fd.date || localDate(), procedure:String(fd.procedure || '').trim(), site:fd.site || state.resident.defaultSite,
    rotation:fd.rotation || 'General OR', ageBand:fd.ageBand || '18–64 yr', sex:fd.sex || 'Not recorded', asa:fd.asa || 'II', asaEmergency:form.elements.asaEmergency?.checked || false,
    supervision:fd.supervision || 'Direct supervision', role:fd.role || 'Primary anesthetic', primaryTechnique:fd.primaryTechnique || 'Volatile', secondaryTechnique:fd.secondaryTechnique || 'None',
    airway:fd.airway || 'None / not instrumented', cormackLehane:fd.cormackLehane || '', difficultAirway:form.elements.difficultAirway?.checked || false,
    airwayRescue:fd.airwayRescue || '', blocks, blockType:fd.blockType || '', guidance:fd.guidance || '', flags, modifiers, lines,
    criticalIncident:form.elements.criticalIncident?.checked || false, incidentCategory:fd.incidentCategory || '', reflection:fd.reflection || '', phases:{...casePhaseDraft}
  },'CASE');
  state.entries.push(row);
  closeModal();
  persist(true).then(() => toast('Case saved locally. Review your credited lines in Minimums & pace.'));
}
function saveTheatreForm(form) {
  const textarea = form.querySelector('[name="paste"]');
  const parsed = parseTheatrePaste(textarea?.value || '');
  if (!parsed.length) { toast('No recognized procedure rows to import.', true); return; }
  const fd = readFormObject(form);
  const now = isoNow();
  parsed.forEach((item,index) => {
    const row = setBaseMeta({
      type:'case', encounterId:id('ENC'), date:fd.date || localDate(), procedure:item.procedure,
      site:fd.site || state.resident.defaultSite, rotation:item.procedure === 'NORA procedure' ? 'NORA' : 'General OR',
      ageBand:fd.ageBand || '18–64 yr', sex:'Not recorded', asa:'II', asaEmergency:false,
      supervision:'Direct supervision', role:'Primary anesthetic', primaryTechnique:fd.primaryTechnique || 'Volatile', secondaryTechnique:'None', airway:'Not recorded',
      flags:item.procedure === 'Cesarean section' ? ['cesarean'] : item.procedure === 'Vaginal delivery' ? ['vaginal'] : [], blocks:[], blockType:'',guidance:'',modifiers:[],lines:{},
      source:'on-device theatre-list parser', importBatch:`PASTE-${now.slice(0,10)}-${index+1}`
    },'CASE');
    state.entries.push(row);
  });
  closeModal(); persist(true).then(() => toast(`${parsed.length} procedure-only rows imported. Raw pasted text was not saved.`));
}
function saveCareForm(form) {
  if (!validateFormText(form)) return;
  const fd=readFormObject(form); const kind=form.dataset.kind || 'preop';
  const ignored=['date','site','rotation'];
  const data={};
  for(const [key,value] of Object.entries(fd)) if(!ignored.includes(key)) data[key]=value;
  const row=setBaseMeta({type:kind,date:fd.date || localDate(),site:fd.site || state.resident.defaultSite,rotation:fd.rotation || '',...data},kind.toUpperCase());
  state.entries.push(row); selectedCareId=row.entryId;
  closeModal(); persist(true).then(() => toast(`${careTypeLabel(kind)} saved locally.`));
}
function saveDutyForm(form) {
  if (!validateFormText(form)) return;
  const fd=readFormObject(form);
  const start=new Date(`${fd.date}T${fd.startTime}:00`);
  let end=new Date(`${fd.date}T${fd.endTime}:00`);
  if(end<=start) end.setDate(end.getDate()+1);
  if(Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) { toast('Enter valid shift times.',true); return; }
  const row=setBaseMeta({date:localDate(start),startAt:start.toISOString(),endAt:end.toISOString(),site:fd.site || state.resident.defaultSite,kind:fd.kind || 'Day shift',rotation:fd.rotation || '',notes:fd.notes || ''},'SHIFT');
  state.dutyShifts.push(row); closeModal(); persist(true).then(() => toast('Duty shift saved. Rolling-hour checks updated.'));
}
function saveMilestoneForm(form) {
  if (!validateFormText(form)) return;
  const fd=readFormObject(form);
  const row=setBaseMeta({date:fd.date || localDate(),competency:fd.competency,level:Number(fd.level || 1),rotation:fd.rotation || '',assessorInitials:fd.assessorInitials || '',evidence:fd.evidence || '',gap:fd.gap || ''},'MILE');
  state.milestones.push(row); closeModal(); persist(true).then(() => toast('Formative milestone note saved.'));
}
function saveAcademicForm(form) {
  if (!validateFormText(form)) return;
  const fd=readFormObject(form); const kind=form.dataset.kind || 'cpd';
  const title=fd.topic || fd.title || fd.organizer || fd.category || titleCase(kind);
  const row=setBaseMeta({date:fd.date || localDate(),kind,title,topic:fd.topic || '',category:fd.category || '',hours:safeNumber(fd.hours),durationMinutes:safeNumber(fd.durationMinutes),organizer:fd.organizer || '',audience:fd.audience || '',status:fd.status || '',stage:fd.stage || state.resident.level,score:fd.score || '',nextStep:fd.nextStep || '',reflection:fd.reflection || ''},'ACAD');
  state.academics.push(row); closeModal(); persist(true).then(() => toast('Academic activity saved locally.'));
}
function saveProfileForm(form) {
  const fd=readFormObject(form);
  if(!fd.residentId || !/^[a-zA-Z0-9_-]{2,24}$/.test(fd.residentId.trim())) { toast('Use a pseudonymous resident code with letters/numbers only.',true); return; }
  if(hasPIIConcern(fd.alias)) { toast('Use an alias, not a name or identifier.',true); return; }
  state.resident={...state.resident,residentId:fd.residentId.trim(),alias:String(fd.alias || 'Resident').trim(),level:fd.level || 'CA-2',defaultSite:fd.defaultSite || 'HGH',programStart:fd.programStart || state.resident.programStart,graduationDate:fd.graduationDate || state.resident.graduationDate};
  closeModal(); persist(true).then(() => toast('Pseudonymous profile saved.'));
}
function saveTargetsForm(form) {
  const fd=readFormObject(form); const targets={...state.settings.targets};
  for(const line of MINIMUMS) targets[line.key]=clamp(fd[line.key],0,100000);
  state.settings.targets=targets; closeModal(); persist(true).then(() => toast('Starter targets updated locally.'));
}
function saveFeedbackForm(form) {
  if(activeMediaRecorder?.state==='recording'){toast('Stop the voice recording before saving.',true);return;}
  if((document.getElementById('voice-record-status')?.textContent || '').includes('Preparing')){toast('Wait for the local voice note to finish attaching.',true);return;}
  if (!validateFormText(form)) return;
  const fd=readFormObject(form);
  const selected=form.querySelector('input[name="entrustability"]:checked');
  if(!selected) { toast('Choose an entrustability level.',true); return; }
  const initials=String(fd.consultantInitials || '').trim().slice(0,8);
  if(hasPIIConcern(initials)) { toast('Enter initials only; do not enter a secret PIN.',true); return; }
  const row=setBaseMeta({
    residentId:form.dataset.resident || getResidentId(), date:fd.date || localDate(), rotation:form.dataset.rotation || 'Clinical rotation',
    competency:fd.focus || 'Patient Care & Procedural Skills', entrustability:Number(selected.value), focus:fd.focus || '',
    consultantInitials:initials, feedbackText:String(fd.feedbackText || '').trim(), voiceNoteDataUrl:String(fd.voiceData || ''), voiceMimeType:String(fd.voiceMimeType || ''), source:'device-local consultant micro-evaluation'
  },'EVAL');
  state.evaluations.push(row); lastFeedbackId=row.entryId;
  persist(false).then(() => {
    const success=document.getElementById('feedback-success');
    if(success) success.innerHTML=`<div class="modal-subcard" style="border-color:var(--teal);background:var(--teal-soft)"><h3 style="color:var(--teal)">Feedback saved on this device</h3><p>Resident code: ${escapeHTML(row.residentId)} · Entrustability ${row.entrustability}/5. To share, export a one-record JSON file and send it through an approved private channel.</p><div style="margin-top:10px"><button class="primary-btn" type="button" data-action="download-last-feedback">${icon('download',14)} Download feedback JSON</button></div></div>`;
    toast('Feedback stored on this device.');
  });
}
function checkSwapForm(form) {
  const fd=readFormObject(form);
  const offered=state.dutyShifts.find((s)=>s.entryId===fd.offeredShift);
  if(!offered) { const target=form.querySelector('#swap-results'); if(target) target.innerHTML='<div class="duty-alert"><p><strong>Select your logged shift</strong>Add a shift and select the one you plan to offer.</p></div>'; return; }
  const start=new Date(`${fd.peerDate}T${fd.peerStart}:00`); let end=new Date(`${fd.peerDate}T${fd.peerEnd}:00`); if(end<=start) end.setDate(end.getDate()+1);
  const candidate={...offered,entryId:'SWAP-CANDIDATE',date:localDate(start),startAt:start.toISOString(),endAt:end.toISOString(),kind:fd.peerKind || offered.kind};
  const after=[...state.dutyShifts.filter((s)=>s.entryId!==offered.entryId),candidate];
  const m=calculateDutyMetrics(after);
  const checks=[
    ['Rolling 4-week average',`${Math.round(m.average)} h/wk`,m.average>80?'alert':m.average>=75?'watch':'good'],
    ['Days off in 28 days',`${m.daysOff} day${m.daysOff===1?'':'s'}`,m.daysOff<4?'alert':'good'],
    ['24+4 cap',`${m.overCap} shift(s) >28 h`,m.overCap?'alert':'good'],
    ['Rest interval',`${m.shortRests} short interval(s)`,m.shortRests?'alert':'good']
  ];
  const fail=checks.some((x)=>x[2]==='alert');
  const target=form.querySelector('#swap-results');
  if(target) target.innerHTML=`<div class="modal-subcard"><h3>${fail?'Review before accepting':'Your side passes these basic checks'}</h3><div class="duty-rule-list">${checks.map(([label,value,status])=>`<div class="duty-rule-row"><div class="duty-rule-copy"><strong>${escapeHTML(label)}</strong><span>${escapeHTML(value)}</span></div><span class="duty-status-icon ${status}">${icon(status==='good'?'check':'alert',14)}</span></div>`).join('')}</div><p style="margin-top:10px">This is not peer approval. Your colleague must independently validate their resulting hours, rest, days off, and local swap rules.</p></div>`;
}

function makeExportPayload(exportTime = isoNow()) {
  return {
    schemaVersion:SCHEMA_VERSION, appVersion:APP_VERSION, exportedAt:exportTime, lastSnapshotAt:exportTime,
    resident:{...state.resident}, settings:{theme:state.settings.theme,targets:{...state.settings.targets},lastExportAt:exportTime,sampleData:Boolean(state.settings.sampleData)},
    entries:state.entries, dutyShifts:state.dutyShifts, evaluations:state.evaluations, milestones:state.milestones, academics:state.academics
  };
}
function safeFilenameCode(value) { return String(value || 'Resident').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,24) || 'Resident'; }
function academicYearTag(date = new Date()) {
  const year=date.getFullYear();
  const start=date.getMonth()>=6 ? year : year-1;
  return `AY${start}-${String((start+1)%100).padStart(2,'0')}`;
}
function residentReportFilename(kind, extension) {
  const level=safeFilenameCode(state.resident.level || 'CA');
  const resident=safeFilenameCode(getResidentId());
  return `EtherLog_${level}_${resident}_${kind}_${academicYearTag()}_${localDate()}.${extension}`;
}
function pdReportFilename(kind, extension) {
  return `EtherLog_PD_${kind}_${academicYearTag()}_${localDate()}.${extension}`;
}
function downloadBlob(blob, filename) {
  const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; a.style.display='none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function snapshotFilename(extension = 'json') {
  const level=String(state.resident.level || 'CA').replace(/[^a-zA-Z0-9]/g,'');
  return `${level}_${safeFilenameCode(state.resident.residentId)}_${localDate()}.${extension}`;
}
async function exportJSON() {
  const stamp=isoNow(); state.settings.lastExportAt=stamp;
  const payload=makeExportPayload(stamp);
  await persist(false);
  downloadBlob(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),snapshotFilename('json'));
  renderApp(); toast('Full JSON snapshot exported. Store it in a private approved location.');
}
function recordsToCSV() {
  const rows=[['residentId','entryId','recordType','date','site','rotation','titleOrProcedure','ageBand','sex','ASA','primaryTechnique','secondaryTechnique','airway','creditedMinimums','statusOrNotes']];
  for(const row of state.entries){
    const type=row.type || 'case';
    rows.push([row.residentId,row.entryId,type,row.date || row.createdAt?.slice(0,10),row.site || '',row.rotation || '',row.procedure || row.title || row.checklistTitle || '',row.ageBand || '',row.sex || '',row.asa ? `${row.asa}${row.asaEmergency?' E':''}` : '',row.primaryTechnique || '',row.secondaryTechnique || '',row.airway || '',[...getCreditKeys(row)].join('; '),row.type==='event'?`${row.actions?.filter(a=>a.checked).length || 0}/${row.actions?.length || 0} checklist actions`:row.reflection || row.plan || row.notes || '']);
  }
  for(const row of state.dutyShifts){rows.push([row.residentId,row.entryId,'duty shift',row.date || '',row.site || '',row.rotation || '',row.kind || '', '', '', '', '', '', '', '',`${row.startAt || ''} → ${row.endAt || ''}`]);}
  for(const row of state.milestones){rows.push([row.residentId,row.entryId,'milestone',row.date || '', '', row.rotation || '',`${row.competency || ''} · level ${row.level || ''}`,'','','','','','', '', row.evidence || row.gap || '']);}
  for(const row of state.evaluations){rows.push([row.residentId,row.entryId,'evaluation',row.date || '', '', row.rotation || '',`Entrustability ${row.entrustability || ''}/5`,'','','','','','', '',`${row.consultantInitials || ''}: ${row.feedbackText || ''}`]);}
  for(const row of state.academics){rows.push([row.residentId,row.entryId,`academic · ${row.kind || ''}`,row.date || '', '', '', row.title || row.topic || '', '', '', '', '', '', '', '', row.status || '']);}
  return rows.map((row)=>row.map(splitCSVValue).join(',')).join('\r\n');
}
function exportCSV() {
  downloadBlob(new Blob(['\uFEFF',recordsToCSV()],{type:'text/csv;charset=utf-8'}),residentReportFilename('Portfolio','csv'));
  toast('Resident portfolio CSV downloaded. Review before sharing.');
}
function exportPrintSummary() { showResidentPrintReport(); }
function reportTableHTML(headers, rows, className = '') {
  const tableClass=`report-table ${className}`.trim();
  const head=`<thead><tr>${headers.map((cell)=>`<th>${escapeHTML(cell)}</th>`).join('')}</tr></thead>`;
  const body=rows.length ? rows.map((row)=>`<tr>${row.map((cell)=>`<td>${escapeHTML(cell === null || cell === undefined || cell === '' ? '—' : cell)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}">No records available in this snapshot.</td></tr>`;
  return `<div class="report-table-wrap"><table class="${tableClass}">${head}<tbody>${body}</tbody></table></div>`;
}
function reportMetricHTML(label, value) { return `<div class="report-metric"><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`; }
function showLocalReportPreview(filename, contentHTML) {
  let root=document.getElementById('local-report-preview');
  if(!root){root=document.createElement('div');root.id='local-report-preview';document.body.appendChild(root);}
  if(!document.body.classList.contains('showing-local-report')) printReportPreviousTitle=document.title;
  root.innerHTML=`<div class="local-report-toolbar"><div><strong>PDF report preview</strong><span>${escapeHTML(filename)} · use Print / Save as PDF</span></div><div class="local-report-toolbar-actions"><button class="secondary-btn" type="button" data-action="print-local-report">${icon('file',14)} Print / Save as PDF</button><button class="quiet-btn" type="button" data-action="close-local-report">Close preview</button></div></div><article class="report-document">${contentHTML}</article>`;
  document.body.classList.add('showing-local-report');
  document.title=filename.replace(/\.pdf$/i,'');
  root.scrollTop=0;
}
function closeLocalReportPreview() {
  document.body.classList.remove('showing-local-report');
  const root=document.getElementById('local-report-preview');
  if(root) root.innerHTML='';
  if(printReportPreviousTitle!==null){document.title=printReportPreviousTitle;printReportPreviousTitle=null;}
}
function printLocalReport() { window.print(); }
function showResidentPrintReport() {
  const counts=getEntryCounts();
  const pace=getPaceSummary();
  const duty=calculateDutyMetrics(state.dutyShifts);
  const snapshot=makeExportPayload(isoNow());
  const paceRows=pace.lineData.map((line)=>[line.code,line.label,line.count,line.target,`${Math.round(line.pct)}%`,line.status==='good'?'At pace':line.status==='watch'?'Near pace':'Review']);
  const latestMilestones=latestBy(state.milestones,'competency');
  const milestoneRows=COMPETENCIES.filter((c)=>latestMilestones[c.key]).map((c)=>{const row=latestMilestones[c.key];return[c.key,c.short,row.level || '—',row.date || '',row.evidence || '',row.gap || ''];});
  const recentRecords=[
    ...state.entries.map((row)=>({...row,reportType:row.type==='case'?'Clinical case':titleCase(row.type || 'Clinical entry')})),
    ...state.dutyShifts.map((row)=>({...row,reportType:'Duty shift'})),
    ...state.milestones.map((row)=>({...row,reportType:'Milestone'})),
    ...state.evaluations.map((row)=>({...row,reportType:'Evaluation'})),
    ...state.academics.map((row)=>({...row,reportType:`Academic · ${row.kind || 'entry'}`}))
  ].sort((a,b)=>new Date(b.updatedAt || b.createdAt || b.date || 0)-new Date(a.updatedAt || a.createdAt || a.date || 0)).slice(0,25);
  const activityRows=recentRecords.map((row)=>[row.date || row.createdAt?.slice(0,10) || '',row.reportType,row.rotation || '',row.procedure || row.title || row.checklistTitle || row.kind || row.topic || row.rotationName || '',row.site || '']);
  const profileRows=[
    ['Resident code',state.resident.residentId || '—'],['Training level',state.resident.level || '—'],
    ['Program dates',`${state.resident.programStart || '—'} to ${state.resident.graduationDate || '—'}`],
    ['Export date',localDate()],['Schema version',`v${SCHEMA_VERSION}`]
  ];
  const content=`<header class="report-cover"><div class="report-kicker">ETHERLOG · RESIDENT PORTFOLIO</div><h1>Learning portfolio summary</h1><p class="report-subtitle">${escapeHTML(state.resident.level || 'Training level not set')} · ${escapeHTML(state.resident.residentId || 'Resident code not set')} · ${escapeHTML(academicYearTag())}</p><p class="report-confidential">PRIVATE EDUCATIONAL RECORD · Store only in an approved private location.</p></header>
    <section class="report-section"><h2>Profile & activity summary</h2>${reportTableHTML(['Field','Value'],profileRows,'profile-table')}<div class="report-metrics">${reportMetricHTML('Clinical cases',counts.cases)}${reportMetricHTML('Care / rotation logs',counts.care)}${reportMetricHTML('Duty shifts',state.dutyShifts.length)}${reportMetricHTML('Milestones',state.milestones.length)}${reportMetricHTML('Evaluations',state.evaluations.length)}${reportMetricHTML('Academic entries',state.academics.length)}</div></section>
    <section class="report-section report-page-break"><h2>Case-line progress</h2><p class="report-note">Counts are portfolio tracking aids—not proof of competence or an official accreditation determination.</p>${reportTableHTML(['Code','Tracked line','Count','Target','Target coverage','Pace screen'],paceRows,'compact')}</section>
    <section class="report-section report-page-break"><h2>Latest formative milestone notes</h2><p class="report-note">For CCC / ILP discussion. Empty sections do not imply lack of competence.</p>${reportTableHTML(['Competency','Domain','Level','Date','Evidence / observation','Next step / gap'],milestoneRows,'wrap')}</section>
    <section class="report-section report-page-break"><h2>Duty-hour snapshot</h2><p class="report-note">Screening aid only. Verify all calculations, applicable policy, and source schedule.</p>${reportTableHTML(['4-week average','Days off / 28','Calls / 28','Short-rest flags','>28-hour shifts','Screen'],[[`${Math.round(duty.average*10)/10} h/week`,duty.daysOff,duty.calls,duty.shortRests,duty.overCap,duty.status.toUpperCase()]],'compact')}</section>
    <section class="report-section report-page-break"><h2>Recent portfolio activity</h2><p class="report-note">Most recent ${activityRows.length} records shown. The JSON backup remains the complete, restorable snapshot.</p>${reportTableHTML(['Date','Type','Rotation / service','Learning record','Site'],activityRows,'wrap')}</section>
    <footer class="report-footer">EtherLog v${APP_VERSION} · Exported ${escapeHTML(snapshot.exportedAt)} · No patient identifiers should be entered or included.</footer>`;
  const filename=residentReportFilename('Portfolio','pdf');
  showLocalReportPreview(filename,content);
}
function openImportChoice(payload, filename) {
  pendingImport={payload,filename};
  const info=`${payload.resident?.residentId || 'Unknown resident'} · ${payload.entries.length} clinical entries · ${payload.dutyShifts.length} shifts · schema v${payload.schemaVersion}`;
  const body=`<div class="modal-subcard"><h3>File preview</h3><p>${escapeHTML(filename)}<br>${escapeHTML(info)}<br>Last snapshot: ${escapeHTML(payload.lastSnapshotAt ? dateTimeLabel(payload.lastSnapshotAt) : 'not supplied')}</p></div><div class="form-notice">${icon('alert',14)} Full restore replaces the current local portfolio. Merge keeps the current profile and deduplicates rows by residentId + entryId, preferring the newest updatedAt.</div><div class="form-actions"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><div class="form-actions-right"><button class="secondary-btn" type="button" data-action="restore-merge">Merge backup</button><button class="danger-btn" type="button" data-action="restore-replace">Full restore</button></div></div>`;
  openModal(modalShell('Restore this JSON backup?', 'Choose merge or full restore', body),'compact');
}
async function readRestoreFile(file) {
  try {
    const raw=JSON.parse(await file.text());
    const payload=normalizeSnapshot(raw,file.name.replace(/\.json$/i,''));
    openImportChoice(payload,file.name);
  } catch(error) { toast(`Could not read backup: ${error.message}`,true); }
}
function mergeRows(current, incoming, defaultId) {
  const map=new Map();
  for(const row of [...normalizeRows(current,defaultId,'row'),...normalizeRows(incoming,defaultId,'row')]){
    const key=`${row.residentId}::${row.entryId}`; const old=map.get(key);
    if(!old || new Date(row.updatedAt || row.createdAt) > new Date(old.updatedAt || old.createdAt)) map.set(key,row);
  }
  return [...map.values()];
}
async function applyRestore(mode) {
  if(!pendingImport) return;
  const payload=pendingImport.payload;
  if(mode==='replace'){
    const previousTheme=state.settings.theme;
    state={schemaVersion:SCHEMA_VERSION,resident:{...makeFreshState().resident,...payload.resident},settings:{...makeFreshState().settings,...payload.settings,theme:payload.settings.theme || previousTheme,targets:{...DEFAULT_TARGETS,...payload.settings.targets},lastExportAt:payload.lastSnapshotAt || payload.exportedAt || null},entries:payload.entries,dutyShifts:payload.dutyShifts,evaluations:payload.evaluations,milestones:payload.milestones,academics:payload.academics};
  } else {
    state.entries=mergeRows(state.entries,payload.entries,getResidentId());
    state.dutyShifts=mergeRows(state.dutyShifts,payload.dutyShifts,getResidentId());
    state.evaluations=mergeRows(state.evaluations,payload.evaluations,getResidentId());
    state.milestones=mergeRows(state.milestones,payload.milestones,getResidentId());
    state.academics=mergeRows(state.academics,payload.academics,getResidentId());
    if(payload.lastSnapshotAt) state.settings.lastExportAt=payload.lastSnapshotAt;
  }
  pendingImport=null; closeModal(); await persist(true); toast(mode==='replace'?'Full restore complete.':'Backup merged and deduplicated.');
}
function exportEvents() {
  const events=state.entries.filter((x)=>x.type==='event');
  const payload={schemaVersion:SCHEMA_VERSION,appVersion:APP_VERSION,exportedAt:isoNow(),resident:{residentId:getResidentId()},events};
  downloadBlob(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),`EtherLog_events_${localDate()}.json`);
  toast(`${events.length} checklist event${events.length===1?'':'s'} exported.`);
}
function exportOneEvent(entryId) {
  const row=state.entries.find((x)=>x.entryId===entryId && x.type==='event'); if(!row)return;
  downloadBlob(new Blob([JSON.stringify({schemaVersion:SCHEMA_VERSION,appVersion:APP_VERSION,event:row},null,2)],{type:'application/json'}),`EtherLog_${slug(row.checklistTitle)}_${localDate()}.json`);
}
function startChecklist(key) {
  const info=CHECKLISTS[key]; if(!info)return;
  const row=setBaseMeta({type:'event',checklistKey:key,checklistTitle:info.title,startedAt:isoNow(),completedAt:null,actions:info.actions.map((label)=>({label,checked:false,at:null}))},'EVENT');
  state.entries.push(row); activeChecklistId=row.entryId;
  renderChecklistModal(row);
  persist(false);
}
function renderChecklistModal(row) {
  const info=CHECKLISTS[row.checklistKey] || {title:row.checklistTitle,subtitle:'Timestamped event'};
  const actionHTML=row.actions.map((action,index)=>`<label class="checklist-action"><input type="checkbox" data-check-event="${escapeHTML(row.entryId)}" data-check-index="${index}" ${action.checked?'checked':''}><span>${escapeHTML(action.label)}</span><time>${action.at ? new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(action.at)) : 'pending'}</time></label>`).join('');
  const body=`<div class="modal-subcard"><h3>Started ${dateTimeLabel(row.startedAt)}</h3><p>${escapeHTML(info.subtitle || '')} · Each action is timestamped locally. No patient identifiers are collected.</p></div><div class="checklist-actions">${actionHTML}</div><div class="form-actions"><span class="card-subtitle">${row.actions.filter((x)=>x.checked).length}/${row.actions.length} prompts checked</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="export-event" data-id="${escapeHTML(row.entryId)}">${icon('download',14)} Export</button><button class="primary-btn" type="button" data-action="finish-checklist" data-id="${escapeHTML(row.entryId)}">${icon('check',14)} Finish event</button></div></div>`;
  openModal(modalShell(info.title,info.subtitle,body),'wide');
}
async function finishChecklist(entryId) {
  const event=state.entries.find((x)=>x.entryId===entryId && x.type==='event'); if(!event)return;
  event.completedAt=isoNow(); event.updatedAt=event.completedAt;
  await persist(false); closeModal(); renderApp(); toast('Checklist event saved with action timestamps.');
}
function updateChecklistAction(input) {
  const event=state.entries.find((x)=>x.entryId===input.dataset.checkEvent && x.type==='event');
  if(!event)return;
  const index=Number(input.dataset.checkIndex); const item=event.actions?.[index]; if(!item)return;
  item.checked=input.checked; item.at=input.checked?isoNow():null; event.updatedAt=isoNow();
  const label=input.closest('.checklist-action'); const time=label?.querySelector('time'); if(time) time.textContent=item.at?new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(item.at)):'pending';
  const count=document.querySelector('.modal-panel .form-actions .card-subtitle'); if(count) count.textContent=`${event.actions.filter((x)=>x.checked).length}/${event.actions.length} prompts checked`;
  persist(false);
}

function makeFeedbackPayload(row) {
  return {schemaVersion:SCHEMA_VERSION,appVersion:APP_VERSION,exportedAt:isoNow(),resident:{residentId:row.residentId},evaluations:[row]};
}
function downloadFeedback(entryId) {
  const row=state.evaluations.find((x)=>x.entryId===entryId); if(!row)return;
  downloadBlob(new Blob([JSON.stringify(makeFeedbackPayload(row),null,2)],{type:'application/json'}),`EtherLog_feedback_${safeFilenameCode(row.residentId)}_${row.date || localDate()}.json`);
}
function downloadLastFeedback() { if(lastFeedbackId) downloadFeedback(lastFeedbackId); }
function residentTrainingFraction(resident) {
  const start=new Date(`${resident.programStart || state.resident.programStart || '2024-07-01'}T00:00:00`);
  const end=new Date(`${resident.graduationDate || state.resident.graduationDate || '2027-06-30'}T23:59:59`);
  if(Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end<=start) return getTrainingFraction();
  return clamp((Date.now()-start.getTime())/(end.getTime()-start.getTime()),0.04,0.98);
}
function sortResidentsByLevel(a,b) {
  const levelA=String(a.level || ''); const levelB=String(b.level || '');
  const numberA=Number(levelA.match(/\d+/)?.[0] || 999); const numberB=Number(levelB.match(/\d+/)?.[0] || 999);
  return numberA-numberB || levelA.localeCompare(levelB) || String(a.residentId).localeCompare(String(b.residentId));
}
function latestMap(rows,keyFn) {
  const out=new Map();
  for(const row of rows){const key=keyFn(row);if(!key)continue;const previous=out.get(key);const time=new Date(row.updatedAt || row.createdAt || row.date || 0).getTime() || 0;const prevTime=previous ? (new Date(previous.updatedAt || previous.createdAt || previous.date || 0).getTime() || 0) : -1;if(!previous || time>prevTime)out.set(key,row);}
  return out;
}
function dutyAlertLabels(metrics) {
  const labels=[];
  if(metrics.average>=75) labels.push(metrics.average>80?'>80 h/week':'75+ h/week');
  if(metrics.daysOff<4) labels.push('<4 days off');
  if(metrics.shortRests) labels.push(`${metrics.shortRests} short rest(s)`);
  if(metrics.overCap) labels.push(`${metrics.overCap} shift(s) >28 h`);
  if(metrics.calls>10) labels.push('>10 calls / 28d');
  return labels.length ? labels.join('; ') : 'No threshold flags detected';
}
function buildPDReportModels() {
  const grouped=new Map();
  for(const row of pdStore.records){if(!grouped.has(row.residentId))grouped.set(row.residentId,[]);grouped.get(row.residentId).push(row);}
  return [...pdStore.residents].sort(sortResidentsByLevel).map((resident)=>{
    const records=grouped.get(resident.residentId) || [];
    const entries=records.filter((row)=>row.collection==='entries');
    const shifts=records.filter((row)=>row.collection==='dutyShifts');
    const milestones=records.filter((row)=>row.collection==='milestones');
    const evaluations=records.filter((row)=>row.collection==='evaluations');
    const counts=computeMinimumCounts(entries);
    const fraction=residentTrainingFraction(resident);
    const lines=MINIMUMS.map((line)=>{const target=getTarget(line.key);const count=counts[line.key]||0;return{...line,count,target,remaining:Math.max(0,target-count),coverage:target?Math.min(1,count/target):0,status:paceLineStatus(count,target,fraction)};});
    const duty=calculateDutyMetrics(shifts);
    return {resident,records,entries,shifts,milestones,evaluations,counts,fraction,lines,duty,dutyAlerts:dutyAlertLabels(duty),snapshotAge:daysBetween(resident.lastSnapshotAt),latestMilestones:latestMap(milestones,(row)=>row.competency),latestEvaluations:latestMap(evaluations,(row)=>row.competency || row.focus)};
  });
}
function buildPDReportSummary(models) {
  const totalLines=models.length*MINIMUMS.length;
  const onPace=models.reduce((sum,model)=>sum+model.lines.filter((line)=>line.count>=line.target*model.fraction).length,0);
  const coverage=models.reduce((sum,model)=>sum+model.lines.reduce((n,line)=>n+line.coverage,0),0);
  return {totalLines,onPace,coveragePercent:totalLines?Math.round(coverage/totalLines*100):0,dutyAlerts:models.filter((model)=>model.duty.status!=='good' || model.dutyAlerts!=='No threshold flags detected').length,staleSnapshots:models.filter((model)=>model.snapshotAge!==null && model.snapshotAge>=30).length};
}
function downloadPDCSV(rows,kind) {
  const csv='\uFEFF'+rows.map((row)=>row.map(splitCSVValue).join(',')).join('\r\n');
  downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}),pdReportFilename(kind,'csv'));
}
function exportCohortCSV(ccc = false) {
  if(!pdStore.residents.length){toast('Load or drop a cohort first.',true);return;}
  const models=buildPDReportModels();
  if(ccc){
    const rows=[['residentId','trainingLevel','categoryKey','category','count','target','remaining','targetCoveragePercent','paceStatus','expectedPaceFraction','lastSnapshotAt','duty4WeekAverageHours','dutyDaysOff','dutyCalls','dutyAlert','competency','milestoneLevel','milestoneDate','gapOrEvidence']];
    for(const model of models){
      for(const line of model.lines){rows.push([model.resident.residentId,model.resident.level || '',line.key,line.label,line.count,line.target,line.remaining,Math.round(line.coverage*100),line.status,Math.round(model.fraction*100),model.resident.lastSnapshotAt || '',Math.round(model.duty.average*10)/10,model.duty.daysOff,model.duty.calls,model.dutyAlerts,'','','','']);}
      for(const [competency,row] of model.latestMilestones){rows.push([model.resident.residentId,model.resident.level || '',`MILESTONE-${competency}`,`${competency} · Milestones 2.0`,safeNumber(row.level),5,Math.max(0,5-safeNumber(row.level)),Math.round(safeNumber(row.level)/5*100),'Formative','',model.resident.lastSnapshotAt || '',Math.round(model.duty.average*10)/10,model.duty.daysOff,model.duty.calls,model.dutyAlerts,competency,row.level || '',row.date || '',row.gap || row.evidence || '']);}
    }
    downloadPDCSV(rows,'CCC');
    toast('CCC / ILP report CSV downloaded. Verify confidentiality before sharing.');
    return;
  }
  const rows=[['residentId','trainingLevel','lastSnapshotAt','snapshotAgeDays','uniqueRecords','minimumsOnPace','minimumsTracked','targetCoveragePercent','expectedPacePercent','duty4WeekAverageHours','daysOff28','calls28','shortRestFlags','shiftsOver28Hours','dutyStatus','dutyAlerts']];
  for(const model of models){rows.push([model.resident.residentId,model.resident.level || '',model.resident.lastSnapshotAt || '',model.snapshotAge ?? '',model.records.length,model.lines.filter((line)=>line.count>=line.target*model.fraction).length,MINIMUMS.length,Math.round(model.lines.reduce((sum,line)=>sum+line.coverage,0)/MINIMUMS.length*100),Math.round(model.fraction*100),Math.round(model.duty.average*10)/10,model.duty.daysOff,model.duty.calls,model.duty.shortRests,model.duty.overCap,model.duty.status,model.dutyAlerts]);}
  downloadPDCSV(rows,'Cohort');
  toast('Cohort summary CSV downloaded.');
}
function addWorkbookSheet(XLSX,workbook,name,rows,widths,filter=true) {
  const sheet=XLSX.utils.aoa_to_sheet(rows);
  if(widths)sheet['!cols']=widths.map((wch)=>({wch}));
  if(filter && rows.length>1 && rows[0].length){sheet['!autofilter']={ref:`A1:${XLSX.utils.encode_col(rows[0].length-1)}${rows.length}`};}
  XLSX.utils.book_append_sheet(workbook,sheet,name);
}
function exportPDCohortWorkbook() {
  if(!pdStore.residents.length){toast('Load or drop a cohort first.',true);return;}
  const XLSX=window.XLSX;
  if(!XLSX?.utils?.aoa_to_sheet || !XLSX.writeFile){toast('Offline Excel exporter is not available. Reload the app and try again.',true);return;}
  try{
    const models=buildPDReportModels();const summary=buildPDReportSummary(models);const year=academicYearTag();
    const workbook=XLSX.utils.book_new();
    const overview=[
      ['EtherLog Program Director cohort report'],['Academic year',year],['Generated on',new Date().toLocaleString()],['Training levels included',[...new Set(models.map((m)=>m.resident.level || 'Not supplied'))].join(', ')],
      ['Unique residents',models.length],['Snapshot files loaded',pdStore.sourceNames.length],['Deduplicated records',pdStore.records.length],['Duplicate rows collapsed',pdStore.duplicateCount],
      ['Minimum lines at / above point-in-time pace',`${summary.onPace} / ${summary.totalLines}`],['Mean coverage of final targets',`${summary.coveragePercent}%`],['Residents with duty review flags',summary.dutyAlerts],['Snapshots at least 30 days old',summary.staleSnapshots],
      ['Synthetic sample data',pdStore.synthetic?'YES — sample cohort only':'No synthetic sample flag'],
      ['Interpretation','Minimum counts and automated duty screens are review aids, not proof of competence or official policy determinations.'],
      ['Privacy','Contains pseudonymous resident portfolio and formative assessment data. Save only in the approved PD-restricted location.'],
      ['Data scope','Summary workbook only; original JSON snapshots remain the full restorable source records. Voice audio is not embedded in this workbook.']
    ];
    addWorkbookSheet(XLSX,workbook,'Overview',overview,[42,72],false);
    const cohort=[['Resident code','Training level','Last snapshot','Snapshot age (days)','Unique records','Minimum lines at pace','Lines tracked','Target coverage %','Expected pace %','4-week duty avg (h/wk)','Days off / 28','Calls / 28','Short rests','Shifts >28h','Duty status','Duty flags']];
    const lines=[['Resident code','Training level','Line code','Tracked line','Group','Count','Target','Remaining','Final target coverage %','Expected pace %','Pace screen']];
    const ccc=[['Resident code','Training level','Competency','Latest milestone date','Latest milestone level','Observed evidence','Next step / ILP gap','Latest evaluation date','Evaluation type','Entrustability / 5','Assessor initials','Feedback text','Audio note in source JSON']];
    const dutyRows=[['Resident code','Training level','Snapshot date','Duty shifts imported','4-week average (h/wk)','Days off / 28','Calls / 28','Short rest flags','Shifts >28h','Duty status','Flags / review prompts']];
    for(const model of models){
      const {resident,duty}=model;
      cohort.push([resident.residentId,resident.level || '',resident.lastSnapshotAt || '',model.snapshotAge ?? '',model.records.length,model.lines.filter((line)=>line.count>=line.target*model.fraction).length,MINIMUMS.length,Math.round(model.lines.reduce((sum,line)=>sum+line.coverage,0)/MINIMUMS.length*100),Math.round(model.fraction*100),Math.round(duty.average*10)/10,duty.daysOff,duty.calls,duty.shortRests,duty.overCap,duty.status,model.dutyAlerts]);
      for(const line of model.lines)lines.push([resident.residentId,resident.level || '',line.code,line.label,line.group==='nested'?'Nested subminimum':'Core line',line.count,line.target,line.remaining,Math.round(line.coverage*100),Math.round(model.fraction*100),line.status]);
      for(const competency of COMPETENCIES){
        const mile=model.latestMilestones.get(competency.key);const evaluation=model.latestEvaluations.get(competency.key);
        if(!mile && !evaluation)continue;
        ccc.push([resident.residentId,resident.level || '',`${competency.key} · ${competency.short}`,mile?.date || '',mile?.level || '',mile?.evidence || '',mile?.gap || '',evaluation?.date || '',evaluation?.evaluationType || 'Consultant / 360 feedback',evaluation?.entrustability || '',evaluation?.consultantInitials || '',evaluation?.feedbackText || '',evaluation?.voiceNoteDataUrl?'Attached to source JSON; not embedded':'']);
      }
      dutyRows.push([resident.residentId,resident.level || '',resident.lastSnapshotAt || '',model.shifts.length,Math.round(duty.average*10)/10,duty.daysOff,duty.calls,duty.shortRests,duty.overCap,duty.status,model.dutyAlerts]);
    }
    addWorkbookSheet(XLSX,workbook,'Cohort',cohort,[18,16,22,18,14,20,14,18,16,21,14,12,12,12,14,35]);
    addWorkbookSheet(XLSX,workbook,'ACGME-I Lines',lines,[18,16,12,42,22,12,12,12,22,18,16]);
    addWorkbookSheet(XLSX,workbook,'CCC-ILP',ccc,[18,16,32,18,16,46,46,18,29,16,18,60,38]);
    addWorkbookSheet(XLSX,workbook,'Duty Alerts',dutyRows,[18,16,22,18,22,14,12,14,14,14,42]);
    workbook.Props={Title:`EtherLog PD Cohort ${year}`,Subject:'Local cohort summary and CCC / ILP report',Author:'EtherLog'};
    XLSX.writeFile(workbook,pdReportFilename('Cohort', 'xlsx'),{bookType:'xlsx',compression:true});
    toast('Excel workbook downloaded. Store it in the PD-restricted OneDrive folder.');
  }catch(error){console.error(error);toast(`Could not create the Excel workbook: ${error.message || 'unexpected error'}`,true);}
}
function buildPDPrintReport() {
  const models=buildPDReportModels();const summary=buildPDReportSummary(models);
  const core=MINIMUMS.filter((line)=>line.group==='core');const nested=MINIMUMS.filter((line)=>line.group==='nested');
  const overviewRows=[
    ['Unique residents',models.length],['Snapshot files loaded',pdStore.sourceNames.length],['Deduplicated records',pdStore.records.length],['Duplicate rows collapsed',pdStore.duplicateCount],
    ['Minimum lines at / above point-in-time pace',`${summary.onPace} / ${summary.totalLines}`],['Mean final-target coverage',`${summary.coveragePercent}%`],['Duty reviews flagged',summary.dutyAlerts],['Snapshots ≥30 days old',summary.staleSnapshots]
  ];
  const cohortRows=models.map((model)=>[model.resident.residentId,model.resident.level || 'Not supplied',model.resident.lastSnapshotAt ? `${model.resident.lastSnapshotAt.slice(0,10)} (${model.snapshotAge ?? '?'}d)`:'Unknown',model.records.length,`${model.lines.filter((line)=>line.count>=line.target*model.fraction).length}/${MINIMUMS.length}`,`${Math.round(model.lines.reduce((sum,line)=>sum+line.coverage,0)/MINIMUMS.length*100)}%`,`${Math.round(model.duty.average*10)/10}`,model.duty.daysOff,model.duty.calls,model.dutyAlerts]);
  const lineRowsFor=(lineSet)=>models.map((model)=>[model.resident.residentId,model.resident.level || '',...lineSet.map((line)=>`${model.counts[line.key] || 0}/${getTarget(line.key)}`)]);
  const cccRows=[];const dutyRows=[];
  for(const model of models){
    for(const competency of COMPETENCIES){const mile=model.latestMilestones.get(competency.key);const evaluation=model.latestEvaluations.get(competency.key);if(!mile && !evaluation)continue;cccRows.push([model.resident.residentId,model.resident.level || '',competency.key,mile?.level || '',mile?.date || '',mile?.evidence || '',mile?.gap || '',evaluation?.date || '',evaluation?.entrustability || '',evaluation?.consultantInitials || '',evaluation?.feedbackText || (evaluation?.voiceNoteDataUrl?'Audio note attached in source JSON':'')]);}
    dutyRows.push([model.resident.residentId,model.resident.level || '',Math.round(model.duty.average*10)/10,model.duty.daysOff,model.duty.calls,model.duty.shortRests,model.duty.overCap,model.duty.status.toUpperCase(),model.dutyAlerts]);
  }
  const levels=[...new Set(models.map((model)=>model.resident.level || 'Not supplied'))].join(', ');
  const syntheticNote=pdStore.synthetic?'<div class="report-warning"><strong>SYNTHETIC SAMPLE COHORT</strong> — demonstration records only; do not use for resident decisions.</div>':'';
  const importNote=pdStore.warnings.length?`<section class="report-section"><h2>Import notes</h2><p>${pdStore.warnings.map(escapeHTML).join('<br>')}</p></section>`:'';
  return `<header class="report-cover"><div class="report-kicker">ETHERLOG · PROGRAM DIRECTOR</div><h1>Cohort review report</h1><p class="report-subtitle">${escapeHTML(academicYearTag())} · Training levels: ${escapeHTML(levels || '—')} · Generated ${escapeHTML(new Date().toLocaleString())}</p><p class="report-confidential">PRIVATE EDUCATIONAL RECORD · Keep in the PD-restricted location.</p>${syntheticNote}</header>
    <section class="report-section"><h2>Executive overview</h2><div class="report-metrics">${overviewRows.map(([label,value])=>reportMetricHTML(label,value)).join('')}</div>${reportTableHTML(['Resident code','Level','Latest snapshot','Unique records','Lines at pace','Target coverage','4-week avg h/wk','Days off / 28','Calls / 28','Duty review'],cohortRows,'compact')}<p class="report-note">Pace and duty-hour indicators are screening aids. ACGME-I case minima are not proof of competence and do not replace official policy or CCC judgment.</p></section>
    <section class="report-section report-page-break"><h2>Core ACGME-I tracked lines</h2><p class="report-note">Cells show count / current starter target. Residents are sorted by training level and pseudonymous code.</p>${reportTableHTML(['Resident code','Level',...core.map((line)=>`${line.code} ${line.label}`)],lineRowsFor(core),'compact heatmap-table')}</section>
    <section class="report-section report-page-break"><h2>Nested subminimums</h2><p class="report-note">Nested lines are tracked separately; confirm current official requirements and program interpretation.</p>${reportTableHTML(['Resident code','Level',...nested.map((line)=>`${line.code} ${line.label}`)],lineRowsFor(nested),'compact')}</section>
    <section class="report-section report-page-break"><h2>CCC / ILP formative notes</h2><p class="report-note">Latest available competency evidence and assessment notes. Assessor initials are not a verified signature.</p>${reportTableHTML(['Resident code','Level','Competency','Level','Date','Evidence','Next step / gap','Eval date','Entrustability','Assessor initials','Feedback'],cccRows,'compact wrap')}</section>
    <section class="report-section report-page-break"><h2>Duty-hour review</h2><p class="report-note">Calculated from uploaded shifts only. Missing or incomplete shift logs may appear as zero hours; verify against approved schedules and local rules.</p>${reportTableHTML(['Resident code','Level','4-week avg h/wk','Days off / 28','Calls / 28','Short rests','Shifts >28h','Screen','Review prompts'],dutyRows,'compact')}</section>
    ${importNote}<footer class="report-footer">EtherLog v${APP_VERSION} · Summary only; original resident JSON snapshots remain the full source record. Exported ${escapeHTML(localDate())}.</footer>`;
}
function exportPDCohortPDF() {
  if(!pdStore.residents.length){toast('Load or drop a cohort first.',true);return;}
  const filename=pdReportFilename('Cohort','pdf');
  showLocalReportPreview(filename,buildPDPrintReport());
}

function renderQRSVG(text) {
  if (typeof window.qrcode !== 'function') throw new Error('Local QR encoder did not load.');
  const qr = window.qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true, alt: { text: 'Consultant micro-evaluation link QR code' } });
}

function showRecordDetails(entryId) {
  const row=[...state.entries,...state.dutyShifts,...state.milestones,...state.evaluations,...state.academics].find((x)=>x.entryId===entryId);
  if(!row)return;
  const title=row.procedure || row.title || row.checklistTitle || row.rotationName || (row.type==='shift'?row.kind:'Clinical record');
  const pairs=Object.entries(row).filter(([key,value])=>!['entryId','residentId','createdAt','updatedAt','isDemo','phases','lines','flags','blocks','modifiers','actions'].includes(key) && value!=='' && value!==null && typeof value!=='object');
  const detail=pairs.map(([key,value])=>`<div class="duty-rule-row"><div class="duty-rule-copy"><strong>${escapeHTML(titleCase(key.replace(/([A-Z])/g,' $1')))}</strong><span>${escapeHTML(value)}</span></div></div>`).join('');
  const counts=[...getCreditKeys(row)].map((key)=>MINIMUMS.find((x)=>x.key===key)?.label).filter(Boolean);
  const body=`<div class="chip-row"><span class="badge teal">${escapeHTML(row.type || 'record')}</span>${row.isDemo?'<span class="badge violet">Synthetic demo</span>':''}</div><div class="modal-subcard"><h3>${escapeHTML(title)}</h3><p>${escapeHTML(row.site || '')} ${row.date ? `· ${dateLabel(row.date,{year:true})}` : ''} · ${escapeHTML(row.residentId || '')}</p></div>${counts.length?`<div class="modal-subcard"><h3>Minimum-line credits</h3><p>${counts.map(escapeHTML).join(' · ')}</p></div>`:''}<div class="duty-rule-list">${detail}</div>${row.type==='case' && row.phases ? `<div class="modal-subcard"><h3>Phase timestamps</h3><p>${Object.entries(row.phases).map(([k,v])=>`${escapeHTML(titleCase(k))}: ${dateTimeLabel(v)}`).join('<br>') || 'No phase stamps'}</p></div>`:''}<div class="form-actions"><span class="card-subtitle">Local record · ID ${escapeHTML(row.entryId)}</span><button class="quiet-btn" type="button" data-action="close-modal">Close</button></div>`;
  openModal(modalShell('Record details','De-identified local portfolio entry',body),'wide');
}
function openMoreMenu() {
  const body=`<div class="grid grid-2">${NAV_ITEMS.map(([route,label,glyph])=>`<button class="care-type-card" type="button" data-route="${route}"><span class="care-type-icon" style="--accent:var(--teal);--accent-soft:var(--teal-soft)">${icon(glyph,16)}</span><span><strong>${escapeHTML(label)}</strong><small>Open workspace</small></span></button>`).join('')}<button class="care-type-card" type="button" data-route="pd"><span class="care-type-icon" style="--accent:var(--violet);--accent-soft:var(--violet-soft)">${icon('pd',16)}</span><span><strong>Program Director</strong><small>Browser-only cohort</small></span></button></div><div class="form-actions"><span class="card-subtitle">Tap a module</span><button class="quiet-btn" type="button" data-action="close-modal">Close</button></div>`;
  openModal(modalShell('All workspace modules','Choose a screen',body),'compact');
}
function toast(message, error = false) {
  const stack=document.getElementById('toast-stack');
  if(!stack){console[error?'warn':'log'](message);return;}
  const item=document.createElement('div');item.className=`toast ${error?'error':''}`;item.innerHTML=`${icon(error?'alert':'check',15)}<span>${escapeHTML(message)}</span>`;stack.appendChild(item);
  setTimeout(()=>item.remove(),4200);
}
async function toggleTheme() {
  state.settings.theme=state.settings.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=state.settings.theme;
  renderApp(); await persist(false);
}
async function copyEvaluationLink() {
  const input=document.getElementById('eval-link'); if(!input)return;
  try{await navigator.clipboard.writeText(input.value);toast('Evaluation link copied.');}
  catch{input.select();document.execCommand('copy');toast('Evaluation link copied.');}
}
async function startVoiceRecording() {
  if (activeMediaRecorder?.state === 'recording') { stopVoiceRecording(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Local audio recording is not supported in this browser. Text feedback is still available.',true); return; }
  const button=document.querySelector('[data-action="record-voice-feedback"]');
  const status=document.getElementById('voice-record-status');
  try {
    activeVoiceStream=await navigator.mediaDevices.getUserMedia({audio:true});
    voiceChunks=[];
    activeMediaRecorder=new MediaRecorder(activeVoiceStream);
    activeMediaRecorder.ondataavailable=(event)=>{if(event.data?.size)voiceChunks.push(event.data);};
    activeMediaRecorder.onstop=()=>{
      clearTimeout(voiceTimeout);voiceTimeout=null;
      activeVoiceStream?.getTracks().forEach((track)=>track.stop());activeVoiceStream=null;
      const blob=new Blob(voiceChunks,{type:activeMediaRecorder?.mimeType || 'audio/webm'});
      if(blob.size>2*1024*1024){toast('Voice note exceeds the 2 MB limit. Record a shorter note.',true);if(status)status.textContent='Audio too large; no voice note was attached.';activeMediaRecorder=null;return;}
      if(status)status.textContent='Preparing local voice note…';
      const reader=new FileReader();
      reader.onload=()=>{
        const dataInput=document.querySelector('#feedback-form [name="voiceData"]');
        const mimeInput=document.querySelector('#feedback-form [name="voiceMimeType"]');
        if(dataInput)dataInput.value=String(reader.result || '');
        if(mimeInput)mimeInput.value=blob.type || 'audio/webm';
        const player=document.getElementById('voice-preview');
        if(voiceObjectURL)URL.revokeObjectURL(voiceObjectURL);
        voiceObjectURL=URL.createObjectURL(blob);
        if(player){player.src=voiceObjectURL;player.style.display='block';}
        const seconds=Math.max(1,Math.round((Date.now()-voiceStartedAt)/1000));
        if(status)status.textContent=`Voice note ready · ${Math.min(20,seconds)} sec · ${Math.round(blob.size/1024)} KB · local only`;
        if(button){button.dataset.action='record-voice-feedback';button.innerHTML=`${icon('mic',14)} Record again`;}
        toast('Voice note recorded locally. Preview it before saving.');
      };
      reader.onerror=()=>toast('Could not read the voice note. Text feedback remains available.',true);
      reader.readAsDataURL(blob);activeMediaRecorder=null;voiceChunks=[];
    };
    activeMediaRecorder.start();
    voiceStartedAt=Date.now();
    if(button){button.dataset.action='stop-voice-feedback';button.innerHTML=`${icon('x',14)} Stop recording`;}
    if(status)status.textContent='Recording… maximum 20 seconds. Audio stays on this device.';
    toast('Recording locally…');
    voiceTimeout=setTimeout(stopVoiceRecording,20000);
  } catch(error) {
    activeVoiceStream?.getTracks().forEach((track)=>track.stop());activeVoiceStream=null;activeMediaRecorder=null;
    toast('Microphone permission was not granted or recording is unavailable. Text feedback still works.',true);
    if(status)status.textContent='No audio attached.';
  }
}
function stopVoiceRecording() {
  clearTimeout(voiceTimeout);voiceTimeout=null;
  if(activeMediaRecorder?.state==='recording')activeMediaRecorder.stop();
}

async function installApp() {
  if(!installPromptEvent)return;
  installPromptEvent.prompt();
  try{await installPromptEvent.userChoice;}catch{}
  installPromptEvent=null;renderApp();
}
function updateAppNow() {
  if(swRegistration?.waiting){swRegistration.waiting.postMessage({type:'SKIP_WAITING'});return;}
  if(navigator.serviceWorker?.controller)navigator.serviceWorker.controller.postMessage({type:'SKIP_WAITING'});
}
function registerServiceWorker() {
  if(!('serviceWorker' in navigator))return;
  navigator.serviceWorker.register(`${APP_BASE}sw.js`,{scope:APP_BASE}).then((reg)=>{
    swRegistration=reg;
    if(reg.waiting && navigator.serviceWorker.controller){swWaiting=true;const b=document.getElementById('update-banner');if(b)b.classList.add('is-visible');}
    reg.addEventListener('updatefound',()=>{
      const installing=reg.installing;if(!installing)return;
      installing.addEventListener('statechange',()=>{
        if(installing.state==='installed' && navigator.serviceWorker.controller){swWaiting=true;const b=document.getElementById('update-banner');if(b)b.classList.add('is-visible');}
      });
    });
  }).catch((error)=>console.warn('Service worker registration failed',error));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(swWaiting)location.reload();});
}

function handleClick(event) {
  const routeButton=event.target.closest('[data-route]');
  if(routeButton){event.preventDefault();navigate(routeButton.dataset.route);return;}
  const filter=event.target.closest('[data-case-filter]');
  if(filter){caseFilter=filter.dataset.caseFilter;renderApp();return;}
  const actionEl=event.target.closest('[data-action]');
  if(!actionEl)return;
  event.preventDefault();
  const action=actionEl.dataset.action;
  switch(action){
    case 'toggle-theme': toggleTheme(); break;
    case 'toggle-sample': toggleSampleData(); break;
    case 'open-case': openCaseModal(); break;
    case 'quick-log': openCaseModal(); break;
    case 'clone-last': {const last=sortNewest(getCaseRows())[0];if(last)openCaseModal(last,true);else toast('No previous case to clone.',true);break;}
    case 'apply-case-preset': applyCasePreset(actionEl.dataset.preset); break;
    case 'mark-phase': markCasePhase(actionEl.dataset.phase); break;
    case 'theatre-import': openTheatreImportModal(); break;
    case 'preview-theatre': updateTheatrePreview(); break;
    case 'open-care': openCareModal(actionEl.dataset.kind || 'preop'); break;
    case 'select-care': selectedCareId=actionEl.dataset.id; renderApp(); break;
    case 'open-duty': openDutyModal(); break;
    case 'open-swap': openSwapModal(); break;
    case 'open-milestone': openMilestoneModal(); break;
    case 'open-360': open360Modal(); break;
    case 'qr-evaluation': openQRModal(); break;
    case 'open-academic': openAcademicModal(actionEl.dataset.kind || 'cpd'); break;
    case 'open-profile': openProfileModal(); break;
    case 'open-targets': openTargetsModal(); break;
    case 'reset-targets': {document.querySelectorAll('#targets-form input[type="number"]').forEach((input)=>input.value=DEFAULT_TARGETS[input.name]);break;}
    case 'open-checklist': startChecklist(actionEl.dataset.checklist || 'airway'); break;
    case 'finish-checklist': finishChecklist(actionEl.dataset.id); break;
    case 'show-record': showRecordDetails(actionEl.dataset.id); break;
    case 'close-modal': closeModal(); break;
    case 'more-menu': openMoreMenu(); break;
    case 'clinical-tab': setClinicalToolTab(actionEl.dataset.tab || 'risk'); renderApp(); break;
    case 'clear-clinical-session': clearClinicalToolSession(); renderApp(); toast('In-memory calculator inputs cleared.'); break;
    case 'export-json': exportJSON(); break;
    case 'export-csv': exportCSV(); break;
    case 'print-summary': exportPrintSummary(); break;
    case 'print-local-report': printLocalReport(); break;
    case 'close-local-report': closeLocalReportPreview(); break;
    case 'copy-eval-link': copyEvaluationLink(); break;
    case 'record-voice-feedback': startVoiceRecording(); break;
    case 'stop-voice-feedback': stopVoiceRecording(); break;
    case 'download-feedback': downloadFeedback(actionEl.dataset.id); break;
    case 'download-last-feedback': downloadLastFeedback(); break;
    case 'load-sample-cohort': loadSampleCohort(); break;
    case 'clear-cohort': pdStore={snapshots:[],residents:[],records:[],duplicateCount:0,warnings:[],sourceNames:[],synthetic:false}; renderApp(); break;
    case 'export-cohort': exportCohortCSV(false); break;
    case 'export-ccc': exportCohortCSV(true); break;
    case 'export-pd-workbook': exportPDCohortWorkbook(); break;
    case 'export-pd-pdf': exportPDCohortPDF(); break;
    case 'restore-merge': applyRestore('merge'); break;
    case 'restore-replace': applyRestore('replace'); break;
    case 'export-events': exportEvents(); break;
    case 'export-event': exportOneEvent(actionEl.dataset.id); break;
    case 'update-app': updateAppNow(); break;
    case 'install-app': installApp(); break;
  }
}
function handleSubmit(event) {
  const clinicalForm=event.target.closest('form[data-clinical-tool]');
  if(clinicalForm){event.preventDefault();handleClinicalToolChange(clinicalForm);return;}
  const form=event.target.closest('form[data-form]'); if(!form)return;
  event.preventDefault();
  switch(form.dataset.form){
    case 'case': saveCaseForm(form); break;
    case 'theatre': saveTheatreForm(form); break;
    case 'care': saveCareForm(form); break;
    case 'duty': saveDutyForm(form); break;
    case 'swap': checkSwapForm(form); break;
    case 'milestone': saveMilestoneForm(form); break;
    case 'rotation-eval': saveRotationEvaluation(form); break;
    case 'academic': saveAcademicForm(form); break;
    case 'profile': saveProfileForm(form); break;
    case 'targets': saveTargetsForm(form); break;
    case 'feedback': saveFeedbackForm(form); break;
  }
}
async function handleChange(event) {
  const target=event.target;
  const clinicalForm=target.closest('form[data-clinical-tool]');
  if(clinicalForm){handleClinicalToolChange(clinicalForm);return;}
  if(target.matches('[data-check-event]')){updateChecklistAction(target);return;}
  if(target.id==='restore-json'){
    const file=target.files?.[0]; if(file) await readRestoreFile(file); target.value=''; return;
  }
  if(target.id==='pd-files'){
    const files=[...(target.files || [])]; target.value=''; if(files.length)await loadPDCohort(files); return;
  }
}
function handleInput(event) {
  const target=event.target;
  const clinicalForm=target.closest('form[data-clinical-tool]');
  if(clinicalForm){handleClinicalToolChange(clinicalForm);return;}
  if(target.id==='case-search'){caseSearch=target.value;applyCaseSearch();return;}
  if(target.id==='theatre-paste'){updateTheatrePreview();return;}
}
function handleDragOver(event) {
  const zone=event.target.closest('#pd-dropzone'); if(!zone)return;
  event.preventDefault(); zone.classList.add('is-dragover');
}
function handleDragLeave(event) {
  const zone=event.target.closest('#pd-dropzone'); if(!zone)return;
  if(!zone.contains(event.relatedTarget))zone.classList.remove('is-dragover');
}
async function handleDrop(event) {
  const zone=event.target.closest('#pd-dropzone'); if(!zone)return;
  event.preventDefault();zone.classList.remove('is-dragover');
  const files=[...(event.dataTransfer?.files || [])].filter((f)=>/\.json$/i.test(f.name) || f.type==='application/json');
  if(files.length)await loadPDCohort(files); else toast('Drop one or more .json snapshot files.',true);
}

document.addEventListener('click',handleClick);
document.addEventListener('submit',handleSubmit);
document.addEventListener('change',handleChange);
document.addEventListener('input',handleInput);
document.addEventListener('dragover',handleDragOver);
document.addEventListener('dragleave',handleDragLeave);
document.addEventListener('drop',handleDrop);
document.addEventListener('click',(event)=>{const scrim=event.target.classList?.contains('modal-scrim')?event.target:null;if(scrim)closeModal();});
document.addEventListener('keydown',(event)=>{
  if(event.key==='Escape' && document.querySelector('.modal-scrim')){closeModal();return;}
  const activeTab=event.target.closest?.('[role="tab"][data-action="clinical-tab"]');
  if(!activeTab || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const tabs=[...document.querySelectorAll('[role="tab"][data-action="clinical-tab"]')];
  const current=tabs.indexOf(activeTab);if(current<0 || !tabs.length)return;
  event.preventDefault();
  const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(current+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
  const tabKey=tabs[next].dataset.tab || 'risk';
  setClinicalToolTab(tabKey);renderApp();
  document.getElementById(`clinical-tab-${tabKey}`)?.focus({preventScroll:true});
});
window.addEventListener('popstate',()=>{closeModal();renderApp();});
window.addEventListener('hashchange',()=>{closeModal();renderApp();});
window.addEventListener('beforeinstallprompt',(event)=>{event.preventDefault();installPromptEvent=event;renderApp();});
window.addEventListener('appinstalled',()=>{installPromptEvent=null;renderApp();toast('EtherLog installed on this device.');});

boot();

function open360Modal() {
  const body=`<form id="rotation-eval-form" data-form="rotation-eval" autocomplete="off"><div class="form-grid">
    ${selectField('Rotation','rotation',ROTATIONS,'General OR',{required:true})}
    ${selectField('Feedback source','perspective',['Nurse / allied health','Peer resident','Consultant','Self-reflection','Multidisciplinary team'],'Multidisciplinary team')}
    ${selectField('Core competency','competency',COMPETENCIES.map((c)=>[c.key,`${c.key} · ${c.name}`]),'ICS',{required:true})}
    ${selectField('Milestone level','level',[['1','Level 1'],['2','Level 2'],['3','Level 3'],['4','Level 4'],['5','Level 5']],'2',{required:true})}
    ${field('Date','date',localDate(),'date',{required:true})}${field('Evaluator initials','assessorInitials','','text',{placeholder:'Initials only'})}
    ${textareaField('Observed strengths','strengths','',{full:true,rows:3,placeholder:'Concrete observed behaviors · de-identified'})}
    ${textareaField('Development point / ILP gap','gap','',{full:true,rows:3,placeholder:'Specific next step or support needed'})}
    <div class="form-field full"><div class="form-notice">${icon('shield',14)} Saved locally as a 360° evaluation and formative milestone. Do not enter patient or staff full names.</div></div>
  </div><div class="form-actions"><span class="card-subtitle">Maps to a competency + Milestones 2.0 level</span><div class="form-actions-right"><button class="quiet-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">${icon('check',15)} Save 360° feedback</button></div></div></form>`;
  openModal(modalShell('Rotation / 360° evaluation','Multi-source feedback · competency mapped',body),'wide');
}
function saveRotationEvaluation(form) {
  if(!validateFormText(form))return;
  const fd=readFormObject(form);const now=isoNow();const level=Number(fd.level||1);
  const evaluation=setBaseMeta({date:fd.date||localDate(),rotation:fd.rotation||'',evaluationType:'Rotation / 360° feedback',perspective:fd.perspective||'',competency:fd.competency||'',level,entrustability:level,consultantInitials:fd.assessorInitials||'',feedbackText:fd.strengths||'',gap:fd.gap||'',createdAt:now,updatedAt:now},'360');
  const milestone=setBaseMeta({date:fd.date||localDate(),rotation:fd.rotation||'',competency:fd.competency||'',level,evidence:fd.strengths||'',gap:fd.gap||'',source:'rotation / 360° evaluation',createdAt:now,updatedAt:now},'MILE');
  state.evaluations.push(evaluation);state.milestones.push(milestone);closeModal();persist(true).then(()=>toast('Rotation / 360° feedback and milestone gap saved.'));
}
