# How the code is laid out

Two programs, `api/` and `bff/`, each a Node.js package of its own inside
one repository. They share no code: what one needs of the other it asks
over HTTP. Each is started from its own folder, and its files name each
other from there (`path.resolve(process.cwd(), ...)`).

```text
browser ──► bff (pages + actions) ──► api (JSON)
   │
   └──► the sensor, over Web Bluetooth (the page itself; no server between)
```

## The layers

Both programs, and the browser side of the pages, are written in the same
layers. **A layer may call a layer below it, never one beside it or above
it.** Skipping down is allowed and usual: most services call jobs directly.

```text
routes ► services ► features ► operations ► jobs ► drivers
```

| Layer | What it is | Rules |
|---|---|---|
| route | Takes a request, hands a service what it needs, sends the service's answer. | No rule of the domain. Paths are named in `constants.js` only. |
| service | The entry for one request. | Called by routes only. Answers with the envelope. Lets no error out. |
| feature, operation | Jobs put together, when one request needs several steps. | None exists yet; add one when a service grows a second step that another service needs too. |
| job | One action with one reason to change. | Calls drivers only. No `try`/`catch`: an error goes up to the service. |
| driver | The only code that touches what is outside the program: the disk, the network, a database, the browser's own abilities. | Says nothing about what its answer means. |

One function in a file, the file named after it; no shared state, no class
and no `this` (a custom element in a page would be the one exception, since
the browser requires a class there). Whatever a function needs is in its
parameters.

## The envelope

Every service, and so every JSON answer of both servers, is

```js
{ code, data?, message?, errors? }
```

`code` is also the HTTP status. `message` is a code in capitals for a
program to read (`API_NOT_REACHED`), or a sentence when a person started
the request; `errors` lists what did not fit, field by field.

## The API (`api/`)

```text
index.js                 starts it
config.js                the settings, from the environment
server/index.js          builds the server: hooks, routes, handlers
server/constants.js      every path
server/routes/           the routes
server/hooks/            what runs before a route
server/openapi/          schema.json, the description of the API, and what reads it
src/<area>/services|features|operations|jobs
drivers/
tests/unit, tests/features
```

- **The description comes first.** `server/openapi/schema.json` is an
  OpenAPI document. A route takes its schema from it
  (`schemaForRoute`), so a route that is not described does not start, and
  an answer that is not as described is not sent.
- **`src/` is cut by area**, not by layer: `src/system` now, and later one
  folder for each thing the platform knows (protocols, sessions, ...). An
  area reaches another only through that area's services. No code of the
  web framework is under `src/`.
- **A request is checked as sent**: a member the schema does not name, or a
  value of another type, is answered 400, never mended.

## The pages (`bff/`)

```text
index.js, config.js
backend/index.js         builds the server
backend/routes/web.js    the pages
backend/routes/api.js    the actions
backend/hooks/
backend/src/services|jobs
backend/drivers/
views/                   Handlebars: layout.handlebars, <page>/index.handlebars
locales/<language>/      common.json, <page>.json
frontend/                what runs in the browser (below)
public/                  what webpack builds; not kept in git
tests/unit, tests/features
```

- **One path for everything a page asks:** `POST /api/action/<action>`,
  with what the action needs under `payload`. The route names each action
  and builds each service's input member by member: what the server knows
  by itself (where the API is) goes beside the payload, never into it, and
  nothing is spread from the body.
- **Texts are data.** A view holds no sentence: `{{_t "key"}}` takes it
  from `locales`. The same texts are handed to the page's script, so what
  the script writes later is in the page's language. A test holds every
  language to the same keys and every key to being used.
- **What is handed to the script** is JSON inside the page, written so that
  no text can break out of it (`serializeClientData`).

### The browser side (`bff/frontend/`)

```text
context_factory.js             the store of a page
elements_registry_factory.js   a page's elements by name
helpers.js                     results
drivers/                       http.js (actions), browser.js (what the browser can do),
                               bluetooth.js (a heart-rate sensor), download.js (a file to keep),
                               screen.js (the screen kept on), media.js (the camera and the
                               microphone), video.js (a camera's pictures, one by one),
                               faceTracker.js (the points of a face), loudness.js and
                               loudness.worklet.js (how loud the microphone is), bytes.js
                               (a file of this server, and the hash of some bytes), file.js
                               (a file the person chose), recorder.js (the browser's
                               recorder of a camera and a microphone), player.js (a
                               video file played in the page)
models/                        the face tracker's model, with where it is from
utils/                         i18n.js
style/                         tokens.css (from open-tests-spec), base.css
src/services|features|jobs     what more than one page uses
pages/<page>/
  index.js            what webpack starts from
  presentation.js     the glue: listens, calls services, writes the page
  context.js          the page's store
  elements_registry.js, selectors.json
  style.css
  src/services|features|jobs
```

Every folder under `pages/` becomes one script and one style of its own.

- **service**: called by `presentation.js`. Never throws; always a result:
  `{ ok: true, data }` or `{ ok: false, message, errors }`.
- **feature**: a pure rule. No request, no element, no store. Note that
  this is the opposite of a feature on a server, which may reach a driver
  through jobs.
- **job**: one request, no judgement.
- **presentation**: not a layer. It holds no rule and never catches; it
  switches on `result.ok`.
- **The store** refuses a key it was not made with.
- **Elements** are found through the registry, by the names in
  `selectors.json`; the features of `tests/features` read the same file. No
  `querySelector` elsewhere.
- **Text is written as text** (`textContent`), never put together as
  markup.
- **Colours** are roles of `tokens.css`; a test holds the styles to naming
  none of their own.

### A sensor (`drivers/bluetooth.js`)

The browser holds the connection to a sensor; no server is in between. The
driver speaks Bluetooth's standard heart-rate service and decides nothing:
it passes every packet on as it came, as its own copy of the bytes, with
the time it arrived (`performance.now()`, milliseconds since the page was
opened, a clock that never goes back). That time is when the packet reached
the page, not when the heart beat.

- **What a packet means** is a rule of the whole project, written in
  `open-tests-spec` (`biofeedback/spec.md`) with its cases.
  `src/features/parseHeartRatePacket.js` follows it and is held to the
  cases (`tests/shared/`). A packet that cannot be read is refused whole,
  with the reason. The time between two beats is kept as sent, in 1/1024 of
  a second; milliseconds are worked out from it (`intervalToMs`), exactly.
- **How much those times vary** is the same repository's rule as well
  ("Three measures of a run of intervals"): SDNN, RMSSD and pNN50.
  `src/features/measureIntervals.js` follows it and is held to its cases.
  It takes the mean first and then each interval's distance from it: the
  shorter way, with the sum of the squares, gives wrong numbers in
  JavaScript on long runs, and the cases show it. They are meant for a
  run that has been through the next rule.
- **Which of those times are faults of the sensor** is the same
  repository's rule too ("Intervals that are far from their neighbours"),
  decided on 30 December 2026: an interval is marked when it differs from
  the middle of its five neighbours by more than a share of that middle.
  `src/features/markIntervals.js` follows it and is held to its cases. It
  gives the marks, how many they are, and the runs that are left between
  them; it puts nothing in the place of a marked interval. The share is the
  caller's to name: the rule's own is 25 percent, a study's protocol can
  name another, and a call without one is refused. Everything is compared
  in whole numbers.
- **Which are far from the pace around them** is the same repository's
  rule ("Intervals that are far from the pace around them"), decided on
  30 December 2026 after the second trial on a strap: a strap off the
  skin sends several faults alike in a row, and the rule above, which
  holds an interval against five neighbours, sees none of them. An
  interval is far from the pace when it differs from the middle of 21
  neighbours by more than the share and by more than so many times the
  spread of 91 neighbours; the spread keeps the rule from the real beats
  of slow breathing. `src/features/markFarFromPace.js` follows it and is
  held to its cases. It calls `markIntervals` and gives the marks of both
  rules together, with which of them are this rule's. The spreads are the
  caller's to name: the rule's own are 2, and a call without them is
  refused.
- **What else is left out where the marks are close** is the same
  repository's rule ("Intervals between two marks that are close"),
  decided on 30 December 2026 after the first trial on a strap: where a
  strap loses the skin the rule on faults misses some of the faults, and
  such a place shows by its marks being close. Where two marked intervals
  have fewer than a number of unmarked intervals between them, those
  between are left out as well. `src/features/leaveOutCloseMarks.js`
  follows it and is held to its cases. It calls `markFarFromPace`, gives
  its marks unchanged and beside them what is left out, how much, and the runs
  that are left. The number is the caller's to name as the share is: the
  rule's own is 7, and a call without one is refused.
- **What a recording gives once the faults are left out** is the same
  repository's rule again ("The measures of a recording in several runs"),
  decided on 30 December 2026. `src/features/measureRecording.js` follows
  it and is held to its cases. It takes the runs `leaveOutCloseMarks`
  leaves:
  SDNN over the intervals of all of them together, RMSSD and the count of
  differences over 50 ms from the differences inside each run and none
  across a fault, and pNN50 as that count over the number of differences
  and one more. With the four numbers it gives how many intervals,
  differences and runs they were taken from. A recording in one run gives
  exactly what `measureIntervals` gives.
- **What two pages do with a sensor is in `src/`**, not in a page: the
  jobs and services that choose, connect, let go and drop a sensor
  (`connectSensor`, `disconnectSensor`, `dropLateSensor`), the runs of
  what it sent (`addPacketToRuns`, `endRun`), their measures
  (`measureRuns`) and the beats against the clock (`addPacketToSpans`,
  `endSpan`, `beatsAgainstClock`). What a page says about its sensor is the page's own,
  with its own texts.
- **The sensor check shows those measures** for what came since
  connecting. The page keeps the times between beats in runs, as sent
  (`addPacketToRuns`): a run ends where the connection was lost and where
  a packet could not be read (`endRun`), because the page cannot say that
  no beat was left out there. Each run is judged by itself, an interval
  against its neighbours in its own run and two marks close only inside
  one run, and what is left of all the runs is measured together
  (`measureRuns`). The page says how many times were marked and, apart,
  how many were left out. The share, the spreads and the number are in
  the page's store, 25, 2 and 7, the shared rules' own, until a study's
  protocol names them. Everything is worked out again at every packet from the runs as
  sent; nothing measured is kept, and the log is unchanged.
- **A packet lost inside a connection is not looked for**, as the shared
  repository decided (`docs/biofeedback-spec.md`, "The beats against the
  clock"). The pages keep that rule's figure instead: how long the beats
  add up to, against how long the clock says it was. Of every connection
  the page keeps the packets that hold a beat, each with when it arrived
  and what its intervals add up to (`addPacketToSpans`), and a lost
  connection ends the span (`endSpan`): the clock runs from the first of
  them to the last, the beats are those of all but the first, and the
  connections are added up (`beatsAgainstClock`). The two are shown side
  by side, with no word on how far apart they may be: with nothing lost
  they differ by a second or so, one lost packet does not show, and many
  do. The figure changes no measure and ends no run.
- **The copies of the shared repository's files** are taken from one of
  its commits and never edited here. `shared.json` records the commit and
  the hash of each copy; `scripts/shared_files.py check` says whether they
  still match, and `update` takes them again.
- **A person chooses the sensor**, in the browser's own list, after
  pressing a button; the page never sees a device that was not chosen. A
  sensor whose connection was lost can be connected again without the list.
- **One connection, one set of listeners.** A lost connection, a closed one
  and one that failed half way all take their listeners with them, so that
  connecting again never hears a packet twice.
- **Nothing waits without end.** A browser may wait for a sensor that does
  not answer for as long as it takes. The page gives each attempt a number;
  the person can give an attempt up, and an answer that comes after that is
  dropped (and the sensor let go, unless the person is with it again).

### The log of a sensor check

The page of the sensor check keeps everything it sees in its store and
hands it over as a file when asked (`sensor-check-<day>T<time>Z.jsonl`):
JSON Lines, one object a line, in the order things happened.

The first line says what the file is:

```json
{"format":"open-tests/biofeedback-sensor-check-log","formatVersion":1,"openedAt":"2026-12-29T20:00:00.000Z","userAgent":"…","appVersion":"0.1.0"}
```

Every other line has a `type` and `t`, the time in milliseconds since
`openedAt`:

| `type` | When | What else it holds |
|---|---|---|
| `connecting` | a sensor was chosen, or is connected again | `name` |
| `connected` | the sensor sends | `name`, `manufacturer`, `model`, `firmware`, `batteryPercent` (each `null` when the sensor does not say) |
| `packet` | a packet arrived | `bytes`: the packet as it came, in capital hexadecimal pairs with a space between, readable or not |
| `lost` | the connection was lost | |
| `disconnected` | the person disconnected, or gave up waiting | |
| `failed` | connecting did not work | `reason` |
| `visibility` | the page was hidden or shown | `state`: `hidden` or `visible` |

A packet is kept before anything is made of it, so the file can be read
again by the rule of `open-tests-spec`, or by a later one. This is a file
for checking a sensor, not the recording the platform will keep: that one
will have a format of its own in `open-tests-spec`.

### The paced breathing (`pages/paced-breathing`)

A session of rest and of breathing at a set pace. The page has three
stages and shows one at a time: `setup` (the parts of the session, what to
know, the strap, whose session it is), `breathing` (a session runs: the
part, the word, the time left and "Stop", with the circle in a paced
block, and nothing else) and `done` (what was recorded).

- **The session is a protocol file's.** The server reads
  `protocols/paced-breathing-six.json`, a copy of the shared repository's
  first protocol (five minutes of rest, five paced at six breaths a
  minute, five of rest), takes the SHA-256 of its bytes and hands both to
  the page (`readProtocol`). The page holds the file to the shared rules
  (`findProtocolProblems`) and takes from it the blocks, when each begins
  and ends, and the three numbers of the rules on faults (`planBlocks`). A
  file the rules refuse is not run in part, and then nothing can be
  started.
- **The blocks follow one another with nothing between them**, by the
  clock: which block a session is in at a moment, and what is left of it,
  is a rule (`blockAt`). In a rest nothing is shown to follow: the ring
  stays, empty, and the page says to sit quietly with the eyes open. The
  breaths of a paced block are counted from the start of the block.
- **Whose session it is** is typed before the start: a participant code
  and a session number, both there and right or both empty
  (`describeSessionEntry`). With half of them nothing is started.
- **The log is read once, when the session ends** (`readBreathing`): its
  connections, its packets, what happened to the page, and its blocks,
  each with what the shared rules give for its packets (`measureBlock`).
  A block begins when the protocol says and ends when its time is over or
  when the session was stopped, whichever came first; a block the session
  never reached is not among them. A packet that arrives at the moment a
  block begins is that block's, and one that arrives as it ends is not.
  **What the page says at the end and the session file are both taken
  from this reading**, so that the two cannot say different things
  (`describeSummary`, `buildSession`).
- **The session file** has the shared repository's format ("The session
  file" in `docs/biofeedback-spec.md`). Before it is handed over it is
  held to the shared rules (`findSessionProblems`), and a file they refuse
  is not saved. It holds the strap's name, as the log does; the page says
  so beside the button. It is saved on the disk of the computer the
  session was run on, and no server holds it. `findProtocolProblems`,
  `findSessionProblems` and `measureBlock` are held to the shared cases
  of protocol files and of session files.
- **The cards of the parts are made by the script.** A protocol says how
  many blocks there are, so the lines of the list before the start and
  the cards at the end cannot be written in the view one by one: the view
  has one `template` of a card with its labels, and the script makes a
  copy for each part and writes the figures into it as text.
- **Where the circle is** at a moment is a rule (`pacerAt`): which breath,
  in or out, and how wide. The width goes with the time in a straight
  line, from the smallest (`smallestScale`, 0.3 of the full width) to the
  full width and back. No easing is put on it, in the script or in the
  style: an eased circle would look softer, and its times would then
  depend on a curve that would have to be written down too.
- **The time is the clock's, not the drawings'.** Each drawing reads
  `performance.now()`, the clock the strap's packets are timed with, and
  asks the rule where the circle is. A browser draws when it can, and a
  hidden page is not drawn at all; a pacer that counted its drawings would
  fall behind.
- **No figure of the heart while a session runs.** A figure would be
  feedback, and this page is the breathing without it, the condition a
  study needs beside the one with feedback. The measures are said after.
- **What is measured** is what the strap sent in each block, by the shared
  rules on the outcomes of a block (`measureBlock`), which are those of
  the sensor check one block at a time. The first packet of a block may
  still bring a beat from just before it. With the measures the page says
  how long the beats of the block add up to against the clock.
- **The screen is kept on** while a session runs (`drivers/screen.js`,
  the browser's wake lock), where the browser can: a device nobody touches
  for fifteen minutes turns its screen off. A browser that cannot is no
  reason to stop; the log says which it was.
- **A session can be run without a strap**, and in a browser that
  has no Bluetooth. What cannot be done is to start while a strap is half
  connected.

#### The log of a paced breathing

`paced-breathing-<day>T<time>Z.jsonl`, JSON Lines as the log of the sensor
check, with the same first line but for its `format`,
`open-tests/biofeedback-paced-breathing-log`, and the same lines for the
strap (`connecting`, `connected`, `packet`, `lost`, `disconnected`,
`failed`) and for `visibility`. Its first line says `formatVersion` 2:
version 1 was of one paced block, with `inMs` and `outMs` in
`pacer-started` and no `block` lines. It has these lines of its own:

| `type` | When | What else it holds |
|---|---|---|
| `pacer-started` | "Start" was pressed | `blocks`: the blocks of the session as the page runs them, each with its `id`, `kind`, `startMs` and `endMs` counted from the start, and `inMs` and `outMs` (`null` in a rest); `totalMs`; `shape` (`circle`), `motion` (`linear`), `smallestScale`; `strap`: whether one was connected; `protocolId`, `protocolVersion`, `protocolSHA256`: the protocol file; `participant`, `sessionNumber`, `sessionId`: whose session it is and its id, each `null` when no participant code was typed |
| `block` | a block was first drawn | `number`: which of the session's blocks, from 1; `blockId`; `kind`: `rest` or `paced` |
| `phase` | a breath in or a breath out was first drawn | `phase`: `in` or `out`; `breath`: its number, from 1 in each block; `blockId` |
| `screen` | the browser was asked to keep the screen on | `kept`: whether it does |
| `pacer-ended` | the whole time was over, or "Stop" was pressed | `reason`: `finished` or `stopped` |

A `block` line and a `phase` line have the time of the drawing that first
showed them, so they say what the person could see, to within one drawing.
A phase or a block that was never drawn (the page was hidden while it went
by) has no line; the session file still has the block, which began and
ended by the clock, with the packets that came in it. With the
`visibility` lines, the file shows where the circle was not there to
follow. The page does not measure breathing: the file says what was
shown, not what the person did.

This is a first format, kept in this repository, and the page's own
record of everything that happened. The file a study keeps of a session
is the session file, whose format is in `open-tests-spec`; the pacer's
times are the protocol file's. The circle's shape, its motion and its
smallest size are still the page's own and are said in the log alone.

### The speech recording (`pages/speech-recording`)

A person says one phrase several times in front of the camera and the
microphone, and the page keeps, moment by moment, where their lips were
and how loud their voice was. It is the first step towards the
spatiotemporal index of `open-tests-spec` (`speech/spec.md`), which is
worked out from repetitions that are already cut out: this page gives the
recordings to put the marks on. It works out nothing itself.

- **The log holds numbers only.** What is kept of a picture is 50 points
  of the face, and of the sound how loud each hundredth of a second was;
  the measure of the sound never leaves the browser's audio thread. The
  log holds no picture and no sound.
- **The video and the sound are kept beside it, when the person says
  so** (a box that is ticked when the page opens, read when "Start" is
  pressed, and written in the log by the lines it leaves or does not
  leave). This is a change of mind: the page first kept numbers only,
  and the marks of a real recording could not be put from lines alone.
  The browser's own recorder (`drivers/recorder.js`, `MediaRecorder`)
  writes the page's camera and microphone into one file, which stays in
  the page until "Save the video" hands it over; leaving the page with
  one unsaved asks first. The log names the file by the SHA-256 of its
  bytes and says where its time begins: the `t` of `video-started` is
  the moment the recorder was asked to start, taken just before the
  asking. **That this is the file's time 0 was tried with a drawn picture
  only:** a picture that flashes once a second and a tone that beeps
  with it, recorded through the page, have the flash within 4 ms of
  where the log puts it, in WebM and in MP4. With a camera it is not
  tried, and a picture's `captureTime` is earlier than the moment the
  picture reached the recorder by what the camera and the browser take.
- **The kind of file is WebM (VP8, Opus)**, then WebM as the browser
  makes it, then MP4 (`context.js`, `videoTypes`). In the same trial the
  beep stood some 10 ms after the flash in WebM, some 43 ms after it in
  MP4 with AAC and 70 ms before it in MP4 with Opus; VP8 asks less of
  the processor than VP9, and the tracker needs the processor. The file
  is made small by losing some of the picture and of the sound (the
  recorder's own 2.5 Mbit/s and 128 kbit/s): it is for a person to see
  and hear a repetition, and for a tracker to be run on again, and no
  measure of the voice is to be taken from its sound.
- **Nothing is asked of another computer.** The face tracker is
  MediaPipe's Face Landmarker (`@mediapipe/tasks-vision`). Its loader,
  its WebAssembly and its model are copied into the build as they are
  (`frontend/webpack.config.js`, `pages/speech-recording/assets.js`,
  `frontend/models/`) and served by this server. **The package is held at
  version 0.10.35 on purpose:** from 1.0.0 on it sends figures about its
  use to its maker once a minute, with no way to switch that off, and its
  own notice asks for the consent of whoever uses the page. A unit test
  holds the version and looks in the package's program for an address to
  send to; and every scenario of every page fails when the page asks
  anything of a computer that is not this server (`tests/hooks.js`).
- **The tracker works on the processor**, not on the graphics card: the
  two do not give the same numbers, and the processor gives the same ones
  on every computer. The log says which package, which version and which
  model (the SHA-256 of the bytes the tracker was handed) a recording was
  made with.
- **The points kept** are the 40 of the lips as the tracker's own list
  names them, and ten that say where the head is (the corners of the
  eyes, between the eyes, the tip of the nose, the chin, the top of the
  forehead, the sides of the face), each as the tracker gave it: `x` and
  `y` as shares of the picture's width and height, `z` its guess of the
  depth. With them, the 16 numbers of the tracker's matrix of the head.
  Which of them make "how far the lips are apart" is a rule still to be
  written in `open-tests-spec`; what the page shows under "Lips apart"
  is for the eye and is not in the log.
- **Every picture the browser shows is tracked**, recording or not, so
  that a person sees whether the camera finds their mouth before they
  start. The browser says when it has a new picture
  (`requestVideoFrameCallback`) and numbers them; the next is asked for
  only when the one before is done, so a slow computer skips pictures
  and does not fall behind. A step of more than one in the numbers is a
  picture that went by untracked: the page counts them, and the log
  keeps the numbers. A picture the browser names the same moment for as
  the one before, which a browser short of time can do, is passed over
  and counted the same way: the tracker works on pictures in order, and
  a time that stands still stops it.
- **The sound is measured in the audio thread**
  (`drivers/loudness.worklet.js`), in windows that follow one another
  with no sample between them and none in two: for each, the root of the
  mean of the squares of its samples, its largest sample, and the count
  of its first sample. A hundred windows a second; at a rate a hundred
  does not divide, nothing is measured. The microphone is asked for with
  none of the browser's changes for calls (echo and noise taken out,
  loudness evened), which would change the very thing that is measured;
  what the browser says it gives is shown and kept.
- **Two clocks.** A picture's times are of the page's clock
  (`performance.now()`); a window of sound is placed by the browser's
  count of samples, which is exact but is another clock. Once a second
  while a recording runs, and at its start and end, the log keeps how the
  browser says the two stand to each other. **How a picture and a window
  are held against each other is not settled**: the log keeps every time
  the browser tells, and a rule will choose.
- **A recording is of a phrase that is written down**: with none typed,
  nothing is started.
- **The camera's names are not read.** A camera can be named after its
  owner.

#### The three rules on speech

What is made of a recording is decided in `open-tests-spec`
(`speech/spec.md`, of which `docs/speech-spec.md` is a copy), in three
rules, each with cases that are copied to `tests/shared/`. Each rule is
one function of `src/features/`, held to its cases, and the page of the
marks uses all three:

- **The opening of the lips in one picture**
  (`measureLipOpening.js`, with `distanceInPicture.js`): how far apart a
  point on the upper lip and one on the lower are, in measures of the
  face. Which points of the face the four are is the caller's to say.
- **The record between two marks** (`cutRecord.js`): a stated number of
  values, evenly spaced in time from one mark to the other, each on the
  straight line between the two samples around it.
- **The index of a set of records** (`measureSpatiotemporalIndex.js`,
  with `steadyRecord.js`, `stretchRecord.js`, `sizeRecord.js`,
  `spreadOf.js`, `heightOf.js` and `sumOf.js`): how much the repetitions
  differ once each is brought to the same length and the same size.

Each takes its settings from the caller and gives `{ ok: true, ... }` or
`{ ok: false, reason }` with the reason the shared rule names. A setting
that is left out is refused (`hasExactlyKeys.js`), and a whole number is
one however a file wrote it (`isWholeNumber.js`), as the rules say. Where
the marks are put is in no rule: a person puts them, on the page of the
marks.

#### The log of a speech recording

`speech-recording-<day>T<time>Z.jsonl`, JSON Lines as the other logs,
with the same first line but for its `format`,
`open-tests/biofeedback-speech-recording-log`, and the same `visibility`
lines. Its own lines:

| `type` | When | What else it holds |
|---|---|---|
| `asked` | "Turn on" was pressed | `video`, `audio`: what the page asked the browser for |
| `camera-on` | the browser gave both | `video`: `width`, `height`, `frameRate`; `audio`: `sampleRate`, `channelCount`, `echoCancellation`, `noiseSuppression`, `autoGainControl`, `latency` (each `null` when the browser does not say) |
| `tracker-ready` | the face tracker runs | `package`, `packageVersion`, `delegate` (`CPU`), `modelSHA256`, `confidences` (`detection`, `presence`, `tracking`), `points`: the numbers of the 50 points kept, in the order every picture has them; `loadMs` |
| `meter-ready` | the sound is measured | `sampleRate`, `windowSamples` |
| `recording-started` | "Start" was pressed | `number`: which recording of this page, from 1; `phrase` |
| `clock` | at the start and the end of a recording, and every second between | `contextTime`, `performanceTime`: which moment of the sound, in seconds, the browser says is reaching the loudspeaker at which moment of the page's clock; `currentTime`; `baseLatency`, `outputLatency` (seconds, or `null`) |
| `picture` | a picture of a recording was tracked | `presented`: the browser's number of the picture; `captureTime`, `presentationTime`, `mediaTime` (each `null` when the browser does not say); `width`, `height`; `trackMs`: how long the tracking took; `points`: 50 of `[x, y, z]`, or `null` when no face was found; `matrix`: 16 numbers, or `null` |
| `loudness` | a window of sound of a recording was measured | `frame`: the count of its first sample; `rms`, `peak`: between 0 and 1 |
| `recording-ended` | a recording ended | `number`; `reason`: `stopped`, `turned-off`, or why it was lost |
| `video-started` | the recorder was asked to keep the video of a recording; `t` is the moment of the asking, where the video's own time begins | `number`; `mimeType`: the kind of file asked for |
| `video-running` | the browser said the recorder runs; `t` is the time of its saying | `number` |
| `video-ended` | the video was put together, after the recording's end | `number`; `file`: its name; `mimeType`; `bytes`; `sha256`: of its bytes; `videoBitsPerSecond`, `audioBitsPerSecond`: as the recorder says them |
| `video-failed` | the video was not kept | `number`; `reason`: `VIDEO_NOT_WRITTEN_HERE`, `VIDEO_NOT_STARTED` or `VIDEO_NOT_KEPT` |
| `off` | "Turn off" was pressed | |
| `lost` | the camera or the microphone stopped by itself | `reason` |
| `failed` | something did not start, or the tracker stopped | `reason` |

`t` of a `picture` is when the page was told of it; of a `loudness`, when
the measure reached the page, which is later than the sound by an amount
that changes: the window's place in time is its `frame`. A recording
whose video was not asked for has none of the four `video-` lines; one
whose page was closed before the video was put together has
`video-started` and no `video-ended`. This is a first format, kept in
this repository. It holds where the points of a person's lips and face
were, and is to be kept as carefully as a recording of them; the video
is a recording of them.

### The marks (`pages/speech-marks`)

A person opens a saved log of the speech recording, says where each
repetition of the phrase begins and ends, and the page works out the
spatiotemporal index with the three shared rules. The server has no part
in it: the file is read in the page (`drivers/file.js`) and goes nowhere.

- **From a log to a signal.** `parseLog.js` reads the file back into its
  recordings; a recording takes the tracker's `points` and the sound's
  rate from the lines before its start, and one whose end is missing is
  taken as far as it goes. `lipSignal.js` gives one sample for each
  picture with a face: its time and its opening by `measureLipOpening`.
  A picture without a face, without its time, or not later than the one
  before gives no sample and is counted; the gap it leaves is seen by
  the rule that cuts.
- **The page's own choices**, in `context.js`, shown on the page and
  written in every file of marks. The lips are the tracker's points 0
  and 17, the middle of the outer edge of the upper and of the lower
  lip, which is where the laboratory the index comes from sticks its
  markers; the measure of the face is from point 33 to point 263, the
  outer corners of the eyes; the depth is left out; a picture's time is
  `captureTime`, when it was taken, and not when the page was told of
  it. The settings of the cut and of the index are the usual ones of
  `speech/spec.md`, and a test holds them to its tables.
- **The proposal of the marks is a help, and no rule.** `loudnessSignal.js`
  puts each window of sound on the page's clock by the first `clock`
  line of the recording; `findVoice.js` takes as voice what stays above
  the line halfway between the quiet and the loud of that recording
  (pauses under 250 ms joined, at least 300 ms long); `proposeMarks.js`
  looks, from 300 ms before a stretch of voice to 150 ms after it, for
  the moments the lips open fastest, and proposes the first and the last
  of them, which is where the laboratory cuts by hand. Where fewer than
  two are found it proposes the voice's own start and end. On a real
  recording none of this cuts every repetition at the same place of the
  phrase, and the index goes by the marks more than by any other choice:
  the page says so, and nothing is reported from marks a person has not
  looked at. How the sound's clock stands to the pictures' is not
  settled, and no measure is taken from the sound.
- **What the marks give** (`measureMarks.js`). Each pair of marks is cut
  by `cutRecord`; the records that were cut go to
  `measureSpatiotemporalIndex`. A repetition the cut refuses stays in
  the list with its reason and is left out of the index. So does one
  whose record the index would refuse by itself (nothing moves in it):
  the shared rule refuses a whole set for one such record, and whether a
  record is one is asked of that rule, with the record given to it
  twice.
- **The drawing** is an SVG as wide as the recording is long, 200 units
  a second, moved along under its card: the opening, its speed
  (`speedOf.js`) and the loudness, each in a band of its own
  (`tracePoints.js`), with a band and two lines for each repetition. A
  start or an end is chosen by going into its field; a click on the
  drawing puts it there (`timeOfPlace.js`), and the drawing is moved
  along until the chosen one is seen (`scrollToShow.js`). A row of the
  list is made once from the view's template and written again after,
  so a field is not taken away from under the person typing in it.
- **Whether the marks are right is shown, and not only asked.** Under
  the large drawing a small one lays the repetitions over one another
  (`overlayLines.js`), each as the index compares it (`shapeRecord.js`,
  made of the shared rule's own functions; a test holds the spread
  across these shapes to the rule's deviations). Lines that lie on one
  another are repetitions cut at the same moments of the phrase; the
  line of the repetition chosen in the list is drawn heavier, so one
  that goes its own way can be found and its marks moved. Each band in
  the large drawing carries its repetition's number, and the page
  begins with what to do, step by step.
- **The video of the recording, to see and hear a repetition**
  (`drivers/player.js`; `openVideo.js` and the services beside it). A
  recording whose log has a `video-started` line can be given its video.
  The file is read in the page, its SHA-256 is held against the log's
  `video-ended`, and a file with other bytes is refused: marks put by
  the sound of another recording would be wrong, and nothing would show
  it. A log without `video-ended` takes the file the person chooses,
  and the page says it cannot tell. A moment of the recording is the
  moment `(t - video-started.t) / 1000` of the video (`videoTimeOf.js`).
  "Play" on a repetition plays from its start mark and stops when the
  video's time has reached its end mark (`describePlaying.js`). The
  video's time is looked at once for every time the screen is drawn
  again, which stops it within some hundredths of a second; going by
  the pictures the element shows stopped it up to a tenth of a second
  late. A line on the drawing stands where the video is,
  and choosing or moving a mark stops the video at the picture of that
  mark. Showing another recording, or another log, takes the video out.
  How near the video's time is to the points' with a camera is not
  measured: the page and its file say the video serves the eye and the
  ear.
- **No word on whether an index is large or small.** The page gives the
  number, how many repetitions it is made from, the points and the
  settings. A test reads the page's texts for words of a norm.

#### The file of the marks

`speech-marks-<the log's day and time>-<number of the recording>.json`
(a log that was renamed gives `marks-<its name>-<number>.json`), one
JSON object, `format` `open-tests/biofeedback-speech-marks`,
`formatVersion` 1:

| Key | What it holds |
|---|---|
| `savedAt`, `appVersion` | when the file was made, and the version of the pages |
| `recording` | `file`: the log's name; `sha256`: of its bytes; `openedAt`: the log's own; `number`, `phrase`: of the recording in it; `startedAtMs`, `endedAtMs`; `video`: `null` when the recording has none, else `file` and `sha256` as the log names them (`null` where it does not), `startedAtMs`: where the video's time begins, and `open`: whether the video was open in the page when the marks were saved |
| `signal` | `upper`, `lower`, `left`, `right`: the numbers of the tracker's points; `depth`; `time`: which time of a picture was taken |
| `cut`, `index` | the settings given to the two shared rules |
| `marks` | for each repetition `startMs`, `endMs`; `proposed`: the two the page proposed, or `null` when a person added the repetition; `gives`: `durationMs` and `samples`, or `null`; `refused`: why it is left out, or `null` |
| `result` | `index`; `records`: how many repetitions it is made from; `deviations`; `refused`: why there is no index, or `null` |

Times are milliseconds on the log's clock, as `captureTime` is. A mark
that differs from its `proposed` was moved by a person. The file holds
the phrase, and no point of a face, no picture and no sound; with the
log it gives the same index again. Marks put with the video open and
marks put from the lines alone are not the same work, and `open` tells
them apart. It is a first format, kept in this repository,
and it cannot be opened again by the page yet.

## What keeps other sites out

A program that listens on your own computer can be reached by any website
open in your browser. Two hooks answer that:

- `refuseForeignHost` (both servers): a request made for a name that is not
  this computer's, or one listed in `ALLOWED_HOSTS`, is refused. This stops
  a site that points a name of its own at `127.0.0.1`.
- `refuseForeignOrigin` (the actions): an action is answered only to a page
  of this server, told by what the browser itself writes on the request.

Neither is a login. Before either program is put where other people can
reach it, it needs accounts.

## The tests

- `node --test` for the unit tests, with no package: a server is built
  without listening and asked directly.
- Cucumber for the features. The API's are asked over HTTP; the pages' are
  opened in Chrome (`puppeteer-core`, which brings no browser of its own)
  against the real API, started as its own program. No fixed port is used,
  so a run never meets a server you have running.
- A step names an element by its key in `selectors.json` and a text by its
  key in `locales`.
- No test needs a camera or a microphone either.
  `tests/helpers/installFakeCamera.js` answers the page that asks for
  them with a drawing and a steady tone made in the page; the face
  tracker and the measure of the sound then run as they do for a person.
  The drawing has no face: what a picture with a face keeps is in the
  unit tests, and whether the tracker finds a real mouth is tried by a
  person. The video of a recording is written by the browser's real
  recorder from that drawing and tone, and played back in the scenario;
  the video the marks are tried with is made the same way, once, in the
  page of the scenario. No person's video is in the repository.
- The recording the marks are tried on is made up:
  `tests/helpers/makeSpeechLog.js` writes a log as the recording page
  does, of a drawn face whose lips open three times in each repetition
  and a voice that is a number. Where its marks are proposed is known
  from how it is drawn, and its index, 5.847022447656607, is what the
  reference rules of `open-tests-spec` give in Python for the same
  recording and marks. No person's recording is in the repository.
- No test needs a sensor. `tests/helpers/installFakeStrap.js` is what a
  browser's Bluetooth gives a page, made of plain objects: the unit tests
  put it in `navigator.bluetooth` under Node, and the features hand it to
  the page before the page's script runs, then play the strap (send a
  packet, go out of reach, answer late).
