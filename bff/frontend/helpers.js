"use strict";

//=====================
// What a service of a page gives back, whatever happened: it never throws.
//   { ok: true, data }
//   { ok: false, message, errors }
// "message" is the server's code for what went wrong (API_NOT_REACHED, ...);
// the page turns it into a sentence in its language.
//======================
module.exports = {

    // The server's envelope { code, data?, message?, errors? } as a result.
    envelopeToResult: function envelopeToResult(envelope) {
        if (envelope === null || typeof envelope !== "object" || !Number.isInteger(envelope.code)) {
            return { ok: false, message: "ANSWER_NOT_UNDERSTOOD", errors: [] };
        }
        if (envelope.code >= 200 && envelope.code < 300) {
            return { ok: true, data: envelope.data };
        }
        return {
            ok: false,
            message: typeof envelope.message === "string" ? envelope.message : "REQUEST_REFUSED",
            errors: Array.isArray(envelope.errors) ? envelope.errors : []
        };
    },

    // An error that was thrown (the server was not reached, a feature
    // refused its input) as a result.
    errorToResult: function errorToResult(error, message) {
        return { ok: false, message: message, errors: [] };
    }
};
