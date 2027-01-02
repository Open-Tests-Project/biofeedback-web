"use strict";

const context = require("frontend/pages/speech-marks/context");
const elements = require("frontend/pages/speech-marks/elements_registry");
const selectors = require("frontend/pages/speech-marks/selectors.json");
const elementsRegistryFactory = require("frontend/elements_registry_factory");
const translate = require("frontend/utils/i18n");
const formatValues = require("frontend/src/features/formatValues");
const addMark = require("frontend/pages/speech-marks/src/features/addMark");
const chartTicks = require("frontend/pages/speech-marks/src/features/chartTicks");
const describeBand = require("frontend/pages/speech-marks/src/features/describeBand");
const describeHint = require("frontend/pages/speech-marks/src/features/describeHint");
const describeIndex = require("frontend/pages/speech-marks/src/features/describeIndex");
const describeLog = require("frontend/pages/speech-marks/src/features/describeLog");
const describePlaying = require("frontend/pages/speech-marks/src/features/describePlaying");
const describeRepetition = require("frontend/pages/speech-marks/src/features/describeRepetition");
const describeVideo = require("frontend/pages/speech-marks/src/features/describeVideo");
const findVoice = require("frontend/pages/speech-marks/src/features/findVoice");
const lipSignal = require("frontend/pages/speech-marks/src/features/lipSignal");
const loudnessSignal = require("frontend/pages/speech-marks/src/features/loudnessSignal");
const measureMarks = require("frontend/pages/speech-marks/src/features/measureMarks");
const placeOfTime = require("frontend/pages/speech-marks/src/features/placeOfTime");
const proposeMarks = require("frontend/pages/speech-marks/src/features/proposeMarks");
const readSeconds = require("frontend/pages/speech-marks/src/features/readSeconds");
const removeMark = require("frontend/pages/speech-marks/src/features/removeMark");
const scrollToShow = require("frontend/pages/speech-marks/src/features/scrollToShow");
const setMarkTime = require("frontend/pages/speech-marks/src/features/setMarkTime");
const speedOf = require("frontend/pages/speech-marks/src/features/speedOf");
const timeOfPlace = require("frontend/pages/speech-marks/src/features/timeOfPlace");
const tracePoints = require("frontend/pages/speech-marks/src/features/tracePoints");
const videoTimeOf = require("frontend/pages/speech-marks/src/features/videoTimeOf");
const writeSeconds = require("frontend/pages/speech-marks/src/features/writeSeconds");
const overlayLines = require("frontend/pages/speech-marks/src/features/overlayLines");
const openLogService = require("frontend/pages/speech-marks/src/services/openLog");
const saveMarksService = require("frontend/pages/speech-marks/src/services/saveMarks");
const openVideoService = require("frontend/pages/speech-marks/src/services/openVideo");
const closeVideoService = require("frontend/pages/speech-marks/src/services/closeVideo");
const playVideoService = require("frontend/pages/speech-marks/src/services/playVideo");
const pauseVideoService = require("frontend/pages/speech-marks/src/services/pauseVideo");
const showVideoAtService = require("frontend/pages/speech-marks/src/services/showVideoAt");
const watchPauseService = require("frontend/pages/speech-marks/src/services/watchPause");

//=====================
// The glue of the marks: it listens to the file that is chosen, to the
// fields of the list and to clicks on the drawing, keeps the marks in the
// store, and writes the page. Where a mark may lie, what it gives and
// what is said of it are decided by the features.
//======================

const SVG = "http://www.w3.org/2000/svg";

// Text is written as text, and only when it is not there already: a line
// that is read aloud when it changes is not read aloud for nothing.
function writeIn(element, line) {
    const text = translate(context.texts, line.textKey, formatValues(line.values, context.language));
    if (element.textContent !== text) {
        element.textContent = text;
    }
}

function write(name, line) {
    writeIn(elements.get(name), line);
}

function shown() {
    return context.state === "open" ? context.log.recordings[context.recordingPlace] : null;
}

function drawn(name, attributes) {
    const element = document.createElementNS(SVG, name);
    for (const key of Object.keys(attributes)) {
        element.setAttribute(key, attributes[key]);
    }
    return element;
}

//=====================
// The drawing of the signals. It changes only when another recording is
// shown, and is as wide as the recording is long.
//======================
function drawSignals() {
    const recording = shown();
    const chart = elements.get("chart");
    if (recording === null) {
        chart.setAttribute("width", 0);
        chart.setAttribute("height", 0);
        for (const name of ["trace_lips", "trace_speed", "trace_loudness"]) {
            elements.get(name).setAttribute("points", "");
        }
        elements.get("chart_ticks").replaceChildren();
        return;
    }
    const width = placeOfTime(recording.endedAt, recording.startedAt, context.unitsASecond);
    chart.setAttribute("width", Math.ceil(width));
    chart.setAttribute("height", context.chartHeight);
    const signals = { trace_lips: context.lips.samples, trace_speed: speedOf(context.lips.samples), trace_loudness: context.loudness };
    const bands = { trace_lips: context.bands.lips, trace_speed: context.bands.speed, trace_loudness: context.bands.loudness };
    for (const name of Object.keys(signals)) {
        elements.get(name).setAttribute("points", tracePoints({
            samples: signals[name],
            fromMs: recording.startedAt,
            unitsASecond: context.unitsASecond,
            top: bands[name].top,
            height: bands[name].height
        }));
    }
    const ticks = chartTicks({ fromMs: recording.startedAt, toMs: recording.endedAt, unitsASecond: context.unitsASecond });
    elements.get("chart_ticks").replaceChildren(...ticks.flatMap(function tick(one) {
        const text = drawn("text", { class: "tick-text", x: one.place + 3, y: context.ticksAt });
        writeIn(text, one.line);
        return [drawn("line", { class: "tick", x1: one.place, x2: one.place, y1: 0, y2: context.chartHeight }), text];
    }));
}

// The marks on the drawing: a band for each repetition and a line at its
// start and at its end.
function drawMarks() {
    const recording = shown();
    const bands = [];
    const lines = [];
    context.marks.forEach(function each(mark, place) {
        const from = placeOfTime(mark.startMs, recording.startedAt, context.unitsASecond);
        const to = placeOfTime(mark.endMs, recording.startedAt, context.unitsASecond);
        const state = context.measured.repetitions[place].ok ? "ok" : "error";
        if (to > from) {
            bands.push(drawn("rect", { class: "band", x: from, y: 0, width: to - from, height: context.chartHeight, "data-state": state }));
        }
        for (const side of ["start", "end"]) {
            const at = side === "start" ? from : to;
            const chosen = context.chosen !== null && context.chosen.place === place && context.chosen.side === side;
            lines.push(drawn("line", { class: "mark", x1: at, x2: at, y1: 0, y2: context.chartHeight, "data-state": state, "data-chosen": String(chosen) }));
        }
        // Which repetition of the list the band is.
        const label = drawn("text", { class: "band-text", x: from + 4, y: context.labelsAt });
        writeIn(label, describeBand(place));
        lines.push(label);
    });
    elements.get("chart_bands").replaceChildren(...bands);
    elements.get("chart_lines").replaceChildren(...lines);
}

// The repetitions over one another. The one whose start or end is chosen
// is drawn last, over the others.
function drawOverlay() {
    const lines = overlayLines({
        records: context.measured.records,
        index: context.index,
        width: context.overlay.width,
        height: context.overlay.height,
        drawn: context.overlay.drawn
    });
    const others = [];
    const chosen = [];
    lines.forEach(function each(points, place) {
        if (points === null) {
            return;
        }
        const isChosen = context.chosen !== null && context.chosen.place === place;
        (isChosen ? chosen : others).push(drawn("polyline", { class: "overlay-line", points: points, "data-chosen": String(isChosen) }));
    });
    elements.get("overlay_lines").replaceChildren(...others, ...chosen);
}

// The drawing is moved along until a moment of the recording is seen.
function showMoment(ms) {
    const scroll = elements.get("chart_scroll");
    scroll.scrollLeft = scrollToShow({
        place: placeOfTime(ms, shown().startedAt, context.unitsASecond),
        from: scroll.scrollLeft,
        shown: scroll.clientWidth
    });
}

function chosenMs() {
    const mark = context.marks[context.chosen.place];
    return context.chosen.side === "start" ? mark.startMs : mark.endMs;
}

// The video, when one is open, is stopped at the picture of the chosen
// start or end: what the lips do at a mark is seen as the mark is put.
function showChosenPicture() {
    if (context.video === null) {
        return;
    }
    context.playing = null;
    showVideoAtService({ video: elements.get("player"), seconds: videoTimeOf(chosenMs(), shown().video.startedAt) });
}

function choose(place, side) {
    context.chosen = { place: place, side: side };
    render();
    showMoment(chosenMs());
    showChosenPicture();
}

function typed(place, side, field) {
    const read = readSeconds(field.value, shown().startedAt);
    if (read.ok) {
        context.marks = setMarkTime({ marks: context.marks, place: place, side: side, ms: read.ms });
        context.changed = true;
        measure();
    }
    render();
    if (read.ok && context.chosen !== null && context.chosen.place === place && context.chosen.side === side) {
        showChosenPicture();
    }
}

//=====================
// The video of the recording. Its time, as it plays or is gone to, puts
// the moving line of the drawing where the video is in the recording; a
// video played for one repetition stops at that repetition's end.
//======================
function onVideoTime(told) {
    const recording = shown();
    if (recording === null || recording.video === null) {
        return;
    }
    const playing = describePlaying({
        seconds: told.seconds,
        startedAt: recording.video.startedAt,
        untilMs: context.playing === null ? null : context.playing.untilMs
    });
    const at = placeOfTime(playing.atMs, recording.startedAt, context.unitsASecond);
    const line = elements.get("chart_playhead");
    line.setAttribute("x1", at);
    line.setAttribute("x2", at);
    line.setAttribute("y2", context.chartHeight);
    line.setAttribute("visibility", "visible");
    if (context.playing !== null) {
        showMoment(playing.atMs);
    }
    if (playing.ended) {
        context.playing = null;
        pauseVideoService({ video: elements.get("player") });
    }
}

// The video that is open, if one is, is taken out of the page.
function closeVideo() {
    if (context.video !== null) {
        closeVideoService({ video: elements.get("player"), address: context.video.address, watching: context.video.watching });
    }
    context.video = null;
    context.videoFailure = null;
    context.playing = null;
    context.asked += 1;
    elements.get("chart_playhead").setAttribute("visibility", "hidden");
}

// Another recording is shown, or none: the video that was chosen is not
// its video, and the field says so.
function forgetVideo() {
    closeVideo();
    elements.get("video_input").value = "";
}

// Plays one repetition, from its start to its end.
async function play(place) {
    const mark = context.marks[place];
    context.asked += 1;
    const asked = context.asked;
    context.playing = null;
    const played = await playVideoService({ video: elements.get("player"), seconds: videoTimeOf(mark.startMs, shown().video.startedAt) });
    // An answer that comes after another repetition was asked for, or
    // after the video was taken away, is an old one.
    if (asked !== context.asked || context.video === null) {
        return;
    }
    if (played.ok) {
        context.playing = { untilMs: mark.endMs };
        context.videoFailure = null;
    } else {
        context.videoFailure = played.message;
    }
    render();
}

function removed(place) {
    context.marks = removeMark({ marks: context.marks, place: place });
    context.chosen = null;
    context.changed = true;
    measure();
    render();
}

//=====================
// The list of the repetitions, one row for each mark, made from the
// view's template. A row is made once and written again after: a field a
// person is typing in is not taken away from under them. Row 3 is always
// the third mark, so what a row's fields do is known when it is made.
//======================
function writeRepetitions(canPlay) {
    const list = elements.get("repetitions");
    const names = new Map(Object.entries(selectors));
    while (list.children.length > context.marks.length) {
        list.lastElementChild.remove();
    }
    while (list.children.length < context.marks.length) {
        const place = list.children.length;
        const row = elements.get("repetition_template").content.firstElementChild.cloneNode(true);
        row.id = "repetition-" + (place + 1);
        const fields = elementsRegistryFactory(names, row);
        for (const side of ["start", "end"]) {
            const field = fields.get("repetition_" + side);
            field.id = row.id + "-" + side;
            field.addEventListener("focus", function focused() {
                choose(place, side);
            });
            field.addEventListener("change", function changed() {
                typed(place, side, field);
            });
        }
        fields.get("repetition_remove").addEventListener("click", function pressed() {
            removed(place);
        });
        fields.get("repetition_play").addEventListener("click", function pressed() {
            void play(place);
        });
        list.appendChild(row);
    }
    const recording = shown();
    context.marks.forEach(function each(mark, place) {
        const fields = elementsRegistryFactory(names, list.children[place]);
        fields.get("repetition_play").disabled = !canPlay;
        const said = describeRepetition({
            number: place + 1,
            mark: mark,
            given: context.measured.repetitions[place],
            longestGapMs: context.cut.longestGapMs
        });
        writeIn(fields.get("repetition_title"), said.title);
        writeIn(fields.get("repetition_given"), said.given);
        fields.get("repetition_given").dataset.state = said.given.state;
        writeIn(fields.get("repetition_origin"), said.origin);
        for (const side of ["start", "end"]) {
            const field = fields.get("repetition_" + side);
            const value = writeSeconds(side === "start" ? mark.startMs : mark.endMs, recording.startedAt);
            if (field.value !== value) {
                field.value = value;
            }
            field.dataset.chosen = String(context.chosen !== null && context.chosen.place === place && context.chosen.side === side);
        }
    });
}

function render() {
    const recording = shown();
    const log = describeLog({
        state: context.state,
        failure: context.failure,
        name: context.file === null ? null : context.file.name,
        recordings: context.log === null ? [] : context.log.recordings,
        recording: recording,
        lips: context.lips
    });
    write("state_status", log.state);
    elements.get("state_status").dataset.state = log.state.state;
    write("log_phrase", log.phrase);
    write("log_length", log.length);
    write("log_pictures", log.pictures);
    write("log_not_taken", log.notTaken);

    // Which recording of the file: there is a choice only where the file
    // holds more than one.
    const select = elements.get("recording_select");
    if (select.children.length !== log.options.length) {
        select.replaceChildren(...log.options.map(function option(line, place) {
            const element = document.createElement("option");
            element.value = String(place);
            writeIn(element, line);
            return element;
        }));
    }
    select.disabled = log.options.length < 2;
    if (log.options.length > 0) {
        select.value = String(context.recordingPlace);
    }

    const video = describeVideo({ recording: recording, name: context.video === null ? null : context.video.name, failure: context.videoFailure });
    write("video_status", video);
    elements.get("video_status").dataset.state = video.state;
    elements.get("video_input").disabled = !video.canChoose;
    elements.get("player").hidden = context.video === null;

    write("hint_status", describeHint(context.chosen));
    if (recording !== null) {
        drawMarks();
        drawOverlay();
        writeRepetitions(video.canPlay);
    } else {
        elements.get("chart_bands").replaceChildren();
        elements.get("chart_lines").replaceChildren();
        elements.get("overlay_lines").replaceChildren();
        elements.get("repetitions").replaceChildren();
    }

    const index = describeIndex({ measured: context.measured, signal: context.signal, cut: context.cut, index: context.index });
    write("index_value", index.index);
    write("index_taken", index.taken);
    write("index_signal", index.signal);
    write("index_settings", index.settings);
    elements.get("add_button").disabled = recording === null;
    elements.get("save_button").disabled = recording === null;
}

function measure() {
    context.measured = measureMarks({ samples: context.lips.samples, marks: context.marks, cut: context.cut, index: context.index });
}

// Nothing is open any more, and the page says why.
function failed(reason) {
    context.state = "failed";
    context.failure = reason;
    context.log = null;
    context.file = null;
    context.lips = null;
    context.loudness = [];
    context.measured = null;
    context.marks = [];
    context.chosen = null;
    context.changed = false;
    forgetVideo();
    drawSignals();
    render();
}

// Shows one recording of the file that is open, with marks proposed for
// it. The video of the recording shown before is not this one's.
function show(place) {
    const recording = context.log.recordings[place];
    forgetVideo();
    const lips = lipSignal({ recording: recording, signal: context.signal });
    if (!lips.ok) {
        failed(lips.reason);
        return;
    }
    context.state = "open";
    context.recordingPlace = place;
    context.lips = lips;
    context.loudness = loudnessSignal(recording);
    context.marks = proposeMarks({ lips: lips.samples, voice: findVoice(context.loudness) }).map(function proposed(mark) {
        return { startMs: mark.startMs, endMs: mark.endMs, proposed: { startMs: mark.startMs, endMs: mark.endMs } };
    });
    context.chosen = null;
    context.changed = false;
    measure();
    drawSignals();
    render();
}

const callbacks = {

    fileChosen: async function fileChosen() {
        const files = elements.get("file_input").files;
        if (files.length === 0) {
            return;
        }
        const opened = await openLogService({ file: files[0] });
        if (!opened.ok) {
            failed(opened.message);
            return;
        }
        context.file = { name: opened.data.name, sha256: opened.data.sha256 };
        context.log = opened.data.log;
        show(0);
    },

    recordingChosen: function recordingChosen() {
        show(Number(elements.get("recording_select").value));
    },

    videoChosen: async function videoChosen() {
        const files = elements.get("video_input").files;
        const recording = shown();
        if (files.length === 0 || recording === null || recording.video === null) {
            return;
        }
        const file = files[0];
        closeVideo();
        const opened = await openVideoService({ file: file, video: elements.get("player"), sha256: recording.video.sha256, onTime: onVideoTime });
        // Another recording was shown while the file was read.
        if (shown() !== recording) {
            if (opened.ok) {
                closeVideoService({ video: elements.get("player"), address: opened.data.address, watching: opened.data.watching });
            }
            return;
        }
        if (opened.ok) {
            context.video = { name: opened.data.name, address: opened.data.address, watching: opened.data.watching };
        } else {
            context.videoFailure = opened.message;
        }
        render();
    },

    // The video stopped, by itself or by the person: it is played for no
    // repetition any more.
    videoPaused: function videoPaused() {
        context.playing = null;
    },

    // A click on the drawing puts the chosen start or end where it was made.
    chartClicked: function chartClicked(event) {
        const recording = shown();
        if (recording === null || context.chosen === null) {
            return;
        }
        const place = event.clientX - elements.get("chart").getBoundingClientRect().left;
        context.marks = setMarkTime({
            marks: context.marks,
            place: context.chosen.place,
            side: context.chosen.side,
            ms: timeOfPlace(place, recording.startedAt, context.unitsASecond)
        });
        context.changed = true;
        measure();
        render();
        showChosenPicture();
    },

    // A new repetition begins at the left edge of what the drawing shows,
    // is a second long, and is the person's to move.
    add: function addPressed() {
        const recording = shown();
        const from = Math.min(
            Math.max(timeOfPlace(elements.get("chart_scroll").scrollLeft, recording.startedAt, context.unitsASecond), recording.startedAt),
            recording.endedAt
        );
        const added = addMark({ marks: context.marks, startMs: from, endMs: Math.min(from + 1000, recording.endedAt) });
        context.marks = added.marks;
        context.chosen = { place: added.place, side: "start" };
        context.changed = true;
        measure();
        render();
        showMoment(chosenMs());
        showChosenPicture();
    },

    save: function savePressed() {
        const result = saveMarksService({
            savedAt: new Date().toISOString(),
            appVersion: context.appVersion,
            file: context.file,
            openedAt: context.log.openedAt,
            recording: shown(),
            signal: context.signal,
            cut: context.cut,
            index: context.index,
            marks: context.marks,
            measured: context.measured,
            videoOpen: context.video !== null
        });
        if (result.ok) {
            context.changed = false;
        }
    },

    //=====================
    // The marks a person put live in the page: closing or reloading it
    // loses what was not saved. The browser asks before it does, in its
    // own words.
    //======================
    leaving: function leavingPage(event) {
        if (context.changed) {
            event.preventDefault();
        }
    }
};

module.exports = {
    init: function init() {
        const handed = JSON.parse(elements.get("client_data").textContent);
        context.language = handed.language;
        context.texts = handed.texts;
        context.appVersion = handed.appVersion;

        elements.get("file_input").addEventListener("change", callbacks.fileChosen);
        elements.get("recording_select").addEventListener("change", callbacks.recordingChosen);
        elements.get("video_input").addEventListener("change", callbacks.videoChosen);
        watchPauseService({ video: elements.get("player"), onPaused: callbacks.videoPaused });
        elements.get("chart").addEventListener("click", callbacks.chartClicked);
        elements.get("add_button").addEventListener("click", callbacks.add);
        elements.get("save_button").addEventListener("click", callbacks.save);
        window.addEventListener("beforeunload", callbacks.leaving);
        render();
    }
};
