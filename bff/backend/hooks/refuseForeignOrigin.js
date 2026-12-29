"use strict";

//=====================
// A hook for the actions: only a page of this server may ask for one.
// Another site open in the same browser can send a request here (the
// browser does not stop the sending, only the reading of the answer), and
// an action may change something. Two things the browser writes by itself
// and a page cannot forge tell the two apart:
// - Sec-Fetch-Site says where the request comes from relative to us;
// - Origin names the site of the page, and must be the name we were asked
//   under.
// A request with neither comes from a program that is not a browser (a
// test, curl) and is let through: such a program needs no trick to reach us.
//======================
module.exports = async function refuseForeignOrigin(request, reply) {

    const site = request.headers["sec-fetch-site"];
    if (site !== undefined && site !== "same-origin") {
        return reply.code(403).send({ code: 403, message: "ORIGIN_NOT_ALLOWED" });
    }

    const origin = request.headers.origin;
    if (origin !== undefined) {
        let host = null;
        try {
            host = new URL(origin).host;
        } catch (error) {
            host = null;
        }
        if (host === null || host.toLowerCase() !== String(request.headers.host || "").toLowerCase()) {
            return reply.code(403).send({ code: 403, message: "ORIGIN_NOT_ALLOWED" });
        }
    }
};
