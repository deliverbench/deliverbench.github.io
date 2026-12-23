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

## Sources and reporting

[DeliverBench](https://arxiv.org/abs/2611.03412) evaluates entire professional projects. Each system receives a process score for work submitted along the way and a separate final score for the completed package.

The leaderboard defaults to [mean final score](https://deliverbench.github.io/#leaderboard). Switch to [project pass rate](https://deliverbench.github.io/?rank=pass#leaderboard) to rank by the share of projects with a final score of at least 75. The other ranking options are process score and subtask pass rate at 90 points. Ties share a rank. The counts under each percentage show how many projects or subtasks passed.

- `data/results.json` contains seven model–harness pairs, 77 project outcomes, and 1,050 checkpoint scores. Matrices follow the order in `systems`. Process scores first average subtasks within a project. Both metrics then give each project equal weight. Pass rates pool the 150 checkpoints or 11 projects for each system.
- Project scores are displayed to two decimals. Mean gaps use the full-precision source scores. Reported delivery scores retain applicable acceptance gates. Diagnostic profiles precede those gates.
- `data/projects.json` holds the brief, change and handoff descriptions for each project and the three public resource links. `data/deliverbench.bib` cites the public preprint.
- `data/film.json` holds the chapter starts and English and Chinese caption cues. `scripts/build.py` also exports standalone WebVTT files. The page adds the cues in memory so they work under local file URLs.
- The workbench with a change in the number of sites is a teaching illustration. The case explorer uses the recorded scores, with short findings paraphrased from the manuscript.

For a new evaluation, update the data, figures, in-page interpretations, thresholds, cross-checks and film together. Build and verify again. A project or system added to the data will also require updating the fixed coverage checks.

## Source map

- `src/index.template.html` contains the page structure and editorial text. `scripts/parts.py` and `scripts/build.py` provide static sections, the accessible default table, metadata and downloads.
- `src/base.css` defines typography, the navigation and hero. The remaining styles are organized by section. `src/mobile.css` contains responsive layouts, reduced motion and print styles.
- `src/app.js`, `leaderboard.js`, `motion.js`, `findings.js` and `cases.js` share a single scoped build. No client-side framework or CDN is required.
- `site.json` sets the public base URL for the canonical link, social image and sitemap. Local page resources use relative paths.
- `assets/workspace.webp` is an original generated illustration of a multi-disciplinary workspace. The route is a separate SVG overlay. The workflow uses HTML and CSS. The model marks come from the earlier project site. The Humanlaya wordmark is used for the project’s affiliation. License notices for Figtree, DM Sans and IBM Plex Mono are in `assets/fonts`.
- `studio/` contains the film timeline, soundtrack source and share-image layout. The rendered MP4 ships with the project. The website builds without rendering any media.

## Browser tests

With the preview server running in another terminal, use a current Node.js version and the optional development dependencies. The tests record screenshots and reports in `qa/`.

~~~sh
npm ci --ignore-scripts
npx playwright-core install chromium webkit
BASE=http://127.0.0.1:8768/ npm test
WK=1 BASE=http://127.0.0.1:8768/ npm test
~~~

Set `CHROME_BIN` to select an installed Chromium-family browser with H.264 support. Run `node tests/interactions.mjs` without `BASE` for an offline check. Tests include viewports from 320 to 2560 pixels, local assets, sort order, data exports, chapter seeking, captions, mobile navigation, paired traces and direct links. Accessibility checks use axe-core on HTTP previews.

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
~~~

Review the frames and sound in `media/` before replacing `assets/film/DeliverBench.mp4` and its poster. Keep the chapter times aligned with the timeline. The share image is a 1200 by 630 browser capture of `studio/share.html`.

## Publication

The existing GitHub Pages workflow builds, verifies and deploys only the generated `dist/` folder on a push to `main` or a manual workflow dispatch. Use a separate branch for review. A local build does not update the public site.

The page, illustration, motion piece and original score were produced for DeliverBench.
