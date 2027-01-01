"use strict";

const findProtocolProblems = require("frontend/src/features/findProtocolProblems");

/**
 * Feature: what this page shows of a protocol file. The page shows one
 * paced block and nothing else yet, so a protocol is one it can run when
 * the shared rules accept the file and it has one block, a paced one. A
 * protocol with a rest or with more blocks is refused, and not run in part.
 * @param {Object} inputs
 * @param {*} inputs.document - The protocol file, read from JSON
 * @returns {Object} { ok: true, data: { blockId, inMs, outMs, totalMs, share, spreads, nearerThan } } or { ok: false, reason }
 */
module.exports = function planPacedBlockFeature(inputs) {
    const document = inputs.document;
    if (findProtocolProblems(document).length > 0) {
        return { ok: false, reason: "refused" };
    }
    if (document.blocks.length !== 1 || document.blocks[0].kind !== "paced") {
        return { ok: false, reason: "not-one-paced-block" };
    }
    const block = document.blocks[0];
    return {
        ok: true,
        data: {
            blockId: block.id,
            inMs: block.pacer.inMs,
            outMs: block.pacer.outMs,
            totalMs: block.seconds * 1000,
            share: document.faults.share,
            spreads: document.faults.spreads,
            nearerThan: document.faults.nearerThan
        }
    };
};
