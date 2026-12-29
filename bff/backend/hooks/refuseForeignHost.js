"use strict";

/**
 * A hook that refuses a request made for a name that is not allowed.
 * @param {Array<string>} allowedHosts - Names in lowercase, without a port
 * @returns {Function} The onRequest hook
 */
module.exports = function refuseForeignHostFactory(allowedHosts) {

    return async function refuseForeignHost(request, reply) {

        //=====================
        // The Host header is "name" or "name:port"; an IPv6 name is in
        // square brackets and holds colons of its own, so the port is cut
        // only after the closing bracket.
        //======================
        const header = String(request.headers.host || "").toLowerCase();
        const name = header.startsWith("[") ? header.slice(0, header.indexOf("]") + 1) : header.split(":")[0];

        if (!allowedHosts.includes(name)) {
            return reply.code(403).send({ code: 403, message: "HOST_NOT_ALLOWED" });
        }
    };
};
