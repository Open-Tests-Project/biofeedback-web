"use strict";

//=====================
// Driver: the browser's own recorder (MediaRecorder), which writes what a
// camera and a microphone give into one file, picture and sound on one
// clock. The file is made in the page and stays there until the person
// saves it: nothing here sends it anywhere.
//
// The file's own time begins where start() was called, as far as it was
// tried: a drawn picture that flashes once a second is found in the file
// within 4 ms of the time counted from that call. With a camera it is
// not tried yet. The browser says some 40 to 120 ms later that the
// recorder runs; both moments are told, on the clock of
// performance.now().
//======================
module.exports = {

    // The first of the kinds of file named that this browser can write,
    // or null when it can write none of them or cannot record at all.
    pickType: function pickType(types) {
        if (typeof MediaRecorder !== "function") {
            return null;
        }
        const found = types.find(function canWrite(type) {
            return MediaRecorder.isTypeSupported(type);
        });
        return found === undefined ? null : found;
    },

    //=====================
    // Starts to record a stream as the kind of file named. Gives what
    // stop() takes, with calledAt: the moment the recording was asked
    // for. Calls onRunning({ at }) when the browser says it runs.
    //======================
    start: function start(inputs) {
        const recorder = new MediaRecorder(inputs.stream, { mimeType: inputs.mimeType });
        const recording = { recorder: recorder, chunks: [], calledAt: null, ended: null };
        recorder.addEventListener("dataavailable", function keep(event) {
            if (event.data.size > 0) {
                recording.chunks.push(event.data);
            }
        });
        recorder.addEventListener("start", function running(event) {
            inputs.onRunning({ at: event.timeStamp });
        });
        recording.ended = new Promise(function wait(resolve) {
            recorder.addEventListener("stop", resolve);
        });
        recording.calledAt = performance.now();
        recorder.start();
        return recording;
    },

    //=====================
    // Ends a recording and gives the file, with what the recorder says of
    // it. A recorder that has stopped by itself (the camera was
    // unplugged) gives what it had written.
    //======================
    stop: async function stop(recording) {
        if (recording.recorder.state !== "inactive") {
            recording.recorder.stop();
        }
        await recording.ended;
        return {
            blob: new Blob(recording.chunks, { type: recording.recorder.mimeType }),
            mimeType: recording.recorder.mimeType,
            videoBitsPerSecond: recording.recorder.videoBitsPerSecond,
            audioBitsPerSecond: recording.recorder.audioBitsPerSecond
        };
    },

    // The bytes of a file the page holds.
    bytesOf: async function bytesOf(blob) {
        return new Uint8Array(await blob.arrayBuffer());
    }
};
