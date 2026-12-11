# Changelog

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
