# Rules for changing this repository

Read `docs/architecture.md` first: it says where a file goes and what each
layer may do. These are the rules it does not make obvious.

## Always

- CommonJS, `"use strict"` at the top, built-in modules as `node:...`,
  every `require` at the top of the file.
- On the servers a file of the program is named from the program's folder:
  `require(path.resolve(process.cwd(), "src", "system", "jobs", "readServiceInfo"))`.
  In the browser side: `require("frontend/pages/home/src/jobs/getApiHealth")`.
- One function in a file under `src/`, named after the file. No shared
  state, no class, no `this`.
- A layer calls only layers below it. A job has no `try`/`catch`; a service
  lets no error out.
- A new path goes in the `constants.js` of its server; a new route of the
  API goes in `api/server/openapi/schema.json` first.
- A new text goes in every language under `bff/locales`; a new element a
  script or a test looks for goes in the page's `selectors.json`.
- No value is given a default when the caller left it out of a payload:
  what is missing is refused.
- Comment why, not what: a block before the code it explains, for
  constraints and decisions that the code cannot say.
- Every change comes with its tests, and `npm test` passes before it is
  called done.

## Never

- A framework in the browser side (no React, no Vue, no jQuery): browser
  APIs and plain functions.
- A new package in a `package.json` without the owner's word. Each one is
  something one person has to keep up to date.
- Code or packages taken from a repository that is not public under a
  licence that allows it. This one is MIT and is written to be made public.
- A colour in a style: use a role of `bff/frontend/style/tokens.css`, which
  is made in `open-tests-spec` and not edited here.
- A sentence in a view or in a script: texts are in `bff/locales`.
- `innerHTML` with a value in it. Text is written with `textContent`.
- A norm, a cut-off, a diagnosis or the name of a condition in a text of
  the platform. It is a research tool, and saying more would make it a
  medical device.
- A change to a file `shared.json` names. It is made in `open-tests-spec`
  and brought here with `python3 scripts/shared_files.py update`.
- A commit or a push without the owner's word.

## Run

```sh
npm install
npm test                          # everything
npm run test:unit                 # no browser needed
npm run test --workspace api
npm run test --workspace bff
python3 scripts/shared_files.py check   # the copies from open-tests-spec
```
