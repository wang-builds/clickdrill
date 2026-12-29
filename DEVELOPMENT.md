# Build and verification

The editor and learner pages are plain HTML, CSS and JavaScript. All styles, scripts and sample images are embedded at build time. No runtime dependencies.

## Rebuild from source

Use Python 3.9+ in the repository root. The PNGs for the fictional café are checked in.

```sh
python3 -IB build.py
git diff --exit-code -- docs
```

Open `docs/index.html` directly in a browser. `docs/coffee-zh.html` and `docs/coffee-en.html` are ready-to-use learner pages. The build also packages the editor, both learners and src/START.txt in docs/ClickDrill-1.0.zip. The authoring tool embeds a separate, smaller player template. Only the selected course and its redacted images are serialized into learner exports.

## Check behavior

### Support calls

The two `docs/support-*.html` exercises reuse the first-attempt and return logic. Their custom response explanations run in the browser. Each trainer ZIP includes a matching screenshot project and the original 1.0 editor. A link on the web home page points to the case. The released 1.0 ZIP stays unchanged. The instructor and participant can use the same file. Never use these exercises for identity checks or exams.

To update a case, edit `src/support/zh.json` or `en.json`, change the 24-digit hexadecimal lesson ID when the task changes, and check the answer order in `tests/support.cjs`. Regenerate the screens with Playwright and Chromium. Inspect the resulting images, then run both engines with Node.js and the system unzip utility.

```sh
python3 -IB build.py --support-screens
node example/support-capture.cjs
python3 -IB build.py
node tests/support.cjs
node tests/support.cjs --remote
```

The ordinary build uses checked-in screens. The test verifies clipboard fallback, hints, duplicate submissions, other versions, follow-up links, the instructor summary and the offline 1.0 editor with a newly exported lesson. Contact links are inspected without sending mail.

### Core and editor

With Node.js 18 or later, the following tests use no third-party packages.

```sh
node tests/core.cjs
node tests/returns.cjs
```

Open `tests/pictures.html` locally to check image parsing, metadata removal and redaction with synthetic pixels. For a browser test, use Node with Playwright and Chromium installed. Set `CHROMIUM_PATH` or `WEBKIT_PATH` to use a specific browser executable. The optional remote test loads only the two published demo pages.

```sh
node tests/browser.cjs
node tests/browser.cjs remote
```

The browser test clicks fixed positions chosen from the order screen, rather than asking the player for its answer key. It checks both languages, four viewport widths, first attempts, hints and repeated retries. To regenerate the café examples after editing `example/counter.html`, run `node example/capture.cjs` with Playwright, inspect the screenshots and run the build again. Font rendering depends on the operating system. If changing the task or targets, change the sample version IDs in `build.py` as well.

## Additional manual checks

1. Upload two authorized images, mark a target on each and cover an obvious label. Export both the HTML and the project. Reopen the project and check the label cannot be uncovered using undo.
2. Open the HTML offline. Miss the first step, finish the challenge and download two copies of the same return. Retry only the missed step. Check the original report is unchanged.
3. Import both copies in the matching project. Expect one attempt and one duplicate. Edit a task to create a new version. The old return must be excluded.
4. Download a one-step refresher and its matching project without changing the selection between downloads. Complete the refresher, then check its return against that project.
5. Test a tall screenshot with zoom and pan. Review small controls and masked edges before distributing. A larger crop or an extra step can make a dense screenshot easier to use.

## Mobile handoff

Choose **Join** and select a saved version-1 HTML lesson. Verify that the independent start mode and redacted pixels match the original. The importer extracts the JSON payload as text and draws validated raster data. It does not inject a DOM or run attachment scripts. Project drafts and the editor itself must be rejected.

Complete one challenge and try returning both its file and its code. Count only one attempt. A second challenge should add an attempt. Paste one code per line. No clipboard reads or automatic submission occur. Codes are plain text without authentication. The batch exists only while the dialog is open.

## Data boundaries

- `src/pictures.js` validates supported raster containers and dimension limits before decoding, re-renders to a canvas, and paints solid redactions on the outgoing pixels. No hidden originals are added to the output. Review unmasked duplicates separately.
- `src/core.js` snapshots the target order, scores a single round and stores the first 20 missed locations per step in memory. Text reports contain no coordinates.
- `src/returns.js` validates every answer and deduplicates the batch by attempt ID. The first valid copy wins. IDs distinguish versions and attempts. They do not authenticate users or prove completion.
- `src/shared.js` renders the learner view in both the editor and exported files. `src/app.js` handles authoring, export, re-import and facilitator review. All course text renders as text. Keep it out of HTML markup when extending the application.

## CutWord practice pages

The editable projects in `example/cutword-zh.json` and `example/cutword-en.json` were exported through ClickDrill using five steps from the public CutWord ferry example. To inspect or modify them, open the JSON project in the editor. Rebuild the site to regenerate the two practice pages. Their links to CutWord are specific to these examples. They are not included in the offline kit or in learner files you export.

The screenshot source is [CutWord Web at bf97de3](https://github.com/wang-builds/cutword/tree/bf97de3b81a716a92819cbc781d9a165f076374a/web), © 2026 Wang Builds. Its [MIT license](https://github.com/wang-builds/cutword/blob/bf97de3b81a716a92819cbc781d9a165f076374a/LICENSE) applies to CutWord.
