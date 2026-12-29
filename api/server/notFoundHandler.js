"use strict";

module.exports = function notFoundHandler(request, reply) {
    return reply.code(404).send({ code: 404, message: "There is nothing at this path" });
};
