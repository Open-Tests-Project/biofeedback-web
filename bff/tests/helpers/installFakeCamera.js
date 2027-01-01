"use strict";

//=====================
// A camera and a microphone that are not there, for the scenarios: what a
// browser gives a page that asks for them, made inside the page itself.
// The camera is a drawing that changes thirty times a second (a grey
// ground with a square that moves: no face), the microphone a steady tone
// a tenth as loud as the loudest there is, 200 times a second, so that
// every hundredth of a second holds two whole waves and is as loud as the
// one before.
//
// A real browser's pretended devices are not used: on a Mac a browser
// with no window never answers a page that asks for the microphone.
// Everything after the asking is real: the video element, the face
// tracker, the browser's sound and its audio thread.
//
// The function stands alone (it names nothing outside itself), because
// the scenarios hand it to the page as it is, before the page's script
// runs. The handle that plays the devices is window.__camera.
//
// options:
//   refuse    the name of the error the browser answers with instead
//             ("NotAllowedError": the person said no)
//   media     false: the browser has no camera and microphone to ask for
//======================
module.exports = function installFakeCamera(options) {

    const settings = options || {};
    const camera = { asked: [], tracks: [], timer: null, sound: null };

    // Every track that was given has been stopped.
    camera.allStopped = function allStopped() {
        return camera.tracks.length > 0 && camera.tracks.every(function stopped(track) {
            return track.readyState === "ended";
        });
    };

    // The camera stops by itself, as one that is unplugged does.
    camera.unplug = function unplug() {
        camera.tracks[0].dispatchEvent(new Event("ended"));
    };

    async function getUserMedia(constraints) {
        camera.asked.push(constraints);
        if (typeof settings.refuse === "string") {
            throw new DOMException("The scenario says no", settings.refuse);
        }

        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 480;
        const pen = canvas.getContext("2d");
        let drawn = 0;
        function draw() {
            drawn += 1;
            pen.fillStyle = "gray";
            pen.fillRect(0, 0, 640, 480);
            pen.fillStyle = "black";
            pen.fillRect((drawn * 7) % 600, 220, 40, 40);
        }
        draw();
        camera.timer = setInterval(draw, 33);

        camera.sound = new AudioContext();
        const tone = camera.sound.createOscillator();
        tone.frequency.value = 200;
        const quieter = camera.sound.createGain();
        quieter.gain.value = 0.1;
        const out = camera.sound.createMediaStreamDestination();
        tone.connect(quieter);
        quieter.connect(out);
        tone.start();
        await camera.sound.resume();

        camera.tracks = [canvas.captureStream(30).getVideoTracks()[0], out.stream.getAudioTracks()[0]];
        return new MediaStream(camera.tracks);
    }

    if (settings.media === false) {
        Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
    } else {
        navigator.mediaDevices.getUserMedia = getUserMedia;
    }
    window.__camera = camera;
    return camera;
};
