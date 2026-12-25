# DeliverBench

The project website for [DeliverBench](https://deliverbench.github.io/) presents continuous professional project delivery, the main evaluation, and the evidence behind individual results. It is a static site. All illustrations, chart data, typefaces, icons and video are served locally. External destinations open only when a visitor chooses a link.

## Build and preview

Run these commands from the repository root. The static build uses Python 3.10 or later and the standard library. The optional syntax check and preview server use Node.js.

~~~sh
python3 scripts/build.py
python3 scripts/verify.py
node --check dist/app.js
node scripts/preview.mjs
~~~

Open [the local preview](http://127.0.0.1:8768/) or open `dist/index.html` directly. Set `PORT` to change the port. The server binds only to the loopback address and supports byte ranges for seeking within the film. Keep the entire `dist` folder together for offline use.

## Languages

[English](https://deliverbench.github.io/) and [简体中文](https://deliverbench.github.io/zh.html) each have an HTML page, social card, film and CSV downloads. The navigation works without JavaScript. During a language change the site uses a one-time, tab-local snapshot to restore the reader’s section, plot, ranking options and selected checkpoints. The public URL also carries the main ranking metric or active case. Case selectors share the active pair across project changes. Choosing the comparison system as primary swaps them, keeping the selected checkpoint on that project. The comparison menu lists only the remaining systems. No tracking service or translation API is involved.

Both pages use the same project identifiers, model order, numerical records and chapter times. Edit the English and Chinese entries in `data/copy.json` together. Each pair contains the English text followed by the Chinese text. The template expands these static entries as reviewed HTML. `data/projects.zh.json` supplies the Chinese case descriptions by ID. `scripts/language.py` localizes the chapter names, metadata and CSV headers. The Chinese CSVs use UTF-8 with a byte order mark for spreadsheet compatibility.

For offline readers, the build also emits `data/downloads.js`. Under a local file URL it supplies an exact copy of each CSV and BibTeX file to the browser's download handler. Hosted pages link directly to the files.

## Evaluation of 24 December 2026

The [leaderboard](https://deliverbench.github.io/#leaderboard) reports nine model and harness combinations on 11 projects in seven domains. Each system has one validated run on every project. The 99 runs cover 1,404 saved stage submissions and 99 independently scored handoffs. Only complete systems enter the ranking.

The [paper](https://arxiv.org/abs/2611.03412) describes the project delivery setting. This evaluation uses updated materials and criteria. The three public project examples linked on the site accompany the paper.

### Reading scores

- The overview and its CSV open in descending order of project pass rate. A project passes at a final score of 75 or higher. Equal pass counts across 11 projects share a rank, with higher mean final scores listed first. Readers can switch to [mean final score](https://deliverbench.github.io/?rank=final#leaderboard) or [stage pass rate](https://deliverbench.github.io/?rank=subtasks#leaderboard). A stage passes at 90 or higher. Individual project views start with final scores.
- The [score explorer](https://deliverbench.github.io/#cases?project=P02&agent=gpt&compare=deepseek&step=final) follows the trajectory figure in the paper. Circles denote checkpoint submissions and a dashed segment leads to a diamond for the independent final review. Use a checkpoint number or `step=final` to share a score.
- Each final score comes from a separate evaluation of the submitted package. For the process score, sum the weighted net credits for all stages of that project after mandatory checks and divide by their combined available credit. Averaging the displayed stage percentages would give a different metric. Both mean scores weight the 11 projects equally.
- GPT-6 Luna acted as the responder and judge. Across 28 runs, it completed 90 missing judgments using the saved submissions, including 89 stage judgments and one final judgment. Some retries used a higher turn limit or earlier context compression.
- Time is the sum of agent execution times for a project. Token totals include cache reads as recorded in the agent traces. Accounting can vary by provider. Neither measure includes separate responder and judge calls.
- Distribution quartiles interpolate linearly between adjacent ordered scores at index `q × (n − 1)`. The final and process views use 11 values per system. The stage view uses all 156. The figures in the article use the same score records.
- Run `python3 scripts/intervals.py` to reproduce the paired percentile bootstrap. The script samples 11 projects with replacement 100,000 times with seed 20261224, keeping all nine systems together within a project. It estimates how the difference between the two highest mean final scores varies with project selection.

### Data and provenance

- `data/results.json` contains the nine systems and score arrays in system order. `scripts/records.py` checks record counts and means and produces the [summary](https://deliverbench.github.io/data/leaderboard.csv), [project](https://deliverbench.github.io/data/projects.csv) and [stage](https://deliverbench.github.io/data/checkpoints.csv) downloads. Ranking and threshold comparisons happen before display rounding.
- `data/projects.json` records 156 stages, 6,627 distinct source files, 47 scheduled feedback events in eight projects, 6,260 stage criteria and 1,806 final criteria. In the [input profiles](https://deliverbench.github.io/#input-batches), each file counts at the first stage when it can be obtained. The 87 files available on request are included. The schedule contains 46 model responses and one programmatic duplicate check per system. A further 40 stage service records are tracked separately from the 47 feedback events.
- [File types by project](https://deliverbench.github.io/#materials) uses `data/materials.json`. Inputs count once per manifest entry. Requested checkpoint files count once per stage, including revisions. The 400 file requirements exclude 24 requested directories and their contents. The counts describe the files each task requests, regardless of what a system submits. The 22 input filename extensions exclude 176 files without an extension. They appear under “Other files” in the inventory. With access to the matching project definitions, run `python3 scripts/material_counts.py /path/to/project-root` to reproduce the aggregate file counts.
- `data/study.json` stores each project's first file batch followed by subsequent nonempty batches. It also holds the paper's independent [harness experiment](https://deliverbench.github.io/#harness), with its own model identities and rows. [Expert review, judge agreement and repeatability](https://deliverbench.github.io/#reliability) refer to the paper's study populations.
- The [project workflow](https://deliverbench.github.io/#project-flow) follows Sections 3.1 and 3.3 of the paper. Its diagram illustrates three linked submissions in a longer project. Subtask counts come from the current project profiles. The final package is submitted at the last step and assessed separately from the saved submissions.
- The [expert construction process](https://deliverbench.github.io/#construction) follows Section 3.2 of the paper. The review questions illustrate its four checks. The changing schedule and feedback dialogues are illustrations. The audit and recovery examples come from the paper. The [P11 comparison at T11](https://deliverbench.github.io/#cases?project=P11&agent=gpt&compare=claude&step=11) uses the current evaluation.
- `data/film.json` supplies the chapter times and caption cues. Update both films, the subtitles, the page copy and the checks together when publishing a new release.

## Source map

- `src/index.template.html` contains the page structure and copy references. `scripts/parts.py` and `scripts/build.py` provide static sections, the accessible default table, metadata and downloads.
- `src/base.css` defines typography, the navigation and hero. The remaining styles are organized by section. `scripts/study.py` builds the paper figures and checks their data. `src/delegation.html` contains the inline SVG illustrations. `src/study.css` styles the explanations and charts. `src/mobile.css` contains responsive layouts, reduced motion and print styles.
- `src/app.js`, `leaderboard.js`, `motion.js`, `materials.js`, `cases.js`, `study.js` and `language.js` share a single scoped build. Dynamic labels use the same English and Chinese order as the template. No client-side framework or CDN is required.
- `site.json` sets the public base URL for the canonical link, social image and sitemap. Local page resources use relative paths.
- `assets/workspace.webp` is an original generated illustration of a multi-disciplinary workspace. The route is a separate SVG overlay. The workflow uses HTML and CSS. Model artwork and sources are documented in `assets/models/sources.json`. The Doubao, MiniMax and Hunyuan marks use LobeHub assets with the included MIT notice. The Humanlaya wordmark is used for the project’s affiliation. License notices for Figtree, DM Sans and IBM Plex Mono are in `assets/fonts`.
- `studio/` contains the film timeline, soundtrack source and share-image layout. The rendered MP4 ships with the project. The website builds without rendering any media.

## Browser tests

With the preview server running in another terminal, use a current Node.js version and the optional development dependencies. The tests record screenshots and reports in `qa/`.

~~~sh
npm ci --ignore-scripts
npx playwright-core install chromium webkit
BASE=http://127.0.0.1:8768/ npm test
WK=1 BASE=http://127.0.0.1:8768/ npm test
~~~

On heavily loaded test machines, `DB_TEST_TIMEOUT_MS` can extend the wait for interactive controls and language switches. Set `CHROME_BIN` to select an installed Chromium-family browser with H.264 support. Run `node tests/interactions.mjs`, `node tests/language.mjs` and `node tests/study.mjs` without `BASE` for offline checks. Tests include both languages at viewports from 320 to 2560 pixels, local assets, sort order, data exports, chapter seeking, captions, mobile navigation, paired traces and direct links. Accessibility checks use axe-core on HTTP previews.

## Media production

To rebuild the 84-second film, install the optional Node packages above and use a Python 3.12 environment for the composition. The timeline is a deterministic canvas animation at 30 frames per second. The score uses synthesized instruments with no audio samples. An FFmpeg executable with libx264 and AAC encoders is needed for video export.

~~~sh
python3 -m venv .venv
.venv/bin/python -m pip install -r studio/requirements.txt
mkdir -p media
.venv/bin/python studio/score.py media/score.wav
export FFMPEG_BIN="$(.venv/bin/python -c 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())')"
node studio/render.mjs media --preview
node studio/render.mjs media
npm run social
mkdir -p media/zh
cp media/score.wav media/zh/
node studio/render.mjs media/zh --zh --preview
node studio/render.mjs media/zh --zh
npm run social -- --zh
~~~

Review the frames and sound in `media/` before replacing `assets/film/DeliverBench.mp4` and its poster. Keep the chapter times aligned with the timeline. The share image is a 1200 by 630 browser capture of `studio/share.html`.

The Chinese renderer uses `studio/film.zh.json` and a local Simplified Chinese font such as PingFang SC or Noto Sans CJK SC. Review the contact sheet, poster and film in `media/zh/` before updating `assets/film/DeliverBench-zh.mp4` and `assets/film/poster-zh.webp`.

## Publication

The existing GitHub Pages workflow builds, verifies and deploys only the generated `dist/` folder on a push to `main` or a manual workflow dispatch. Use a separate branch for review. A local build does not update the public site.

The page, illustration, motion piece and original score were produced for DeliverBench.
