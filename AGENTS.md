# Repository Guidelines

## Project structure

See the [architecture map](docs/architecture/README.md) for module owners, dependencies, state, decisions and outstanding work.

This branch maintains ZUI 1.x, a jQuery UI library built with Less and Gulp 3. Component scripts live in `src/js/`, styles in `src/less/`, and icon fonts in `src/fonts/`. The root `zui.json` defines component dependencies and which components ship in each bundle. Edit the source and rebuild the affected files in `dist/`. Third-party libraries such as jQuery and KindEditor live in `assets/`.

Documentation pages live in `docs/part/`, runnable examples in `docs/examples/`, and English documentation in `en/docs/`.

## Build and local development

Run these commands from the repository root. Use Node 10.13 for the legacy Gulp toolchain.

- `npm install` installs the development dependencies.
- `npm start` serves the documentation and examples at `http://127.0.0.1:8088/`.
- `npx gulp build -picker` rebuilds the standalone picker in `dist/lib/picker/`. Substitute the component name for other standalone builds.
- `npx gulp dist` builds all distribution bundles. Use `npx gulp watch:dist` to rebuild on source changes.

## Coding style and naming

Follow `.editorconfig` for UTF-8, LF line endings, a final newline, and spaces. Use four spaces for JavaScript and two for Less and HTML. JavaScript formatting follows `.jsbeautifyrc`. The Less build uses CSScomb for property order.

Follow the existing plugin naming pattern. For example, `src/js/picker.js` defines the `Picker` constructor, exposes `$.fn.picker`, and stores the instance under `zui.picker`. Keep bug fixes focused on the cause and preserve existing plugin options and events.

## Testing

With Node 10.13 and the root dependencies installed, run `npm test` for component, manifest and style contracts. Run `npm run test:gulp` for real CLI success, failure and config-loading cases. CI also builds dist, the documentation and the independent template. Rebuild the bundle the example loads, run `npm start`, and exercise the changed behavior in `docs/examples/<component>.html`. For a picker selection fix, verify both the displayed selection and the underlying form value.

## Commits and pull requests

Recent commit subjects commonly use `* component: short description.`, for example `* picker: add width option.`. In a pull request, describe the user-visible change, link the related issue when available, and give the example page and steps used to verify it. Include a screenshot for visual changes.
