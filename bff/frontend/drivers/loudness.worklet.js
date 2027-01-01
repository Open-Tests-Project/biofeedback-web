"use strict";

//=====================
// The program of the audio thread: how loud the microphone is, window by
// window. The browser runs it apart from the page and hands it the sound
// in blocks of 128 samples; nothing of the sound itself leaves this
// thread, only three numbers for every window:
//   frame  which sample the window begins at, counted by the browser
//          since the sound was started
//   rms    the root of the mean of the squares of its samples
//   peak   its largest sample, without its sign
// A sample is between -1 and 1. The windows follow one another with no
// sample between them and none in two. Where a block has no sound in it
// (nothing is connected yet), the window being filled is dropped, so that
// no window is made of samples that were not next to each other.
//
// The browser requires a class here; this is loaded by its address and is
// not part of a page's script.
//======================
class LoudnessMeter extends AudioWorkletProcessor {

    constructor(options) {
        super();
        this.windowSamples = options.processorOptions.windowSamples;
        this.count = 0;
        this.sum = 0;
        this.peak = 0;
        this.first = 0;
    }

    process(inputs) {
        const samples = inputs[0][0];
        if (samples === undefined) {
            this.count = 0;
            return true;
        }
        for (let index = 0; index < samples.length; index += 1) {
            if (this.count === 0) {
                this.first = currentFrame + index;
                this.sum = 0;
                this.peak = 0;
            }
            const sample = samples[index];
            this.sum += sample * sample;
            this.peak = Math.max(this.peak, Math.abs(sample));
            this.count += 1;
            if (this.count === this.windowSamples) {
                this.port.postMessage({ frame: this.first, rms: Math.sqrt(this.sum / this.count), peak: this.peak });
                this.count = 0;
            }
        }
        return true;
    }
}

registerProcessor("loudness-meter", LoudnessMeter);
