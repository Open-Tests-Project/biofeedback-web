# Biofeedback for the web

[![Tests](https://github.com/Open-Tests-Project/biofeedback-web/actions/workflows/tests.yml/badge.svg)](https://github.com/Open-Tests-Project/biofeedback-web/actions/workflows/tests.yml)
[![Quality gate status](https://sonarcloud.io/api/project_badges/measure?project=Open-Tests-Project_biofeedback-web&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=Open-Tests-Project_biofeedback-web)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=Open-Tests-Project_biofeedback-web&metric=coverage)](https://sonarcloud.io/summary/new_code?id=Open-Tests-Project_biofeedback-web)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Body signals recorded and shown in the browser, for research. A part of the
[Open Tests Project](https://github.com/Open-Tests-Project).

> **Status: the first sensor.** A page connects a heart-rate strap and
> shows what it sends, packet by packet, so that the strap and the browser
> can be checked before anything is built on them. Nothing is recorded on a
> server yet: what the page saw is a file you save yourself.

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

### Check a sensor

<http://127.0.0.1:4300/sensor-check> connects a heart-rate strap that
follows Bluetooth's standard heart-rate service (a Polar H10, for one).
Wet the electrodes, put the strap on, press **Connect a strap** and choose
it in the browser's list. A strap that another app holds (the maker's app
on a phone, a watch) may not appear or not answer: close that app first.

The page shows the last packet and counts what came since connecting: how
often packets arrive, how many beats each brings, how long the beats add up
to against the time on the clock, how many packets came while the page was
hidden, and how often the connection was lost. The two times differ by a
second or so when nothing was lost; beats many seconds behind the clock
say that packets were. **Save the log** writes everything
the page saw to a file on your computer, one line for each thing that
happened ([its format](docs/architecture.md#the-log-of-a-sensor-check)).
The log holds the strap's name, which on a Polar strap includes its serial
number; it goes nowhere unless you send it.

The last card shows three measures of the times between beats received
since connecting: SDNN, RMSSD and pNN50, with how many of the times were
marked as faults of the sensor, by their neighbours or by the pace around
them, and how many were left out in all, with those between two marks
that are close. They follow the project's rules
(`docs/biofeedback-spec.md`), with the rules' own share of 25 percent, 2
spreads and number of 7 times. They are there to see the rules at work on a real strap; the page
says nothing on what a number means, and the measures are not in the log,
which holds the packets they can be worked out from again.

### Paced breathing

<http://127.0.0.1:4300/paced-breathing> runs a session of fifteen minutes
in three parts, one after the other with no break: five minutes of
**rest**, in which nothing is shown to follow; five minutes of **paced
breathing**, with a circle that grows while you breathe in and shrinks
while you breathe out, six breaths a minute, five seconds in and five out
with no pause; and five minutes of rest again. The parts, their times, the
pace and the numbers of the rules on faults are those of a protocol file,
the project's first (`bff/protocols/paced-breathing-six.json`, a copy of
the shared repository's). Connect a strap first and its beats are recorded
meanwhile; the session can also be run without one.

With a **participant code** and a **session number** typed before the
start, the page can save a **session file** at the end: whose session it
was, the protocol it was run from with the hash of its file, the strap's
name, every packet the strap sent during the session, each breath in and
out as it was drawn, and the measures of each part. Its format is the
shared repository's, a first proposal
([`open-tests-spec`](https://github.com/Open-Tests-Project/open-tests-spec),
`biofeedback/spec.md`, "The session file"), and the page saves no file
those rules refuse. With no code typed, the session is run and no session
file is written.

**The session file holds the strap's name**, which on a Polar strap ends
in its serial number: it says which strap was worn, and with the
participant code it ties a person to a thing that can be found again. Keep
the file as the rest of what a study holds on a person is kept, and take
the name out of what is published. The file is saved on the disk of the
computer the session was run on, and no server holds it.

While a session runs the page shows nothing else: which part it is, the
word (rest, breathe in, breathe out), the time left of the part and
**Stop**. No figure of the heart is shown then, because that would be
feedback, and this page is the breathing without it. Afterwards it says,
part by part, how many breaths were shown and gives the three measures of
the beats received in that part, with the faults left out by the project's
rules, and how long those beats add up to against the time on the clock.
**Save the log** writes the session as it was set, the moment each part,
each breath in and each breath out was shown, and every packet of the
strap ([its format](docs/architecture.md#the-log-of-a-paced-breathing)).

Breathe gently and stop if you feel dizzy or unwell. The page is not a
medical device and not a treatment.

### Record a phrase

<http://127.0.0.1:4300/speech-recording> records what a person's lips do
and how loud their voice is while they say one phrase several times. Turn
the camera and the microphone on, wait until the page says a face is
seen, type the phrase, press **Start**, say the phrase ten times or more
with a pause after each, and press **Stop**. **Save the log** writes what
was recorded
([its format](docs/architecture.md#the-log-of-a-speech-recording)).

**The page keeps numbers, and no picture and no sound.** Each picture of
the camera is looked at in the page, 50 points of the lips and the face
are kept of it, and the picture is gone. Of the sound, how loud each
hundredth of a second was is kept. Nothing is sent anywhere: the program
that finds the face (MediaPipe's Face Landmarker) and its model are files
of this server, and the version of it used here is the last that sends
no figures about its use to its maker. The log is a file on your
computer. It holds where the points of a person's lips and face were:
keep it as carefully as a recording of them.

This is a first page, for looking at real signals. It does not say where
a repetition begins and ends, and it works out no measure. The project's
rules for the measure
([`open-tests-spec`](https://github.com/Open-Tests-Project/open-tests-spec),
`speech/spec.md`) are in the code and held to their cases, and no page
uses them yet: where a repetition begins and ends is in no rule. It needs a recent Chrome or Edge. It is not a medical
device: it does not assess speech and does not treat.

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
| The pages' unit tests | `bff/tests/unit` | the server, the language of a page, the texts in every language, the browser-side rules, the reading of a heart-rate packet and the three measures of the times between beats against the project's shared cases, the Bluetooth driver, the styles |
| The pages' features | `bff/tests/features` | the pages opened in a real Chrome, against the real API |

No test needs a strap: the driver and the page are tried against a
pretended one (`bff/tests/helpers/installFakeStrap.js`), which sends what
each test says. What a real strap and a real browser do together is what
the sensor check itself is for.

The pages' features need Chrome on the computer (`CHROME_PATH` names
another browser of the same family). GitHub runs everything at every push
(`.github/workflows/tests.yml`). Two more workflows read the code and run
none of it: GitHub's code scanning (`code-scanning.yml`), and SonarQube
Cloud (`sonarqube.yml`), which is also told which lines the unit tests
reach. What the scenarios reach in Chrome is not counted there.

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
- The rules for a heart-rate sensor are the project's, made in
  `open-tests-spec` (`biofeedback/`). Its files are copied here
  from one commit, which `shared.json` records with the hash of each:
  the rules in words (`docs/biofeedback-spec.md`), the cases for reading a
  heart-rate packet, for the three measures of the times between beats,
  for the marks on the times that are faults, for those far from the pace
  around them, for what is left out between marks that are close and for
  the measures of a recording once those are left out, for the beats
  against the clock, and for a protocol file and a session file with the
  examples and the two made-up sessions they start from
  (`bff/tests/shared/`), the first protocol (`bff/protocols/`), and the script
  that keeps the copies (`scripts/shared_files.py`). None is edited here.
  `bff/frontend/src/features/parseHeartRatePacket.js`,
  `measureIntervals.js`, `markIntervals.js`, `markFarFromPace.js`,
  `leaveOutCloseMarks.js`, `measureRecording.js`, `beatsAgainstClock.js`,
  `findProtocolProblems.js`, `findSessionProblems.js` and `measureBlock.js`
  are held to the cases.
- The rules on speech are the project's as well (`speech/` in
  `open-tests-spec`), copied in the same way: the rules in words
  (`docs/speech-spec.md`) and the cases for the opening of the lips in
  one picture, for the record between two marks and for the
  spatiotemporal index of a set of records. `measureLipOpening.js`,
  `cutRecord.js` and `measureSpatiotemporalIndex.js` in
  `bff/frontend/src/features/` are held to the cases. No page uses them
  yet.

  ```sh
  python3 scripts/shared_files.py check     # the copies are the recorded ones
  python3 scripts/shared_files.py update    # take them again from the shared repository
  ```

  A change to one of these files is made in `open-tests-spec` first and
  brought here with `update`.

## Not done yet

A protocol file of the researcher's own choosing (the page runs the one
it comes with); a sound when a part begins, for a person who rests with
their eyes closed; feedback;
exports as tables; keeping anything between
visits; accounts; sensors other than a heart-rate strap; a colour of this
part's own in the design tokens; the design tokens among the files
`shared.json` records; a rule on how
a lost packet is known, so that a run can end there.

## Licence

[MIT](LICENSE).

The model of the face tracker, `bff/frontend/models/face_landmarker.task`,
is Google's and not this project's, under the Apache License 2.0
([where it is from](bff/frontend/models/README.md)). The tracker itself,
`@mediapipe/tasks-vision`, is a package under the same licence and is not
kept in this repository.
