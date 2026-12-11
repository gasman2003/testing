# Deploy EtherLog v1.3.0 to GitHub Pages

EtherLog is a **static site**: the deployment has no backend, runtime CDN, secrets file, or environment variables. The release archive includes generated offline-reference assets, so installing Node/npm is not required to publish it. Node/npm are only needed if you want to run the contributor test suite or regenerate reference assets.

## 1. Download and extract the release

Download `EtherLog-v1.3.0.zip` and extract it on your computer. The archive contains a folder named `EtherLog-v1.3.0/`. Open that folder: it should contain `index.html`, `app.js`, `clinical-tools.js`, `clinical-tools.css`, `companion_session_store/`, `styles.css`, `sw.js`, `manifest.webmanifest`, `.nojekyll`, and the `pd/`, `icons/`, `vendor/`, and `encyclopedia_ref_store/` folders.

Upload the **contents** of `EtherLog-v1.3.0/` to the repository root. Do not leave the app one directory too deep (for example, `repo/EtherLog-v1.3.0/index.html`) or GitHub Pages will not find the home page.

## 2. Create the GitHub repository

1. Sign in to GitHub and select **New repository**.
2. Choose a repository name, for example `etherlog`.
3. Choose **Public** or **Private** based on your organization's policy and your GitHub plan. A private repository does not by itself make a GitHub Pages site private; do not publish resident data, backups, CCC reports, or exported files in the repository.
4. Do not initialize the repo with a README or license if you plan to push the provided project using Git (this avoids a first-push conflict). If using the browser upload flow, initializing is fine.

## 3. Upload the files

### Recommended: GitHub Desktop

1. Install/open GitHub Desktop and sign in.
2. Choose **File → Add local repository… → Create a repository** (or clone the empty repository you just created).
3. Set the local repository folder to the extracted `EtherLog-v1.3.0` folder. If creating a repository there, keep the provided files at that folder's root.
4. In GitHub Desktop, confirm the changed-file list includes `.nojekyll`, `.gitignore`, `index.html`, `app.js`, `clinical-tools.js`, `clinical-tools.css`, `companion_session_store/`, `styles.css`, `sw.js`, `manifest.webmanifest`, `pd/`, `icons/`, `vendor/`, `encyclopedia_ref_store/`, `README.md`, `DATA_SCHEMA.md`, `GITHUB_DEPLOYMENT.md`, `CHANGELOG.md`, and `VERSION`.
5. Enter a summary such as `Deploy EtherLog v1.3.0`, click **Commit to main**, then click **Publish repository**. Select the repository created in step 2 and publish.

### Alternative: Git command line

Open a terminal in the extracted project folder. Replace `<username>` and `<repo>` with your GitHub account and repository name:

```bash
git init
git add .
git commit -m "Deploy EtherLog v1.3.0"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

If you already cloned the repository, copy the project **contents** into the clone instead of running `git init` or `git remote add` again, then run `git add .`, `git commit`, and `git push`.

### Browser upload option

In the repository page, use **Add file → Upload files**, then drag the project files into the upload area and commit to `main`. Make sure the root of the repository contains `index.html` (not only a nested project folder). If your browser does not preserve folders during upload, use GitHub Desktop or Git instead.

## 4. Turn on GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Choose branch **`main`** and folder **`/(root)`**, then click **Save**.
4. Open the **Actions** tab and wait for the Pages build/deployment workflow to complete successfully.
5. Visit:
   - Main app: `https://<username>.github.io/<repo>/`
   - Program Director dashboard: `https://<username>.github.io/<repo>/pd/`

GitHub Pages can take a few minutes after the first publish. Use the exact capitalization of the account/repository in the URL if your browser has trouble.

## 5. Verify the deployment and offline use

1. Open the main app once while online over GitHub Pages' HTTPS URL; wait for the service worker to install, then refresh once so it can take control.
2. Open **Bedside toolkit** and visit all six tabs. Verify the educational / not-HMC-approved warning is visible, calculator input works, and drafts survive in-app route changes but clear with **Clear calculator memory** or page reload.
3. Open **Crisis · transfer**, confirm the aids load, and test one checklist. Crisis event logs are separate resident-workspace records; keep notes de-identified and backups private.
4. Open **Clinical reference** while online and verify search, article sources, and domain navigation.
5. Open `/pd/` once while online. Use **Load Sample Cohort (.json)** before entering real portfolio data. Test the Cohort CSV, CCC CSV, `.xlsx` workbook, and PDF preview. The Excel writer is bundled and precached. For PDF, choose **Print / Save as PDF** in the browser print dialog.
6. Test resident JSON/CSV/PDF exports and confirm no calculator inputs appear in resident backups or reports. Verify the PDF filename and print layout.
7. After the shell has been cached, disconnect the network and revisit the toolkit, reference companion, and `/pd/`. The shell, clinical-tool modules, reference chunks, search, and bundled Excel writer should work offline. Microphone recording requires a secure context and microphone permission; on GitHub Pages, HTTPS provides the secure context.

## 6. Optional contributor tests

To run the automated tests from the project root, use a current Node.js/npm installation:

```bash
npm ci
npm test
```

The suite checks syntax, reference assets and citations, companion UI behavior, and clinical-tool arithmetic / input-validation / session-store behavior. Its DOM-level tests are not a real-browser clinical validation or a substitute for the smoke checks above. No test establishes HMC approval or clinical fitness for use.

## 7. Keep a version history

The release version is recorded in `VERSION`, the app footer, `APP_VERSION` in `app.js`, `package.json`, and the service-worker cache key in `sw.js`. For a future release, update those version strings, run the tests and smoke checks, commit the changes, and publish a new versioned archive (for example, `EtherLog-v1.3.1.zip`). Increment the service-worker cache key when changing the app shell so devices can detect and install the update. The app displays a **New version available — Tap to update** banner when an updated service worker is waiting.

`.gitignore` excludes common EtherLog export names and `exports/` / `backups/`, but it is not a security boundary. Always check `git status` before committing. Backups, reports, and CCC exports contain sensitive educational data and should stay in approved private storage—not in the Pages repository.
