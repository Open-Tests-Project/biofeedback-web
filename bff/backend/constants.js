"use strict";

//=====================
// Every path of the server is named here and nowhere else.
// The pages ask for everything through one path, /api/action/<action>: the
// actions are named in ACTIONS and the route answers no other.
//======================
module.exports = {
    PATHS: {
        HOME: "/",
        SENSOR_CHECK: "/sensor-check",
        PACED_BREATHING: "/paced-breathing",
        SPEECH_RECORDING: "/speech-recording",
        SPEECH_MARKS: "/speech-marks",
        ACTION: "/api/action/:action",
        PUBLIC: "/public/"
    },
    ACTIONS: {
        GET_API_HEALTH: "getApiHealth"
    }
};
