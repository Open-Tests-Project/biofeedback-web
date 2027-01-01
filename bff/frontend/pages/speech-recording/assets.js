"use strict";

//=====================
// The addresses of what this page loads while it runs: the face tracker's
// program and model, and the program of the audio thread. The build
// copies each file as it is and gives its address here
// (frontend/webpack.config.js); all of them are this server's.
//======================
module.exports = {
    trackerLoader: require("@mediapipe/tasks-vision/vision_wasm_internal.js"),
    trackerBinary: require("@mediapipe/tasks-vision/vision_wasm_internal.wasm"),
    faceModel: require("frontend/models/face_landmarker.task"),
    loudnessWorklet: require("frontend/drivers/loudness.worklet.js")
};
