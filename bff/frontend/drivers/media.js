"use strict";

//=====================
// Driver: the camera and the microphone of this computer, as the browser
// gives them to a page. A browser asks the person before it gives either,
// and only at a secure address (localhost or https).
//
// What comes from them stays in the page: nothing here sends a picture or
// a sound anywhere, and nothing here keeps one: a page that keeps the
// video of a recording does so with the driver of the recorder, when the
// person says so.
//======================

// One fact the browser tells about a track, or null when it does not say.
function fact(settings, name) {
    const value = settings[name];
    return typeof value === "number" || typeof value === "boolean" ? value : null;
}

module.exports = {

    //=====================
    // Asks for a camera and a microphone together, as the caller describes
    // them (the browser's own "constraints"). Throws when the person says
    // no (NotAllowedError), when there is none (NotFoundError) or when
    // another program holds one (NotReadableError).
    //======================
    open: async function open(inputs) {
        return navigator.mediaDevices.getUserMedia({ video: inputs.video, audio: inputs.audio });
    },

    //=====================
    // What the browser says it really gives, which may not be what was
    // asked for. The names of the devices are not read: a camera can be
    // named after its owner.
    //======================
    readFacts: function readFacts(stream) {
        const video = stream.getVideoTracks()[0].getSettings();
        const audio = stream.getAudioTracks()[0].getSettings();
        return {
            video: {
                width: fact(video, "width"),
                height: fact(video, "height"),
                frameRate: fact(video, "frameRate")
            },
            audio: {
                sampleRate: fact(audio, "sampleRate"),
                channelCount: fact(audio, "channelCount"),
                echoCancellation: fact(audio, "echoCancellation"),
                noiseSuppression: fact(audio, "noiseSuppression"),
                autoGainControl: fact(audio, "autoGainControl"),
                latency: fact(audio, "latency")
            }
        };
    },

    //=====================
    // Calls onLost({ at }) once when the camera or the microphone stops by
    // itself (unplugged, or taken back in the browser's settings). The
    // time is performance.now().
    //======================
    onLost: function onLost(inputs) {
        let told = false;
        inputs.stream.getTracks().forEach(function listen(track) {
            track.addEventListener("ended", function ended() {
                const at = performance.now();
                if (!told) {
                    told = true;
                    inputs.onLost({ at: at });
                }
            });
        });
    },

    // Gives the camera and the microphone back. Safe to call twice.
    close: function close(stream) {
        stream.getTracks().forEach(function stop(track) {
            track.stop();
        });
    }
};
