# Repository Guidelines

## Project structure

This branch maintains ZUI 1.x, a jQuery UI library built with Less. Node 24 builds the distribution. An independent Node 10.13 toolchain runs existing Gulp 3 tasks. Component scripts live in `src/js/`, styles in `src/less/`, and icon fonts in `src/fonts/`. Both builders read component dependencies and bundle definitions from `zui.json`. Edit the source and rebuild the affected files in `dist/`. Third-party libraries such as jQuery and KindEditor live in `assets/`.

Documentation pages live in `docs/part/`, runnable examples in `docs/examples/`, and English documentation in `en/docs/`.

## Build and local development

Run these commands from the repository root.

- On Node 24 LTS, install the builder with `npm --prefix tools/builder ci`. Run `npm run build -- dist` for all distribution bundles and `npm run build -- doc` for documentation assets.
- `npm run build -- picker` rebuilds the standalone picker in `dist/lib/picker/`. Use `npm run watch -- picker` during development. Both commands accept manifest targets and `--config=./path/to/config.json`.
- On Node 10.13, install the root dependencies with `npm ci --ignore-scripts`. Use `npx gulp build -picker`, `npx gulp dist`, or tasks from `gulpfile.custom.js` in this environment. Keep the root lockfile compatible with the legacy npm toolchain.
- With the root dependencies installed, `npm start` serves the documentation and examples at `http://127.0.0.1:8088/`.

## Coding style and naming

Follow `.editorconfig` for UTF-8, LF line endings, a final newline, and spaces. Use four spaces for JavaScript and two for Less and HTML. JavaScript formatting follows `.jsbeautifyrc`. The Less build uses CSScomb for property order.

Follow the existing plugin naming pattern. For example, `src/js/picker.js` defines the `Picker` constructor, exposes `$.fn.picker`, and stores the instance under `zui.picker`. Keep bug fixes focused on the cause and preserve existing plugin options and events.

## Testing

On Node 24, run `node tests/integration/modern-cli.js` to verify configuration, watch rebuilds and failure handling. CI compares fresh Node 10 and Node 24 outputs from the same revision, then checks the modern distribution against Git. Use clean source directories for these comparisons so local manifest overlays and running examples do not affect the baseline.

With Node 10.13 and the root dependencies installed, run `npm test` for component, manifest and style contracts and `npm run test:gulp` for the legacy CLI. CI also builds the independent template. For component changes, rebuild the bundle the example loads, serve the checkout, and exercise `docs/examples/<component>.html`. For picker selection, verify the displayed selection, original form value and emitted change event.

## Releasing 1.x

Build `dist` and `doc` in a clean checkout with Node 24. Run `sh tests/integration/packages.sh /path/to/output` with an output directory outside the checkout to produce and verify the npm tarball and distribution ZIP. Use a new prerelease version and the `legacy-next` npm tag for downstream trials. Once verified in an existing project, build the new stable 1.x version and publish it with the `legacy` tag. The npm `latest` tag belongs to ZUI 3.

Retain the previous ZIP and exact npm version for rollback. Consumers can restore either artifact. Maintainers can rebuild the corrected 1.x release with Node 10.13 and Gulp 3 when reverting the builder.

## Commits and pull requests

Recent commit subjects commonly use `* component: short description.`, for example `* picker: add width option.`. In a pull request, describe the user-visible change, link the related issue when available, and give the example page and steps used to verify it. Include a screenshot for visual changes.
