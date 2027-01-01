"use strict";

//=====================
// Driver: how loud a microphone is, window by window. The sound is
// measured in the browser's audio thread (loudness.worklet.js) and only
// the measure of each window reaches the page; the sound is not kept, not
// played and not sent.
//======================
module.exports = {

    //=====================
    // Starts the browser's sound and loads the program of the audio
    // thread (workletAddress). The meter it gives says how many samples
    // a second the sound runs at (sampleRate), which is known only now
    // and which the size of a window depends on.
    //======================
    open: async function open(inputs) {
        const context = new AudioContext();
        const meter = { context: context, sampleRate: context.sampleRate, source: null, node: null };
        try {
            await context.audioWorklet.addModule(inputs.workletAddress);
        } catch (error) {
            // Half a meter is none.
            await module.exports.close(meter);
            throw error;
        }
        return meter;
    },

    //=====================
    // Measures the microphone of a stream in windows of windowSamples
    // samples. From then on onWindow({ receivedAt, frame, rms, peak }) for
    // every window. receivedAt is performance.now() when the page was
    // told, which is later than the sound by an amount that changes; frame
    // is the browser's own count of samples, which does not.
    //======================
    listen: async function listen(inputs) {
        const meter = inputs.meter;
        meter.source = meter.context.createMediaStreamSource(inputs.stream);
        meter.node = new AudioWorkletNode(meter.context, "loudness-meter", {
            numberOfInputs: 1,
            numberOfOutputs: 0,
            channelCount: 1,
            channelCountMode: "explicit",
            processorOptions: { windowSamples: inputs.windowSamples }
        });
        meter.node.port.onmessage = function windowMeasured(event) {
            const receivedAt = performance.now();
            inputs.onWindow({ receivedAt: receivedAt, frame: event.data.frame, rms: event.data.rms, peak: event.data.peak });
        };
        meter.source.connect(meter.node);
        // A browser may hold the sound back until the person has done
        // something on the page; they have, by pressing the button.
        return meter.context.resume();
    },

    //=====================
    // What ties the count of samples to the page's clock: the browser
    // says which moment of its sound (contextTime, in seconds: the count
    // of samples over the rate) is reaching the loudspeaker at which
    // moment of performance.now() (performanceTime). currentTime is how
    // far the sound has been worked out. The two latencies are the
    // browser's own guess, in seconds, or null.
    //======================
    readClock: function readClock(meter) {
        const stamp = meter.context.getOutputTimestamp();
        return {
            at: performance.now(),
            contextTime: stamp.contextTime,
            performanceTime: stamp.performanceTime,
            currentTime: meter.context.currentTime,
            baseLatency: typeof meter.context.baseLatency === "number" ? meter.context.baseLatency : null,
            outputLatency: typeof meter.context.outputLatency === "number" ? meter.context.outputLatency : null
        };
    },

    // Stops measuring and gives the sound back. Safe to call twice.
    close: async function close(meter) {
        if (meter.node !== null) {
            meter.node.port.onmessage = null;
            meter.node.disconnect();
        }
        if (meter.source !== null) {
            meter.source.disconnect();
        }
        if (meter.context.state !== "closed") {
            await meter.context.close();
        }
    }
};
