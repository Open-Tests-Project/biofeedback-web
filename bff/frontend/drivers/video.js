"use strict";

//=====================
// Driver: the pictures of a camera, one by one, through a video element
// of the page.
//
// The browser says when it has a new picture to show
// (requestVideoFrameCallback) and what it knows about it. Every time is
// of the clock of performance.now(), in milliseconds since the page was
// opened. A hidden page is shown no picture, and so is told of none.
//
// Every picture that is told is later than the one told before it. A
// browser that is short of time can name the same moment for two
// pictures; the second is passed over, and shows afterwards as a step in
// the browser's count of pictures. Whoever works on the pictures in
// order, as a face tracker does, is stopped by a time that stands still.
//======================

// One number the browser tells about a picture, or null when it does not.
function told(metadata, name) {
    return typeof metadata[name] === "number" ? metadata[name] : null;
}

module.exports = {

    // Shows what a camera sees in a video element of the page.
    show: async function show(inputs) {
        inputs.video.srcObject = inputs.stream;
        return inputs.video.play();
    },

    // Takes the camera out of the video element.
    hide: function hide(video) {
        video.pause();
        video.srcObject = null;
    },

    //=====================
    // Calls onPicture for every picture the browser shows, with:
    //   at               when the page was told
    //   presented        how many pictures the element has shown so far:
    //                    a step of more than one says the page was not
    //                    told of some
    //   captureTime      when the camera took it, where the browser knows
    //   presentationTime when the browser handed it on to be shown
    //   mediaTime        the picture's own time in the camera's run, in
    //                    seconds
    //   width, height    its size in points of the picture
    // The next picture is asked for after onPicture is over: a page that
    // is slow with a picture is not told of those that went by meanwhile,
    // and does not fall behind.
    //======================
    watch: function watch(inputs) {
        const watching = { video: inputs.video, handle: null, stopped: false, last: null };
        function next(now, metadata) {
            if (watching.stopped) {
                return;
            }
            if (watching.last === null || now > watching.last) {
                watching.last = now;
                inputs.onPicture({
                    at: now,
                    presented: told(metadata, "presentedFrames"),
                    captureTime: told(metadata, "captureTime"),
                    presentationTime: told(metadata, "presentationTime"),
                    mediaTime: told(metadata, "mediaTime"),
                    width: told(metadata, "width"),
                    height: told(metadata, "height")
                });
            }
            if (!watching.stopped) {
                watching.handle = inputs.video.requestVideoFrameCallback(next);
            }
        }
        watching.handle = inputs.video.requestVideoFrameCallback(next);
        return watching;
    },

    // Stops telling. Safe to call twice.
    stopWatching: function stopWatching(watching) {
        if (watching.stopped) {
            return;
        }
        watching.stopped = true;
        watching.video.cancelVideoFrameCallback(watching.handle);
    }
};
