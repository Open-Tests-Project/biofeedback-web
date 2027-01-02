"use strict";

//=====================
// Driver: a video file the person chose, played in a video element of
// the page. The file is read from the person's disk by the browser and
// goes nowhere.
//======================
module.exports = {

    //=====================
    // Puts the file into the element and waits until the browser knows
    // what it is. Gives the address the browser made for it, to hand
    // back to unload(), and how long the video is, in seconds. Throws
    // when the browser cannot read the file as a video.
    //======================
    load: async function load(inputs) {
        const address = URL.createObjectURL(inputs.file);
        try {
            await new Promise(function wait(resolve, reject) {
                inputs.video.addEventListener("loadedmetadata", resolve, { once: true });
                inputs.video.addEventListener("error", function failed() {
                    reject(new Error("The file is not a video this browser can read"));
                }, { once: true });
                inputs.video.src = address;
            });
        } catch (error) {
            inputs.video.removeAttribute("src");
            inputs.video.load();
            URL.revokeObjectURL(address);
            throw error;
        }
        return { address: address, duration: inputs.video.duration };
    },

    // Takes the file out of the element and gives its address back.
    unload: function unload(inputs) {
        inputs.video.pause();
        inputs.video.removeAttribute("src");
        inputs.video.load();
        URL.revokeObjectURL(inputs.address);
    },

    // Plays from a moment of the video, in seconds. Throws when the
    // browser does not let the page play (a video with sound is played
    // only after the person pressed something).
    playFrom: async function playFrom(inputs) {
        inputs.video.currentTime = inputs.seconds;
        return inputs.video.play();
    },

    pause: function pause(video) {
        video.pause();
    },

    // Stops the video and shows the picture of one moment of it.
    showAt: function showAt(inputs) {
        inputs.video.pause();
        inputs.video.currentTime = inputs.seconds;
    },

    //=====================
    // Calls onTime({ seconds }) whenever the video's own time has changed,
    // looked at once for every time the screen is drawn again: while it
    // plays, and once after it was moved to another moment. A video that
    // plays for a set stretch is stopped by who is told, within one
    // drawing of the screen; going by the pictures the element shows
    // stopped it up to a tenth of a second late. A page that is hidden
    // is not drawn, and so is told of nothing.
    //======================
    watchTime: function watchTime(inputs) {
        const watching = { handle: null, stopped: false, last: null };
        function look() {
            if (watching.stopped) {
                return;
            }
            const seconds = inputs.video.currentTime;
            if (seconds !== watching.last) {
                watching.last = seconds;
                inputs.onTime({ seconds: seconds });
            }
            if (!watching.stopped) {
                watching.handle = requestAnimationFrame(look);
            }
        }
        watching.handle = requestAnimationFrame(look);
        return watching;
    },

    // Stops telling. Safe to call twice.
    stopWatchingTime: function stopWatchingTime(watching) {
        if (watching.stopped) {
            return;
        }
        watching.stopped = true;
        cancelAnimationFrame(watching.handle);
    },

    // Calls onPaused whenever the video stops playing, whoever stopped it.
    onPaused: function onPaused(inputs) {
        inputs.video.addEventListener("pause", function paused() {
            inputs.onPaused();
        });
    }
};
