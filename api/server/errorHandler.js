"use strict";

//=====================
// Every answer that is not a service's own passes here.
// - A request that does not fit the description is the caller's mistake:
//   400, with what did not fit.
// - Anything else is ours: 500, one line on stderr for the person who runs
//   the API, and nothing of the error in the answer (an error's text can
//   hold a path or a value that is not the caller's to see).
//======================
module.exports = function errorHandler(error, request, reply) {

    if (error.validation) {
        const errors = error.validation.map(function describe(item) {
            return { message: item.message, field: item.instancePath || error.validationContext };
        });
        return reply.code(400).send({ code: 400, message: "The request is not what the API expects", errors: errors });
    }

    if (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500) {
        return reply.code(error.statusCode).send({ code: error.statusCode, message: error.code || "The request was refused" });
    }

    console.error(JSON.stringify({
        level: "error",
        event: "SERVER_ERROR",
        method: request.method,
        route: request.routeOptions && request.routeOptions.url,
        name: error.name,
        message: String(error.message).slice(0, 500),
        stack: String(error.stack).slice(0, 8000)
    }));
    return reply.code(500).send({ code: 500, message: "The API failed" });
};
