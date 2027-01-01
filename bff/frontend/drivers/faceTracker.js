"use strict";

const vision = require("@mediapipe/tasks-vision");

//=====================
// Driver: finds the points of a face in a picture (MediaPipe's Face
// Landmarker). The tracker is a program that runs in this page: its
// loader, its WebAssembly and its model are files of this server, and a
// picture is worked on here and goes nowhere.
//
// The package is held at version 0.10.35 on purpose: from 1.0.0 on it
// sends figures about its use to its maker once a minute, with no way to
// switch that off. A scenario holds the pages to asking nothing of another
// computer (tests/hooks.js).
//
// It decides nothing: the points are passed on as the tracker gives them.
//======================
module.exports = {

    //=====================
    // Which tracker this is, for a log: the package and its version (a
    // test holds the version to the one installed), and where it works.
    //======================
    readFacts: function readFacts() {
        return { package: "@mediapipe/tasks-vision", packageVersion: "0.10.35", delegate: "CPU" };
    },

    //=====================
    // Starts a tracker for the pictures of a video, one face at most.
    // - loaderAddress, binaryAddress: the tracker's program
    // - model: the bytes of the model file
    // - the three confidences are the tracker's own settings, each between
    //   0 and 1: how sure it must be that a face is there, that the points
    //   are on it, and that it is still the face of the picture before
    // It works on the processor, not on the graphics card: the two do not
    // give the same numbers, and a processor gives the same ones on every
    // computer.
    //======================
    open: async function open(inputs) {
        return vision.FaceLandmarker.createFromOptions(
            { wasmLoaderPath: inputs.loaderAddress, wasmBinaryPath: inputs.binaryAddress },
            {
                baseOptions: { modelAssetBuffer: inputs.model, delegate: "CPU" },
                runningMode: "VIDEO",
                numFaces: 1,
                minFaceDetectionConfidence: inputs.minFaceDetectionConfidence,
                minFacePresenceConfidence: inputs.minFacePresenceConfidence,
                minTrackingConfidence: inputs.minTrackingConfidence,
                outputFaceBlendshapes: false,
                outputFacialTransformationMatrixes: true
            }
        );
    },

    //=====================
    // The face in the picture a video element shows now:
    //   { landmarks, matrix }
    // landmarks: the 478 points of the face, each { x, y, z } with x and y
    // as shares of the picture's width and height, or null when no face
    // is found. matrix: the 16 numbers that say how the head is turned and
    // where it is, or null. atMs has to be later at every call.
    //======================
    track: function track(inputs) {
        const found = inputs.tracker.detectForVideo(inputs.video, inputs.atMs);
        const faces = found.faceLandmarks;
        const matrixes = found.facialTransformationMatrixes;
        return {
            landmarks: Array.isArray(faces) && faces.length > 0 ? faces[0] : null,
            matrix: Array.isArray(matrixes) && matrixes.length > 0 ? Array.from(matrixes[0].data) : null
        };
    },

    // Ends a tracker and gives its memory back.
    close: function close(tracker) {
        tracker.close();
    }
};
