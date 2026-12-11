# Changelog

## 1.3.0 — 2026-12-10

- Added the offline bedside-toolkit layer with six keyboard-accessible tabs, calculator forms, cited references, and persistent draft warnings.
- Added cited draft risk helpers (SORT 2014, P-POSSUM, ARISCAT, RCRI, Apfel, and bariatric-only OS-MRS), Child–Pugh, adult OPTN MELD 3.0, legacy MELD-Na, and component-based GCS. Caprini, STOP-Bang, and CFS remain link-only / authorized-score entry pending permission review.
- Added pediatric airway/maintenance arithmetic, 2025 AHA/AAP PALS dose-volume references, RCUK 2021 IM anaphylaxis age bands, concentration conversion, infusion-rate arithmetic, local-anesthetic mixed-agent screening, opioid/PCA arithmetic, medication-note scaffolding, and qualitative ROTEM/TEG prompts.
- Restricted pediatric ETT age-formula estimates to ages 2–10 and clarified preparation of adjacent sizes / manufacturer variation. Calculator drafts and selected tabs use a memory-only session store; they are excluded from resident records and exports.
- Expanded the crisis aid set to 11 timestamped checklists and added recent-event display. Crisis event logs are separate resident-workspace records and remain distinct from calculator drafts.
- Added input validation and clinical-tool tests for calculations, citations/licensing gates, checklist IDs, memory-only drafts, and UI restoration. Updated app and service-worker shell to v1.3.0.
- Clinical tools remain educational drafts, are not HMC-approved, and have not undergone clinical review or local protocol validation.

## 1.2.0 — 2026-12-10

- Added the static clinical-reference companion: 56 educational draft monographs across 14 on-demand domains, offline MiniSearch, domain browsing, and article/source views.
- Added persistent educational-use and clinical/HMC-validation warnings. Reference content remains outside resident and PD exports.
- Reconciled known citation metadata for SSC 2026, AKI/AKD draft status, valvular guidance and correction, SGLT2/GLP-1 consensus differences, ECMO, malignant hyperthermia, PACU/ambulatory standards, and related source-year gaps.
- Added MiniSearch license attribution, strict HTTPS/year validation, reference build tests, and offline service-worker caching for reference assets.
- Fixed article back navigation to restore the prior global or domain-filtered search state; added DOM-level UI tests for search, article sources, lazy loading, and return navigation.
- Updated app and service-worker versions to 1.2.0.

## 1.1.1 — 2026-12-10

- Fixed a duplicate top-level `renderQRSVG` declaration that prevented the ES module from parsing and left the app on its startup screen.
- Bumped the app and service-worker cache versions so existing installations can receive the corrected shell.

## 1.1.0 — 2026-12-10

- Added an offline-bundled Excel writer and a real multi-sheet Program Director `.xlsx` export.
- Added a landscape, print-ready PD cohort report covering overview metrics, core and nested case lines, CCC/ILP notes, and duty-hour review.
- Added a resident portfolio PDF print report with suggested filenames, alongside the existing resident CSV export.
- Standardized report filenames with report type, training level/resident code where relevant, academic-year tag, and local export date.
- Sorted PD reports and cohort display by training level; marked synthetic cohort exports clearly.
- Clarified that the feedback QR collects typed initials and formative feedback but does not authenticate a supervisor or create a verified signature.
- Bumped the PWA/service-worker cache version and precached the local workbook library for offline use.
