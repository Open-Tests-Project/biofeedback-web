"use strict";

// The rules of the page of the marks that need no browser: how a saved
// recording is read back, which signals are made from it, where marks are
// proposed, what they give, what the page says and what the file of the
// marks holds. The recordings here are made up: tests/helpers/makeSpeechLog.js.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const makeSpeechLog = require("tests/helpers/makeSpeechLog");
const context = require("frontend/pages/speech-marks/context");
const recordingContext = require("frontend/pages/speech-recording/context");
const cutRecord = require("frontend/src/features/cutRecord");
const measureSpatiotemporalIndex = require("frontend/src/features/measureSpatiotemporalIndex");
const spreadOf = require("frontend/src/features/spreadOf");
const addMark = require("frontend/pages/speech-marks/src/features/addMark");
const buildMarksFile = require("frontend/pages/speech-marks/src/features/buildMarksFile");
const describePlaying = require("frontend/pages/speech-marks/src/features/describePlaying");
const describeVideo = require("frontend/pages/speech-marks/src/features/describeVideo");
const videoTimeOf = require("frontend/pages/speech-marks/src/features/videoTimeOf");
const chartTicks = require("frontend/pages/speech-marks/src/features/chartTicks");
const describeBand = require("frontend/pages/speech-marks/src/features/describeBand");
const describeHint = require("frontend/pages/speech-marks/src/features/describeHint");
const describeIndex = require("frontend/pages/speech-marks/src/features/describeIndex");
const describeLog = require("frontend/pages/speech-marks/src/features/describeLog");
const describeRepetition = require("frontend/pages/speech-marks/src/features/describeRepetition");
const findVoice = require("frontend/pages/speech-marks/src/features/findVoice");
const lipSignal = require("frontend/pages/speech-marks/src/features/lipSignal");
const loudnessSignal = require("frontend/pages/speech-marks/src/features/loudnessSignal");
const measureMarks = require("frontend/pages/speech-marks/src/features/measureMarks");
const overlayLines = require("frontend/pages/speech-marks/src/features/overlayLines");
const parseLog = require("frontend/pages/speech-marks/src/features/parseLog");
const placeOfTime = require("frontend/pages/speech-marks/src/features/placeOfTime");
const proposeMarks = require("frontend/pages/speech-marks/src/features/proposeMarks");
const readSeconds = require("frontend/pages/speech-marks/src/features/readSeconds");
const removeMark = require("frontend/pages/speech-marks/src/features/removeMark");
const scrollToShow = require("frontend/pages/speech-marks/src/features/scrollToShow");
const setMarkTime = require("frontend/pages/speech-marks/src/features/setMarkTime");
const shapeRecord = require("frontend/pages/speech-marks/src/features/shapeRecord");
const speedOf = require("frontend/pages/speech-marks/src/features/speedOf");
const timeOfPlace = require("frontend/pages/speech-marks/src/features/timeOfPlace");
const tracePoints = require("frontend/pages/speech-marks/src/features/tracePoints");
const writeSeconds = require("frontend/pages/speech-marks/src/features/writeSeconds");

const FIRST = JSON.stringify({ format: "open-tests/biofeedback-speech-recording-log", formatVersion: 1, openedAt: "2027-01-01T10:20:30.456Z", appVersion: "0.1.0" });

function near(value, wanted) {
    assert.ok(Math.abs(value - wanted) <= 1e-9, value + " is not near " + wanted);
}

function usual() {
    const log = parseLog(makeSpeechLog());
    const recording = log.data.recordings[0];
    const lips = lipSignal({ recording: recording, signal: context.signal });
    const loudness = loudnessSignal(recording);
    return { log: log.data, recording: recording, lips: lips, loudness: loudness };
}

// The usual values the shared description gives in a table, by the setting's name.
function usualInSpec() {
    const spec = fs.readFileSync(path.resolve(process.cwd(), "..", "docs", "speech-spec.md"), "utf8");
    const found = {};
    for (const match of spec.matchAll(/^\| `([A-Za-z]+)` \|.*\| `?([a-z0-9-]+)`? \|$/gm)) {
        found[match[1]] = /^\d+$/.test(match[2]) ? Number(match[2]) : match[2];
    }
    return found;
}

test("the page works with the usual settings of the shared rules, and with points the recording keeps", function () {
    const inSpec = usualInSpec();
    assert.deepEqual(Object.keys(inSpec).sort(), ["depth", "divisor", "firstPoint", "longestGapMs", "order", "points", "step", "values"]);
    assert.deepEqual(context.index, { points: inSpec.points, firstPoint: inSpec.firstPoint, step: inSpec.step, order: inSpec.order, divisor: inSpec.divisor });
    assert.deepEqual(context.cut, { values: inSpec.values, longestGapMs: inSpec.longestGapMs });
    assert.equal(context.signal.depth, inSpec.depth);
    assert.deepEqual(context.signal, { upper: 0, lower: 17, left: 33, right: 263, depth: "left-out", time: "captureTime" });
    for (const name of ["upper", "lower", "left", "right"]) {
        assert.ok(recordingContext.points.includes(context.signal[name]), name);
    }
    // The three bands of the drawing lie one under the other, above the seconds.
    const bands = [context.bands.lips, context.bands.speed, context.bands.loudness];
    assert.ok(bands[0].top + bands[0].height <= bands[1].top && bands[1].top + bands[1].height <= bands[2].top);
    assert.ok(bands[2].top + bands[2].height <= context.ticksAt && context.ticksAt <= context.chartHeight);
});

test("a saved recording is read back with its pictures, its windows of sound and its clock", function () {
    const log = parseLog(makeSpeechLog());
    assert.equal(log.ok, true);
    assert.equal(log.data.openedAt, "2027-01-01T10:20:30.456Z");
    assert.equal(log.data.appVersion, "0.1.0");
    assert.equal(log.data.recordings.length, 1);
    const recording = log.data.recordings[0];
    assert.equal(recording.number, 1);
    assert.equal(recording.phrase, "Buy Bobby a puppy");
    assert.equal(recording.startedAt, 5000);
    assert.equal(recording.endedAt, 14030);
    assert.deepEqual(recording.points, recordingContext.points);
    assert.equal(recording.sampleRate, 48000);
    assert.equal(recording.pictures.length, 226);
    assert.equal(recording.windows.length, 901);
    assert.equal(recording.clocks.length, 1);
    assert.equal(recording.pictures[0].captureTime, 5000);
    // Lines that end as Windows ends them, and empty lines, change nothing.
    assert.deepEqual(parseLog("\r\n" + makeSpeechLog().split("\n").join("\r\n\r\n")), log);
});

test("a file that is no recording is refused with its reason", function () {
    assert.deepEqual(parseLog(""), { ok: false, reason: "not-a-log" });
    assert.deepEqual(parseLog("  \n \n"), { ok: false, reason: "not-a-log" });
    assert.deepEqual(parseLog("a letter to someone"), { ok: false, reason: "not-a-log" });
    assert.deepEqual(parseLog(FIRST + "\n{\"type\": \"asked\"\n"), { ok: false, reason: "not-a-log" });
    for (const line of ["null", "3", "\"a text\"", "[1, 2]"]) {
        assert.deepEqual(parseLog(FIRST + "\n" + line + "\n"), { ok: false, reason: "not-a-log" }, line);
        assert.deepEqual(parseLog(line + "\n"), { ok: false, reason: "not-a-log" }, line);
    }
    assert.deepEqual(parseLog("{\"format\":\"open-tests/biofeedback-sensor-log\",\"formatVersion\":1}\n"), { ok: false, reason: "not-a-log" });
    assert.deepEqual(parseLog("{\"formatVersion\":1}\n"), { ok: false, reason: "not-a-log" });
    assert.deepEqual(parseLog(FIRST.replace("\"formatVersion\":1", "\"formatVersion\":2") + "\n"), { ok: false, reason: "version" });
    assert.deepEqual(parseLog(FIRST.replace("\"formatVersion\":1", "\"formatVersion\":\"1\"") + "\n"), { ok: false, reason: "version" });
    assert.deepEqual(parseLog(FIRST + "\n"), { ok: false, reason: "no-recording" });
    // A camera that was turned on and off with nothing recorded, and a start that has no time.
    assert.deepEqual(parseLog(FIRST + "\n{\"type\":\"asked\",\"t\":1}\n{\"type\":\"picture\",\"t\":2}\n{\"type\":\"recording-ended\",\"t\":3}\n{\"type\":\"recording-started\",\"number\":1}\n"), { ok: false, reason: "no-recording" });
});

test("each recording of a file takes the tracker's points and the sound's rate that stood before it", function () {
    const lines = [
        FIRST,
        { type: "picture", t: 50, captureTime: 40 },
        { type: "tracker-ready", t: 100, points: [0, 17, 33, 263] },
        { type: "tracker-ready", t: 101, points: "none" },
        { type: "meter-ready", t: 110, sampleRate: 48000 },
        { type: "meter-ready", t: 111, sampleRate: "fast" },
        { type: "recording-started", t: 200, number: 1, phrase: "One" },
        { type: "clock", t: 200, contextTime: 0.1, performanceTime: 200 },
        { type: "picture", t: 240, captureTime: 210 },
        { type: "loudness", t: 250, frame: 480, rms: 0.1 },
        { type: "visibility", t: 255 },
        { type: "picture", captureTime: 250 },
        { type: "recording-ended", t: 300, number: 1, reason: "stopped" },
        { type: "picture", t: 340, captureTime: 310 },
        { type: "tracker-ready", t: 400, points: [17, 0, 263, 33] },
        { type: "meter-ready", t: 410, sampleRate: 44100 },
        { type: "recording-started", t: 500, number: 2, phrase: 7 },
        { type: "recording-ended", number: 2 },
        { type: "picture", t: 540, captureTime: 510 },
        { type: "loudness", t: 520, frame: 960, rms: 0.1 }
    ];
    const log = parseLog(lines.map(function written(line) {
        return typeof line === "string" ? line : JSON.stringify(line);
    }).join("\n"));
    assert.equal(log.ok, true);
    assert.deepEqual(log.data.recordings.map(function short(recording) {
        return [recording.number, recording.phrase, recording.startedAt, recording.endedAt, recording.points, recording.sampleRate,
            recording.pictures.length, recording.windows.length, recording.clocks.length];
    }), [
        [1, "One", 200, 300, [0, 17, 33, 263], 48000, 1, 1, 1],
        // The page was closed while it recorded: the recording goes as far as its last line.
        [2, "", 500, 540, [17, 0, 263, 33], 44100, 1, 1, 0]
    ]);
    // A recording before any tracker or meter said what it was knows neither.
    const bare = parseLog(FIRST + "\n" + JSON.stringify({ type: "recording-started", t: 5, number: 1, phrase: "One" }) + "\n");
    assert.equal(bare.data.recordings[0].points, null);
    assert.equal(bare.data.recordings[0].sampleRate, null);
    assert.equal(bare.data.recordings[0].endedAt, 5);
});

test("the opening of the lips is taken from each picture by the shared rule, at the time the picture was taken", function () {
    const made = usual();
    assert.equal(made.lips.ok, true);
    assert.equal(made.lips.samples.length, 226);
    assert.equal(made.lips.withoutFace, 0);
    assert.equal(made.lips.notTaken, 0);
    // Closed before the first repetition; the first opening is 0.30 high, at its middle.
    assert.equal(made.lips.samples[0][0], 5000);
    near(made.lips.samples[0][1], 0.05);
    assert.equal(made.lips.samples[30][0], 6200);
    near(made.lips.samples[30][1], 0.35);
    // The time the page was told of the picture, when that is asked for.
    const told = lipSignal({ recording: made.recording, signal: Object.assign({}, context.signal, { time: "t" }) });
    assert.equal(told.samples[0][0], 5025);
    // The depth is counted only when asked for: the two lips are not equally deep here.
    const deep = lipSignal({ recording: made.recording, signal: Object.assign({}, context.signal, { depth: "counted" }) });
    assert.ok(deep.samples[0][1] > made.lips.samples[0][1]);
    near(deep.samples[0][1], Math.hypot(0.05 * 128, 0.01 * 640) / Math.hypot(128, 0));
    // The points are looked up by their number in the order the log names.
    const turned = parseLog(makeSpeechLog({ points: recordingContext.points.slice().reverse() })).data.recordings[0];
    assert.deepEqual(lipSignal({ recording: turned, signal: context.signal }), made.lips);
});

test("a picture without a face, without its time or out of order gives no sample, and is counted", function () {
    const log = parseLog(makeSpeechLog({ recordings: [Object.assign({}, makeSpeechLog.USUAL, { withoutFace: [3, 4], missing: [10] })] }));
    const recording = log.data.recordings[0];
    const lips = lipSignal({ recording: recording, signal: context.signal });
    assert.equal(recording.pictures.length, 225);
    assert.equal(lips.samples.length, 223);
    assert.equal(lips.withoutFace, 2);
    assert.equal(lips.notTaken, 0);
    assert.deepEqual(lips.samples.slice(2, 4).map(function time(sample) {
        return sample[0];
    }), [5080, 5200]);

    // A picture the rule refuses, one whose time is missing, one as early as the one before.
    recording.pictures[20].width = 0;
    recording.pictures[21].captureTime = null;
    recording.pictures[23].captureTime = recording.pictures[22].captureTime;
    recording.pictures[24].captureTime = recording.pictures[22].captureTime - 1;
    const after = lipSignal({ recording: recording, signal: context.signal });
    assert.equal(after.samples.length, 219);
    assert.equal(after.withoutFace, 2);
    assert.equal(after.notTaken, 4);
    for (let place = 1; place < after.samples.length; place += 1) {
        assert.ok(after.samples[place][0] > after.samples[place - 1][0]);
    }
    // A first picture without its time, or with a text for it, is no sample either.
    recording.pictures[0].captureTime = null;
    recording.pictures[1].captureTime = "5040";
    const first = lipSignal({ recording: recording, signal: context.signal });
    assert.equal(first.notTaken, 6);
    assert.equal(first.samples[0][0], 5080);
});

test("a recording that does not hold the points asked for gives no signal", function () {
    const recording = parseLog(makeSpeechLog({ points: [0, 17, 33] })).data.recordings[0];
    assert.deepEqual(lipSignal({ recording: recording, signal: context.signal }), { ok: false, reason: "points" });
    recording.points = null;
    assert.deepEqual(lipSignal({ recording: recording, signal: context.signal }), { ok: false, reason: "points" });
    for (const name of ["upper", "lower", "left", "right"]) {
        const made = parseLog(makeSpeechLog()).data.recordings[0];
        const signal = Object.assign({}, context.signal);
        signal[name] = 999;
        assert.deepEqual(lipSignal({ recording: made, signal: signal }), { ok: false, reason: "points" }, name);
    }
});

test("the loudness is in decibels, at the window's own time brought to the page's clock", function () {
    const made = usual();
    assert.equal(made.loudness.length, 901);
    // The made-up sound's clock is 3 s behind the page's: a window is where the page was told of it.
    assert.equal(made.loudness[0][0], 5000);
    near(made.loudness[0][1], -60);
    assert.equal(made.loudness[100][0], 6000);
    near(made.loudness[100][1], -20);

    const recording = {
        sampleRate: 48000,
        clocks: [{ t: 1 }, { t: 2, contextTime: 2, performanceTime: 2500 }, { t: 3, contextTime: 0, performanceTime: 0 }],
        windows: [{ t: 9000, frame: 96000, rms: 1 }, { t: 9001, frame: 96480, rms: 0 }, { t: 9002, frame: 96960 }, { t: 9003, rms: 0.01 }]
    };
    // 96000 samples at 48000 a second are 2 s of the sound's clock, which the first clock line puts at 2500 ms.
    assert.deepEqual(loudnessSignal(recording), [[2500, 0], [2510, -180], [9003, -40]]);
    // Without what the browser said of the clocks, or without the rate, the time the page was told.
    assert.deepEqual(loudnessSignal(Object.assign({}, recording, { clocks: [{ t: 1 }] })), [[9000, 0], [9001, -180], [9003, -40]]);
    assert.deepEqual(loudnessSignal(Object.assign({}, recording, { sampleRate: null })), [[9000, 0], [9001, -180], [9003, -40]]);
    assert.deepEqual(loudnessSignal(Object.assign({}, recording, { sampleRate: 0 })), [[9000, 0], [9001, -180], [9003, -40]]);
    assert.deepEqual(loudnessSignal(Object.assign({}, recording, { clocks: [{ contextTime: "2", performanceTime: 2500 }] }))[0], [9000, 0]);
    assert.deepEqual(loudnessSignal(Object.assign({}, recording, { clocks: [{ contextTime: 2, performanceTime: "2500" }] }))[0], [9000, 0]);
});

test("the speed of a signal is its change over a second, halfway between two samples", function () {
    assert.deepEqual(speedOf([]), []);
    assert.deepEqual(speedOf([[0, 1]]), []);
    assert.deepEqual(speedOf([[0, 1], [40, 1.5], [100, 0.9], [110, 0.9]]), [[20, 12.5], [70, (0.9 - 1.5) / 60 * 1000], [105, 0]]);
});

test("a voice is found where the loudness stays above the line between the room's and its own", function () {
    assert.deepEqual(findVoice([]), []);
    assert.deepEqual(findVoice(usual().loudness), [[6000, 7200], [8000, 9200], [10000, 11200], [12000, 13200]]);

    function loudness(levels) {
        return levels.map(function sample(level, place) {
            return [place * 10, level];
        });
    }
    function stretch(count, level) {
        return new Array(count).fill(level);
    }
    // A pause of 240 ms is inside a phrase, one of 250 ms is between two.
    assert.deepEqual(findVoice(loudness([].concat(stretch(50, -60), stretch(40, -20), stretch(24, -60), stretch(40, -20), stretch(50, -60)))), [[500, 1540]]);
    assert.deepEqual(findVoice(loudness([].concat(stretch(50, -60), stretch(40, -20), stretch(25, -60), stretch(40, -20), stretch(50, -60)))), [[500, 900], [1150, 1550]]);
    // A sound of 290 ms is no phrase, one of 300 ms is.
    assert.deepEqual(findVoice(loudness([].concat(stretch(50, -60), stretch(29, -20), stretch(50, -60), stretch(30, -20), stretch(50, -60)))), [[1290, 1590]]);
    // A voice that is still heard when the recording ends goes to its last window.
    assert.deepEqual(findVoice(loudness([].concat(stretch(60, -60), stretch(40, -20)))), [[600, 990]]);
    // A window on the line itself is not above it, and a room that never changes has no voice.
    assert.deepEqual(findVoice(loudness([].concat(stretch(50, -60), stretch(40, -40), stretch(50, -60), stretch(40, -20), stretch(50, -60)))), [[1400, 1800]]);
    assert.deepEqual(findVoice(loudness(stretch(100, -30))), []);
    // A voice ends at the first window that is on the line or under it.
    assert.deepEqual(findVoice(loudness([].concat(stretch(50, -60), stretch(40, -20), stretch(30, -40), stretch(50, -60)))), [[500, 900]]);
    // The room is the quiet tenth and the voice the loud twentieth, and not the other way round:
    // a few windows of silence and ten of a murmur do not move the line.
    assert.deepEqual(findVoice(loudness([].concat(stretch(8, -90), stretch(51, -60), stretch(10, -50), stretch(31, -20)))), [[690, 990]]);
    // The line goes by the recording's own quiet and loud: the same voice, all of it 30 dB fainter.
    assert.deepEqual(findVoice(loudness([].concat(stretch(50, -90), stretch(40, -50), stretch(50, -90)))), [[500, 900]]);
});

test("marks are proposed at the fastest point of the first opening and of the last", function () {
    const made = usual();
    const voice = findVoice(made.loudness);
    // An opening of 400 ms opens fastest 100 ms after its start; the last begins 800 ms after the first.
    assert.deepEqual(proposeMarks({ lips: made.lips.samples, voice: voice }), [
        { startMs: 6100, endMs: 6900 }, { startMs: 8100, endMs: 8900 }, { startMs: 10100, endMs: 10900 }, { startMs: 12100, endMs: 12900 }
    ]);
    assert.deepEqual(proposeMarks({ lips: made.lips.samples, voice: [] }), []);
    assert.deepEqual(proposeMarks({ lips: [], voice: voice }), []);
    assert.deepEqual(proposeMarks({ lips: [[6000, 0.1]], voice: voice }), []);
    // The lips begin to move before the voice is heard, and may end after it: 300 ms before, 150 ms after.
    assert.deepEqual(proposeMarks({ lips: made.lips.samples, voice: [[6400, 6750]] }), [{ startMs: 6100, endMs: 6900 }]);
    assert.deepEqual(proposeMarks({ lips: made.lips.samples, voice: [[6401, 6749]] }), [{ startMs: 6401, endMs: 6749 }]);
    // An opening less than 35 % as fast as the fastest one around is not counted.
    const small = parseLog(makeSpeechLog({ recordings: [Object.assign({}, makeSpeechLog.USUAL, { repetitions: [{ atMs: 1000, openingMs: 400, heights: [0.30, 0.25, 0.10] }] })] }));
    const smallLips = lipSignal({ recording: small.data.recordings[0], signal: context.signal });
    assert.deepEqual(proposeMarks({ lips: smallLips.samples, voice: [[6000, 7200]] }), [{ startMs: 6100, endMs: 6500 }]);
    // One 40 % as fast is.
    const enough = parseLog(makeSpeechLog({ recordings: [Object.assign({}, makeSpeechLog.USUAL, { repetitions: [{ atMs: 1000, openingMs: 400, heights: [0.30, 0.25, 0.12] }] })] }));
    const enoughLips = lipSignal({ recording: enough.data.recordings[0], signal: context.signal });
    assert.deepEqual(proposeMarks({ lips: enoughLips.samples, voice: [[6000, 7200]] }), [{ startMs: 6100, endMs: 6900 }]);
});

test("where the lips show fewer than two openings, the voice's own start and end are proposed", function () {
    const made = usual();
    // The lips closed all the while a voice is heard; and one opening only.
    assert.deepEqual(proposeMarks({ lips: made.lips.samples, voice: [[7500, 7700]] }), [{ startMs: 7500, endMs: 7700 }]);
    assert.deepEqual(proposeMarks({ lips: made.lips.samples, voice: [[6000, 6250]] }), [{ startMs: 6000, endMs: 6250 }]);
    // As far as the lips' signal reaches, and nothing where it does not reach.
    assert.deepEqual(proposeMarks({ lips: made.lips.samples, voice: [[4000, 5500], [13900, 15000], [1000, 2000], [20000, 21000], [14000, 15000]] }), [
        { startMs: 5000, endMs: 5500 }, { startMs: 13900, endMs: 14000 }
    ]);
    // Lips that close and stand still: standing still is no opening.
    assert.deepEqual(proposeMarks({ lips: [[0, 0.5], [40, 0.25], [80, 0.25], [120, 0.125], [160, 0.125]], voice: [[0, 160]] }), [{ startMs: 0, endMs: 160 }]);
    // One opening that is as fast for two samples is one opening, and not two.
    assert.deepEqual(proposeMarks({ lips: [[0, 0], [40, 0.125], [80, 0.625], [120, 1.125], [160, 1.25]], voice: [[0, 160]] }), [{ startMs: 0, endMs: 160 }]);
    // Lips that only close: no opening is fast at all.
    assert.deepEqual(proposeMarks({ lips: [[0, 0.5], [40, 0.4], [80, 0.3], [120, 0.2]], voice: [[0, 120]] }), [{ startMs: 0, endMs: 120 }]);
    // The fastest point can be the first or the last of the signal.
    assert.deepEqual(proposeMarks({ lips: [[0, 0.1], [40, 0.5], [80, 0.5], [120, 0.5], [160, 0.9]], voice: [[0, 160]] }), [{ startMs: 20, endMs: 140 }]);
    // Two samples as fast as each other are one fastest point, the earlier.
    assert.deepEqual(proposeMarks({ lips: [[0, 0.125], [40, 0.25], [80, 0.75], [120, 1.25], [160, 1.25], [200, 2], [240, 2]], voice: [[0, 240]] }), [{ startMs: 60, endMs: 180 }]);
});

test("the marks give a record each by the shared rule, and the index of those that were taken", function () {
    const made = usual();
    const marks = proposeMarks({ lips: made.lips.samples, voice: findVoice(made.loudness) });
    const measured = measureMarks({ samples: made.lips.samples, marks: marks, cut: context.cut, index: context.index });
    assert.deepEqual(measured.repetitions, new Array(4).fill({ ok: true, durationMs: 800, samples: 20 }));
    assert.equal(measured.index.ok, true);
    assert.equal(measured.index.records, 4);
    assert.equal(measured.index.deviations.length, 50);
    // The same recording and marks given to the reference rules of the shared
    // repository, in Python, gave 5.847022447656607.
    near(measured.index.index, 5.847022447656607);
    // It is the two shared rules one after the other, and nothing else.
    const records = marks.map(function cut(mark) {
        return cutRecord(context.cut, made.lips.samples, mark.startMs, mark.endMs).values;
    });
    assert.deepEqual(measured.index, measureSpatiotemporalIndex(context.index, records));
    assert.deepEqual(measured.records, records);

    // A repetition that is refused stays in the list with its reason and is left out of the index.
    // So does one in which the lips do not move: the shared rule would refuse the whole set for it.
    const withRefused = marks.slice(0, 2).concat([{ startMs: 9000, endMs: 9000 }, { startMs: 100, endMs: 6000 }, { startMs: 9300, endMs: 9900 }], marks.slice(2));
    const second = measureMarks({ samples: made.lips.samples, marks: withRefused, cut: context.cut, index: context.index });
    assert.deepEqual(second.repetitions.map(function short(given) {
        return given.ok ? "taken" : given.reason;
    }), ["taken", "taken", "no-length", "outside", "flat-record", "taken", "taken"]);
    assert.deepEqual(second.repetitions[4], { ok: false, reason: "flat-record" });
    // A repetition that is left out has no record, in its own place of the list.
    assert.deepEqual(second.records.map(function has(record) {
        return record !== null;
    }), [true, true, false, false, false, true, true]);
    assert.deepEqual(second.records[5], records[2]);
    assert.deepEqual(second.index, measured.index);
    assert.equal(measureSpatiotemporalIndex(context.index, records.concat([cutRecord(context.cut, made.lips.samples, 9300, 9900).values])).reason, "flat-record");
    // Settings the index refuses are said of every repetition and of the index.
    const wrong = measureMarks({ samples: made.lips.samples, marks: marks, cut: context.cut, index: Object.assign({}, context.index, { step: 0 }) });
    assert.deepEqual(wrong, { repetitions: new Array(4).fill({ ok: false, reason: "step" }), records: [null, null, null, null], index: { ok: false, reason: "step" } });

    // Fewer than two records give no index, and say why.
    assert.deepEqual(measureMarks({ samples: made.lips.samples, marks: marks.slice(0, 1), cut: context.cut, index: context.index }).index, { ok: false, reason: "too-few-records" });
    assert.deepEqual(measureMarks({ samples: made.lips.samples, marks: [], cut: context.cut, index: context.index }), { repetitions: [], records: [], index: { ok: false, reason: "too-few-records" } });
    // The same repetition four times differs from itself by nothing.
    const same = measureMarks({ samples: made.lips.samples, marks: new Array(4).fill(marks[0]), cut: context.cut, index: context.index });
    assert.equal(same.index.index, 0);
});

test("a repetition is drawn as the index compares it: the spread across the shapes is the index's own", function () {
    const made = usual();
    const marks = proposeMarks({ lips: made.lips.samples, voice: findVoice(made.loudness) });
    for (const order of ["time-first", "size-first"]) {
        for (const divisor of ["one-less", "count"]) {
            const index = Object.assign({}, context.index, { order: order, divisor: divisor });
            const measured = measureMarks({ samples: made.lips.samples, marks: marks, cut: context.cut, index: index });
            const shapes = measured.records.map(function shaped(record) {
                return shapeRecord(record, index);
            });
            const deviations = [];
            for (let point = index.firstPoint; point <= index.points; point += index.step) {
                deviations.push(spreadOf(shapes.map(function at(shape) {
                    return shape[point - 1];
                }), divisor === "one-less"));
            }
            assert.equal(shapes[0].length, 1000);
            assert.deepEqual(deviations, measured.index.deviations, order + ", " + divisor);
        }
    }
    // The settings change what is drawn: the two orders do not give the same shape.
    const record = measureMarks({ samples: made.lips.samples, marks: marks, cut: { values: 50, longestGapMs: 50 }, index: context.index }).records[0];
    assert.notDeepEqual(shapeRecord(record, context.index), shapeRecord(record, Object.assign({}, context.index, { order: "size-first" })));
});

test("the repetitions are laid over one another on one scale, each from the left edge to the right", function () {
    const index = { points: 5, firstPoint: 1, step: 1, order: "time-first", divisor: "count" };
    // Three records of five values. Sized, the first runs from -1.414 to 1.414, and the third is the first upside down.
    const records = [[0, 1, 2, 3, 4], null, [8, 6, 4, 2, 0]];
    const lines = overlayLines({ records: records, index: index, width: 400, height: 100, drawn: 5 });
    assert.deepEqual(lines, [
        "0.0,100.0 100.0,75.0 200.0,50.0 300.0,25.0 400.0,0.0",
        null,
        "0.0,0.0 100.0,25.0 200.0,50.0 300.0,75.0 400.0,100.0"
    ]);
    // Fewer points drawn than a shape has: the first and the last are among them.
    assert.deepEqual(overlayLines({ records: records, index: index, width: 400, height: 100, drawn: 3 })[0], "0.0,100.0 200.0,50.0 400.0,0.0");
    // One scale for all: a record that reaches less far from its mean than another is drawn inside it.
    const together = overlayLines({ records: [[0, 0, 0, 0, 4], [0, 4, 0, 4, 0]], index: index, width: 400, height: 100, drawn: 5 });
    assert.deepEqual(together[0].split(" ")[4], "400.0,0.0");
    assert.ok(Number(together[1].split(" ")[1].split(",")[1]) > 0);
    assert.deepEqual(overlayLines({ records: [], index: index, width: 400, height: 100, drawn: 5 }), []);
    assert.deepEqual(overlayLines({ records: [null], index: index, width: 400, height: 100, drawn: 5 }), [null]);
    // The made-up recording: four lines of 200 points, inside the drawing.
    const made = usual();
    const measured = measureMarks({ samples: made.lips.samples, marks: proposeMarks({ lips: made.lips.samples, voice: findVoice(made.loudness) }), cut: context.cut, index: context.index });
    const drawn = overlayLines(Object.assign({ records: measured.records, index: context.index }, context.overlay));
    assert.equal(drawn.length, 4);
    for (const line of drawn) {
        const points = line.split(" ");
        assert.equal(points.length, 200);
        assert.equal(points[0].split(",")[0], "0.0");
        assert.equal(points[199].split(",")[0], "600.0");
        for (const point of points) {
            const down = Number(point.split(",")[1]);
            assert.ok(down >= 0 && down <= 100, point);
        }
    }
});

test("a picture missing between two marks leaves that repetition out", function () {
    const log = parseLog(makeSpeechLog({ recordings: [Object.assign({}, makeSpeechLog.USUAL, { missing: [80] })] }));
    const lips = lipSignal({ recording: log.data.recordings[0], signal: context.signal });
    const marks = [{ startMs: 6100, endMs: 6900 }, { startMs: 8100, endMs: 8900 }, { startMs: 10100, endMs: 10900 }];
    const measured = measureMarks({ samples: lips.samples, marks: marks, cut: context.cut, index: context.index });
    assert.deepEqual(measured.repetitions.map(function short(given) {
        return given.ok ? "taken" : given.reason;
    }), ["taken", "gap", "taken"]);
    assert.equal(measured.index.records, 2);
});

test("a mark is moved, added and removed without changing the list that was given", function () {
    const marks = [
        { startMs: 100, endMs: 200, proposed: { startMs: 100, endMs: 200 } },
        { startMs: 300, endMs: 400, proposed: null }
    ];
    const before = JSON.stringify(marks);
    assert.deepEqual(setMarkTime({ marks: marks, place: 0, side: "start", ms: 150 }), [
        { startMs: 150, endMs: 200, proposed: { startMs: 100, endMs: 200 } }, marks[1]
    ]);
    assert.deepEqual(setMarkTime({ marks: marks, place: 1, side: "end", ms: 450.5 }), [marks[0], { startMs: 300, endMs: 450.5, proposed: null }]);
    assert.deepEqual(setMarkTime({ marks: marks, place: 5, side: "end", ms: 1 }), marks);

    // A new mark goes where its start puts it, after one that starts at the same time.
    assert.deepEqual(addMark({ marks: marks, startMs: 250, endMs: 280 }), { marks: [marks[0], { startMs: 250, endMs: 280, proposed: null }, marks[1]], place: 1 });
    assert.deepEqual(addMark({ marks: marks, startMs: 0, endMs: 50 }).place, 0);
    assert.deepEqual(addMark({ marks: marks, startMs: 300, endMs: 350 }).place, 2);
    assert.deepEqual(addMark({ marks: marks, startMs: 900, endMs: 950 }).marks.length, 3);
    assert.deepEqual(addMark({ marks: [], startMs: 900, endMs: 950 }), { marks: [{ startMs: 900, endMs: 950, proposed: null }], place: 0 });

    assert.deepEqual(removeMark({ marks: marks, place: 0 }), [marks[1]]);
    assert.deepEqual(removeMark({ marks: marks, place: 1 }), [marks[0]]);
    assert.deepEqual(removeMark({ marks: marks, place: 2 }), marks);
    assert.equal(JSON.stringify(marks), before);
});

test("a time is typed and shown as seconds from the start of the recording", function () {
    assert.deepEqual(readSeconds("1.5", 5000), { ok: true, ms: 6500 });
    assert.deepEqual(readSeconds(" 0 ", 5000), { ok: true, ms: 5000 });
    assert.deepEqual(readSeconds("-0.25", 5000), { ok: true, ms: 4750 });
    for (const written of ["", "   ", "soon", "1,5", "Infinity", "NaN"]) {
        assert.deepEqual(readSeconds(written, 5000), { ok: false }, written);
    }
    assert.equal(writeSeconds(6100, 5000), "1.100");
    assert.equal(writeSeconds(5000, 5000), "0.000");
    assert.equal(writeSeconds(6133.3333, 5000), "1.133");
    assert.equal(writeSeconds(4750, 5000), "-0.250");
    // What is shown is read back as the same time, to the thousandth of a second shown.
    assert.deepEqual(readSeconds(writeSeconds(6133.3333, 5000), 5000), { ok: true, ms: 6133 });
});

test("a time has its place in the drawing and a place its time", function () {
    assert.equal(placeOfTime(5000, 5000, 200), 0);
    assert.equal(placeOfTime(6500, 5000, 200), 300);
    assert.equal(placeOfTime(4500, 5000, 200), -100);
    assert.equal(timeOfPlace(0, 5000, 200), 5000);
    assert.equal(timeOfPlace(300, 5000, 200), 6500);
    assert.equal(timeOfPlace(placeOfTime(6133, 5000, 200), 5000, 200), 6133);
    assert.deepEqual(chartTicks({ fromMs: 5000, toMs: 7000, unitsASecond: 200 }), [
        { place: 0, line: { textKey: "marks_tick", values: { value: 0 } } },
        { place: 200, line: { textKey: "marks_tick", values: { value: 1 } } },
        { place: 400, line: { textKey: "marks_tick", values: { value: 2 } } }
    ]);
    assert.equal(chartTicks({ fromMs: 5000, toMs: 6999, unitsASecond: 200 }).length, 2);
    assert.equal(chartTicks({ fromMs: 5000, toMs: 5000, unitsASecond: 200 }).length, 1);
});

test("the drawing is moved along only when the chosen place is not seen", function () {
    // 600 wide are seen from 1000 on: a place from 1060 to 1540 is seen well enough.
    for (const place of [1060, 1300, 1540]) {
        assert.equal(scrollToShow({ place: place, from: 1000, shown: 600 }), 1000, String(place));
    }
    // Otherwise the place comes a third of the way along what is seen.
    assert.equal(scrollToShow({ place: 1059, from: 1000, shown: 600 }), 859);
    assert.equal(scrollToShow({ place: 1541, from: 1000, shown: 600 }), 1341);
    assert.equal(scrollToShow({ place: 4000, from: 0, shown: 600 }), 3800);
    // Never further back than the start of the drawing.
    assert.equal(scrollToShow({ place: 50, from: 1000, shown: 600 }), 0);
    assert.equal(scrollToShow({ place: 30, from: 0, shown: 600 }), 0);
});

test("a signal is drawn in its band, its largest value at the top", function () {
    const inputs = { fromMs: 1000, unitsASecond: 200, top: 10, height: 100 };
    assert.equal(tracePoints(Object.assign({ samples: [[1000, 2], [1500, 4], [2000, 3]] }, inputs)), "0.0,110.0 100.0,10.0 200.0,60.0");
    // A signal that never changes goes through the middle; one with no sample draws nothing.
    assert.equal(tracePoints(Object.assign({ samples: [[1000, 7], [1040, 7]] }, inputs)), "0.0,60.0 8.0,60.0");
    assert.equal(tracePoints(Object.assign({ samples: [] }, inputs)), "");
    assert.equal(tracePoints(Object.assign({ samples: [[1000, -60], [1010, -20]] }, inputs)), "0.0,110.0 2.0,10.0");
});

test("the page says which file is open, or why none is", function () {
    const unknown = { textKey: "marks_unknown", values: {} };
    const none = describeLog({ state: "none", failure: null, name: null, recordings: [], recording: null, lips: null });
    assert.deepEqual(none, {
        state: { textKey: "marks_state_none", values: {}, state: "waiting" },
        options: [], phrase: unknown, length: unknown, pictures: unknown, notTaken: unknown
    });
    const reasons = {
        "not-a-log": "marks_state_not_a_log", "version": "marks_state_version", "no-recording": "marks_state_no_recording",
        "points": "marks_state_points", "FILE_NOT_READ": "marks_state_not_read", "toString": "marks_state_not_read"
    };
    for (const reason of Object.keys(reasons)) {
        const failed = describeLog({ state: "failed", failure: reason, name: null, recordings: [], recording: null, lips: null });
        assert.deepEqual(failed.state, { textKey: reasons[reason], values: {}, state: "error" }, reason);
        assert.deepEqual([failed.options, failed.phrase, failed.pictures], [[], unknown, unknown]);
    }
    const made = usual();
    const second = Object.assign({}, made.recording, { number: 2, phrase: "Another" });
    const lips = { ok: true, samples: made.lips.samples, withoutFace: 2, notTaken: 3 };
    assert.deepEqual(describeLog({ state: "open", failure: null, name: "speech-recording-1.jsonl", recordings: [made.recording, second], recording: made.recording, lips: lips }), {
        state: { textKey: "marks_state_open", values: { name: "speech-recording-1.jsonl" }, state: "ok" },
        options: [
            { textKey: "marks_recording_option", values: { number: 1, phrase: "Buy Bobby a puppy" } },
            { textKey: "marks_recording_option", values: { number: 2, phrase: "Another" } }
        ],
        phrase: { textKey: "marks_phrase_value", values: { phrase: "Buy Bobby a puppy" } },
        // From 5000 to 14030 ms, to a tenth of a second.
        length: { textKey: "marks_seconds_value", values: { value: 9 } },
        pictures: { textKey: "marks_count_value", values: { value: 226 } },
        notTaken: { textKey: "marks_count_value", values: { value: 5 } }
    });
    const longer = Object.assign({}, made.recording, { endedAt: 14260 });
    assert.equal(describeLog({ state: "open", failure: null, name: "a", recordings: [longer], recording: longer, lips: lips }).length.values.value, 9.3);
});

test("the page says what each repetition gave and where its marks come from", function () {
    const proposed = { startMs: 6100, endMs: 6900, proposed: { startMs: 6100, endMs: 6900 } };
    assert.deepEqual(describeRepetition({ number: 3, mark: proposed, given: { ok: true, durationMs: 800.4, samples: 20 }, longestGapMs: 50 }), {
        title: { textKey: "marks_repetition_title", values: { number: 3 } },
        given: { textKey: "marks_given_taken", values: { length: 800, pictures: 20 }, state: "ok" },
        origin: { textKey: "marks_origin_proposed", values: {} }
    });
    const origins = [
        [{ startMs: 6101, endMs: 6900, proposed: { startMs: 6100, endMs: 6900 } }, "marks_origin_moved"],
        [{ startMs: 6100, endMs: 6899, proposed: { startMs: 6100, endMs: 6900 } }, "marks_origin_moved"],
        [{ startMs: 6100, endMs: 6900, proposed: null }, "marks_origin_added"]
    ];
    for (const origin of origins) {
        assert.equal(describeRepetition({ number: 1, mark: origin[0], given: { ok: true, durationMs: 800, samples: 20 }, longestGapMs: 50 }).origin.textKey, origin[1]);
    }
    const refusals = {
        "no-length": "marks_given_no_length", "outside": "marks_given_outside", "gap": "marks_given_gap", "flat-record": "marks_given_flat",
        "too-close": "marks_given_other", "constructor": "marks_given_other"
    };
    for (const reason of Object.keys(refusals)) {
        assert.deepEqual(describeRepetition({ number: 1, mark: proposed, given: { ok: false, reason: reason }, longestGapMs: 50 }).given,
            { textKey: refusals[reason], values: { gap: 50, reason: reason }, state: "error" }, reason);
    }
});

test("the page gives the index with what it was made from, and no word on whether it is large or small", function () {
    const inputs = { signal: context.signal, cut: context.cut, index: context.index };
    const settings = {
        signal: { textKey: "marks_signal_value", values: { upper: 0, lower: 17, left: 33, right: 263 } },
        settings: { textKey: "marks_settings_value", values: { points: 1000, first: 20, step: 20, values: 1000, gap: 50 } }
    };
    assert.deepEqual(describeIndex(Object.assign({ measured: null }, inputs)), Object.assign({
        index: { textKey: "marks_unknown", values: {} }, taken: { textKey: "marks_unknown", values: {} }
    }, settings));
    const taken = { ok: true, durationMs: 800, samples: 20 };
    const refused = { ok: false, reason: "gap" };
    assert.deepEqual(describeIndex(Object.assign({ measured: { repetitions: [taken, refused, taken], index: { ok: true, index: 5.847, records: 2, deviations: [] } } }, inputs)), Object.assign({
        index: { textKey: "marks_index_value", values: { value: 5.847 } }, taken: { textKey: "marks_taken_value", values: { taken: 2, all: 3 } }
    }, settings));
    assert.deepEqual(describeIndex(Object.assign({ measured: { repetitions: [taken, refused], index: { ok: false, reason: "too-few-records" } } }, inputs)).index,
        { textKey: "marks_index_too_few", values: {} });
    assert.deepEqual(describeIndex(Object.assign({ measured: { repetitions: [], index: { ok: false, reason: "too-few-records" } } }, inputs)).taken,
        { textKey: "marks_taken_value", values: { taken: 0, all: 0 } });
    assert.deepEqual(describeIndex(Object.assign({ measured: { repetitions: [taken, taken], index: { ok: false, reason: "flat-record" } } }, inputs)).index,
        { textKey: "marks_index_other", values: { reason: "flat-record" } });
    // The texts of the page use no word of a norm.
    for (const language of ["en", "it"]) {
        const texts = fs.readFileSync(path.resolve(process.cwd(), "locales", language, "speech-marks.json"), "utf8");
        assert.ok(!/\b(normal|abnormal|high|low|good|bad|poor|typical|healthy|normale|anormale|alto|basso|buono|cattivo|tipico|sano)\b/i.test(texts), language);
    }
});

test("the page says what a click on the drawing does", function () {
    // A band carries its repetition's number, counted from 1 as the list counts.
    assert.deepEqual(describeBand(0), { textKey: "marks_band_label", values: { number: 1 } });
    assert.deepEqual(describeBand(12), { textKey: "marks_band_label", values: { number: 13 } });
    assert.deepEqual(describeHint(null), { textKey: "marks_hint_none", values: {} });
    assert.deepEqual(describeHint({ place: 0, side: "start" }), { textKey: "marks_hint_start", values: { number: 1 } });
    assert.deepEqual(describeHint({ place: 4, side: "end" }), { textKey: "marks_hint_end", values: { number: 5 } });
});

test("the file of the marks holds the marks, the settings and the result, and nothing of the face or the voice", function () {
    const made = usual();
    const marks = [
        { startMs: 6100, endMs: 6900, proposed: { startMs: 6100, endMs: 6900 } },
        { startMs: 8120, endMs: 8900, proposed: { startMs: 8100, endMs: 8900 } },
        { startMs: 9500, endMs: 9500, proposed: null },
        { startMs: 10100, endMs: 10900, proposed: { startMs: 10100, endMs: 10900 } }
    ];
    const measured = measureMarks({ samples: made.lips.samples, marks: marks, cut: context.cut, index: context.index });
    const inputs = {
        savedAt: "2027-01-02T08:00:00.000Z", appVersion: "0.1.0", file: { name: "speech-recording-20270101T102030Z.jsonl", sha256: "ab".repeat(32) },
        openedAt: made.log.openedAt, recording: made.recording, signal: context.signal, cut: context.cut, index: context.index, marks: marks, measured: measured,
        videoOpen: false
    };
    const text = buildMarksFile(inputs);
    assert.ok(text.endsWith("}\n"));
    const file = JSON.parse(text);
    assert.deepEqual(Object.keys(file), ["format", "formatVersion", "savedAt", "appVersion", "recording", "signal", "cut", "index", "marks", "result"]);
    assert.equal(file.format, "open-tests/biofeedback-speech-marks");
    assert.equal(file.formatVersion, 1);
    assert.equal(file.savedAt, "2027-01-02T08:00:00.000Z");
    assert.equal(file.appVersion, "0.1.0");
    assert.deepEqual(file.recording, {
        file: "speech-recording-20270101T102030Z.jsonl", sha256: "ab".repeat(32), openedAt: "2027-01-01T10:20:30.456Z",
        number: 1, phrase: "Buy Bobby a puppy", startedAtMs: 5000, endedAtMs: 14030, video: null
    });
    assert.deepEqual(file.signal, context.signal);
    assert.deepEqual(file.cut, context.cut);
    assert.deepEqual(file.index, context.index);
    assert.deepEqual(file.marks, [
        { startMs: 6100, endMs: 6900, proposed: { startMs: 6100, endMs: 6900 }, gives: { durationMs: 800, samples: 20 }, refused: null },
        { startMs: 8120, endMs: 8900, proposed: { startMs: 8100, endMs: 8900 }, gives: { durationMs: 780, samples: 20 }, refused: null },
        { startMs: 9500, endMs: 9500, proposed: null, gives: null, refused: "no-length" },
        { startMs: 10100, endMs: 10900, proposed: { startMs: 10100, endMs: 10900 }, gives: { durationMs: 800, samples: 20 }, refused: null }
    ]);
    assert.equal(file.result.index, measured.index.index);
    assert.equal(file.result.records, 3);
    assert.deepEqual(file.result.deviations, measured.index.deviations);
    assert.equal(file.result.refused, null);
    // The index can be worked out again from the recording and this file alone.
    const again = measureMarks({ samples: lipSignal({ recording: made.recording, signal: file.signal }).samples, marks: file.marks, cut: file.cut, index: file.index });
    assert.equal(again.index.index, file.result.index);
    // No point of a face: no list of three numbers, and no loudness.
    assert.ok(!/"points":\s*\[\s*\[/.test(text) && !text.includes("rms") && !text.includes("captureTime\":"));

    const none = JSON.parse(buildMarksFile(Object.assign({}, inputs, { marks: marks.slice(0, 1), measured: measureMarks({ samples: made.lips.samples, marks: marks.slice(0, 1), cut: context.cut, index: context.index }) })));
    assert.deepEqual(none.result, { index: null, records: 0, deviations: null, refused: "too-few-records" });

    // A recording with its video names it, and says whether the marks were put with it open.
    const named = { startedAt: 5002, file: "speech-recording-20270101T102030Z-1.webm", bytes: 1234, sha256: "cd".repeat(32) };
    for (const open of [true, false]) {
        const withVideo = JSON.parse(buildMarksFile(Object.assign({}, inputs, { recording: Object.assign({}, made.recording, { video: named }), videoOpen: open })));
        assert.deepEqual(withVideo.recording.video, { file: "speech-recording-20270101T102030Z-1.webm", sha256: "cd".repeat(32), startedAtMs: 5002, open: open });
    }
    const unnamed = JSON.parse(buildMarksFile(Object.assign({}, inputs, { recording: Object.assign({}, made.recording, { video: { startedAt: 5002, file: null, bytes: null, sha256: null } }), videoOpen: true })));
    assert.deepEqual(unnamed.recording.video, { file: null, sha256: null, startedAtMs: 5002, open: true });
});

test("a recording says whether its video was kept, where the video's time begins, and which file it is", function () {
    // The made-up recording has none.
    assert.equal(parseLog(makeSpeechLog()).data.recordings[0].video, null);

    const named = { startedAt: 5002, file: "speech-recording-20270101T102030Z-1.webm", bytes: 1234, sha256: "cd".repeat(32) };
    const second = { number: 2, phrase: "Mommy bakes pot pies", startedAt: 20000, lengthMs: 2000, repetitions: [], video: { startedAt: 20003 } };
    const third = { number: 3, phrase: "Numbers only", startedAt: 30000, lengthMs: 2000, repetitions: [] };
    const log = parseLog(makeSpeechLog({ recordings: [Object.assign({}, makeSpeechLog.USUAL, { video: named }), second, third] }));
    assert.deepEqual(log.data.recordings.map(function video(recording) {
        return recording.video;
    }), [
        named,
        // The page was closed before the video was put together: the log knows when it began and not which file it is.
        { startedAt: 20003, file: null, bytes: null, sha256: null },
        null
    ]);
    // The lines about the video are no pictures and no sound of the recording.
    assert.equal(log.data.recordings[0].pictures.length, parseLog(makeSpeechLog()).data.recordings[0].pictures.length);
    assert.equal(log.data.recordings[0].endedAt, 14030);

    function written(lines) {
        return parseLog([FIRST].concat(lines.map(function text(line) {
            return JSON.stringify(line);
        })).join("\n")).data.recordings.map(function video(recording) {
            return recording.video;
        });
    }
    const start = { type: "recording-started", t: 100, number: 1, phrase: "One" };
    const end = { type: "video-ended", t: 400, number: 1, file: "a.mp4", bytes: 9, sha256: "ef" };
    // The file's line comes after the recording's end, and is the recording's by its number.
    assert.deepEqual(written([start, { type: "video-started", t: 101, number: 1 }, { type: "recording-ended", t: 300, number: 1 }, end]), [{ startedAt: 101, file: "a.mp4", bytes: 9, sha256: "ef" }]);
    // The camera turned on twice in one page counts its recordings on: a number names the last recording that has it.
    assert.deepEqual(written([start, { type: "video-started", t: 101, number: 1 }, { type: "recording-ended", t: 300, number: 1 },
        { type: "recording-started", t: 500, number: 2, phrase: "Two" }, { type: "video-started", t: 502, number: 2 }, end]),
    [{ startedAt: 101, file: "a.mp4", bytes: 9, sha256: "ef" }, { startedAt: 502, file: null, bytes: null, sha256: null }]);
    // A file's line for a recording whose video never began, a line before any recording, and lines that lack what they should hold, say nothing.
    assert.deepEqual(written([start, { type: "recording-ended", t: 300, number: 1 }, end]), [null]);
    assert.deepEqual(written([{ type: "video-started", t: 50, number: 1 }, end, start]), [null]);
    assert.deepEqual(written([start, { type: "video-started", number: 1 }, end]), [null]);
    for (const lacking of [{ file: 7 }, { sha256: null }, { bytes: "9" }, { number: 2 }]) {
        assert.deepEqual(written([start, { type: "video-started", t: 101, number: 1 }, Object.assign({}, end, lacking)]), [{ startedAt: 101, file: null, bytes: null, sha256: null }], JSON.stringify(lacking));
    }
});

test("a time of the recording is a moment of its video, counted from where the video began", function () {
    assert.equal(videoTimeOf(6100, 5002), 1.098);
    assert.equal(videoTimeOf(5002, 5002), 0);
    // Before the video began there is no picture: its first one.
    assert.equal(videoTimeOf(5000, 5002), 0);
    assert.equal(videoTimeOf(14030, 5002), 9.028);
});

test("the moving line stands where the video's picture is in the recording, and a repetition that is played ends at its end", function () {
    assert.deepEqual(describePlaying({ seconds: 1.5, startedAt: 5002, untilMs: null }), { atMs: 6502, ended: false });
    assert.deepEqual(describePlaying({ seconds: 1.5, startedAt: 5002, untilMs: 6900 }), { atMs: 6502, ended: false });
    assert.deepEqual(describePlaying({ seconds: 1.898, startedAt: 5002, untilMs: 6900 }), { atMs: 6900, ended: true });
    assert.deepEqual(describePlaying({ seconds: 2, startedAt: 5002, untilMs: 6900 }), { atMs: 7002, ended: true });
    // Played with its own controls, it ends nowhere.
    assert.deepEqual(describePlaying({ seconds: 2, startedAt: 5002, untilMs: null }), { atMs: 7002, ended: false });
    assert.deepEqual(describePlaying({ seconds: 0, startedAt: 5002, untilMs: 5002 }), { atMs: 5002, ended: true });
    // There and back: the moment of a mark is the mark.
    assert.equal(describePlaying({ seconds: videoTimeOf(6100, 5002), startedAt: 5002, untilMs: null }).atMs, 6100);
});

test("the page says what it has of the recording's video, and when one can be chosen and played", function () {
    const none = { video: null };
    const named = { video: { startedAt: 5002, file: "speech-recording-20270101T102030Z-1.webm", bytes: 1234, sha256: "cd".repeat(32) } };
    const unnamed = { video: { startedAt: 5002, file: null, bytes: null, sha256: null } };
    function said(recording, name, failure) {
        return describeVideo({ recording: recording, name: name, failure: failure });
    }
    assert.deepEqual(said(null, null, null), { textKey: "marks_video_no_log", values: {}, state: "waiting", canChoose: false, canPlay: false });
    assert.deepEqual(said(none, null, null), { textKey: "marks_video_not_kept", values: {}, state: "waiting", canChoose: false, canPlay: false });
    assert.deepEqual(said(named, null, null), { textKey: "marks_video_none", values: { file: "speech-recording-20270101T102030Z-1.webm" }, state: "waiting", canChoose: true, canPlay: false });
    assert.deepEqual(said(unnamed, null, null), { textKey: "marks_video_unnamed", values: {}, state: "waiting", canChoose: true, canPlay: false });
    assert.deepEqual(said(named, "my video.webm", null), { textKey: "marks_video_open", values: { name: "my video.webm" }, state: "ok", canChoose: true, canPlay: true });
    assert.deepEqual(said(unnamed, "my video.webm", null), { textKey: "marks_video_open", values: { name: "my video.webm" }, state: "ok", canChoose: true, canPlay: true });
    // A file that was not opened says why, and another can be chosen.
    assert.deepEqual(said(named, null, "VIDEO_OF_ANOTHER"), { textKey: "marks_video_other", values: {}, state: "error", canChoose: true, canPlay: false });
    assert.deepEqual(said(named, null, "VIDEO_NOT_READ"), { textKey: "marks_video_not_read", values: {}, state: "error", canChoose: true, canPlay: false });
    assert.equal(said(named, null, "toString").textKey, "marks_video_not_read");
    // One that is open and was not played can be tried again.
    assert.deepEqual(said(named, "my video.webm", "VIDEO_NOT_PLAYED"), { textKey: "marks_video_not_played", values: {}, state: "error", canChoose: true, canPlay: true });
    // Without a recording, or without a kept video, nothing else matters.
    assert.equal(said(null, "my video.webm", "VIDEO_NOT_READ").textKey, "marks_video_no_log");
    assert.equal(said(none, "my video.webm", "VIDEO_NOT_READ").textKey, "marks_video_not_kept");
});
