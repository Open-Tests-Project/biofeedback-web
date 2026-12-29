# Biofeedback for the web

Body signals recorded and shown in the browser, for research. A part of the
[Open Tests Project](https://github.com/Open-Tests-Project).

> **Status: the foundations.** There is one page, and it shows that the
> parts of the platform are in place and speak to each other. No sensor is
> read yet, and nothing is recorded.

This is not a medical device. It does not diagnose and does not treat.

## What is here

Two programs in one repository, which run on your own computer:

| Folder | What it is |
|---|---|
| `api/` | The API: what the platform keeps and decides. It answers in JSON and has no pages. |
| `bff/` | The pages, and the server that gives them to the browser and asks the API on their behalf. |

The browser speaks only to the server of the pages; that server speaks to
the API. A sensor, when one is read, is reached by the page itself: the
browser holds the Bluetooth connection, not a server.

## Run it

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run start:api     # in one terminal
npm run start:bff     # in another: builds the pages, then serves them
```

Then open <http://127.0.0.1:4300>. The page says whether the API runs and
whether your browser can reach a Bluetooth sensor (Chrome and Edge can;
Safari and Firefox cannot, and no browser on an iPhone or iPad).

Both programs listen on this computer only (`127.0.0.1`), the pages on port
4300 and the API on 4310. To change that, copy `.env.example` to `.env` in
`api/` or `bff/` and edit it.

**Do not put them on a network as they are.** There are no accounts yet:
whoever reaches the address can use it. Both refuse a request made for a
name that is not this computer's (or one you list in `ALLOWED_HOSTS`), and
the pages' server answers an action only to its own pages; that protects a
program on your own computer from other websites open in your browser, not
a server on the internet from its visitors.

## Check it

```sh
npm test
```

| | Where | What it holds |
|---|---|---|
| The API's unit tests | `api/tests/unit` | the routes against their description, what is refused, what a failure writes |
| The API's features | `api/tests/features` | the API asked over HTTP, as a program outside it does |
| The pages' unit tests | `bff/tests/unit` | the server, the language of a page, the texts in every language, the browser-side rules, the styles |
| The pages' features | `bff/tests/features` | the pages opened in a real Chrome, against the real API |

The pages' features need Chrome on the computer (`CHROME_PATH` names
another browser of the same family). GitHub runs everything at every push
(`.github/workflows/tests.yml`).

## How it is written

[`docs/architecture.md`](docs/architecture.md) says how the code is laid
out and why; [`AGENTS.md`](AGENTS.md) holds the rules to follow when
changing it. In short: plain JavaScript with no framework on either side,
one function in a file, layers that only call downwards, every text in
`bff/locales` (English and Italian), every colour from the project's design
tokens.

## What comes from elsewhere

- `bff/frontend/style/tokens.css` is the project's design tokens, made in
  [`open-tests-spec`](https://github.com/Open-Tests-Project/open-tests-spec)
  (`design/open-tests.tokens.json`) and copied from its commit `eea3540`.
  It is not edited here.

## Not done yet

Reading a sensor; recording; protocols; exports; keeping anything between
visits; accounts; a colour of this part's own in the design tokens; a check
that `tokens.css` is still the one of `open-tests-spec`.

## Licence

[MIT](LICENSE).
