"use strict";

const pacerAt = require("frontend/pages/paced-breathing/src/features/pacerAt");

/**
 * Feature: where a session is at a moment: which block, how long is left
 * of it, and, in a paced block, where the pacer is. Pure.
 *
 * A block runs from its start up to, and not at, its end: the moment one
 * ends is the first moment of the next. The breaths of a paced block are
 * counted from the start of the block.
 *
 * @param {Object} inputs
 * @param {number} inputs.elapsedMs - Since the session started, in milliseconds
 * @param {Array<Object>} inputs.blocks - As planBlocks gives them
 * @param {number} inputs.smallestScale - The circle's width at its smallest
 * @returns {Object} { ok: true, ended: false, number, count, id, kind,
 *   leftMs, pacer } with number counted from 1, count how many blocks the
 *   session has, leftMs what is left of the block and pacer as pacerAt
 *   gives it, null in a rest; { ok: true, ended: true, ... } with the rest
 *   null once the last block is over; or { ok: false, reason }
 */
module.exports = function blockAtFeature(inputs) {

    const blocks = inputs.blocks;
    if (!Array.isArray(blocks) || blocks.length === 0) {
        return { ok: false, reason: "blocks" };
    }
    if (typeof inputs.elapsedMs !== "number" || !(inputs.elapsedMs >= 0)) {
        return { ok: false, reason: "elapsedMs" };
    }

    const place = blocks.findIndex(function notOver(block) {
        return inputs.elapsedMs < block.endMs;
    });
    if (place === -1) {
        return { ok: true, ended: true, number: null, count: blocks.length, id: null, kind: null, leftMs: 0, pacer: null };
    }

    const block = blocks[place];
    let pacer = null;
    if (block.kind === "paced") {
        pacer = pacerAt({
            elapsedMs: inputs.elapsedMs - block.startMs,
            inMs: block.inMs,
            outMs: block.outMs,
            totalMs: block.endMs - block.startMs,
            smallestScale: inputs.smallestScale
        });
        if (pacer.ok !== true) {
            return pacer;
        }
    }

    return {
        ok: true,
        ended: false,
        number: place + 1,
        count: blocks.length,
        id: block.id,
        kind: block.kind,
        leftMs: block.endMs - inputs.elapsedMs,
        pacer: pacer
    };
};
