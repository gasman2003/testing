/*
 * EtherLog clinical-tool session state.
 *
 * This module is intentionally memory-only. Do not add IndexedDB, localStorage,
 * cookies, network requests, analytics, backups, or imports from resident data.
 * Reloading / closing the page clears every draft automatically.
 */
function clone(value) {
  if (typeof globalThis.structuredClone === 'function') return globalThis.structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

export const companionSessionStore = {
  activeToolTab: 'risk',
  clinicalDrafts: Object.create(null)
};

export function setClinicalToolTab(tab) {
  companionSessionStore.activeToolTab = String(tab || 'risk');
}

export function saveClinicalToolDraft(toolId, draft) {
  if (!toolId || !draft || typeof draft !== 'object' || Array.isArray(draft)) return;
  companionSessionStore.clinicalDrafts[String(toolId)] = clone(draft);
}

export function getClinicalToolDraft(toolId) {
  const draft = companionSessionStore.clinicalDrafts[String(toolId)];
  return draft ? clone(draft) : null;
}

export function clearClinicalToolSession() {
  companionSessionStore.activeToolTab = 'risk';
  companionSessionStore.clinicalDrafts = Object.create(null);
}
