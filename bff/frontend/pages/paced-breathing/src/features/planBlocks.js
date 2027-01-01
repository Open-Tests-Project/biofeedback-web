"use strict";

const findProtocolProblems = require("frontend/src/features/findProtocolProblems");

/**
 * Feature: what this page runs of a protocol file. Pure.
 *
 * A session is the protocol's blocks one after the other with nothing
 * between them, each for as long as the file says: a rest, in which
 * nothing is shown to follow, or a paced block, with the circle. The
 * moment each block begins and ends is counted from the start of the
 * session. A file the shared rules refuse is not run, in whole or in part.
 *
 * @param {Object} inputs
 * @param {*} inputs.document - The protocol file, read from JSON
 * @returns {Object} { ok: true, data: { blocks, totalMs, share, spreads,
 *   nearerThan } }, each block { id, kind, startMs, endMs, inMs, outMs }
 *   with inMs and outMs null in a rest; or { ok: false, reason: "refused" }
 */
module.exports = function planBlocksFeature(inputs) {

    const document = inputs.document;
    if (findProtocolProblems(document).length > 0) {
        return { ok: false, reason: "refused" };
    }

    const blocks = [];
    let at = 0;
    for (const block of document.blocks) {
        const paced = block.kind === "paced";
        blocks.push({
            id: block.id,
            kind: block.kind,
            startMs: at,
            endMs: at + block.seconds * 1000,
            inMs: paced ? block.pacer.inMs : null,
            outMs: paced ? block.pacer.outMs : null
        });
        at += block.seconds * 1000;
    }

    return {
        ok: true,
        data: {
            blocks: blocks,
            totalMs: at,
            share: document.faults.share,
            spreads: document.faults.spreads,
            nearerThan: document.faults.nearerThan
        }
    };
};
