"use strict";

/**
 * Feature: what a heart-rate sensor's packet says.
 * The rule is the one of open-tests-spec, biofeedback/spec.md ("The
 * heart-rate packet"), and this function is held to that repository's
 * cases (tests/shared/heart-rate-packet-cases.json). Pure: bytes in, an
 * answer out.
 *
 * A packet that cannot be read is refused whole: nothing is taken from it,
 * since a packet that is wrong in one place cannot be trusted in another.
 * An interval is given as sent, in units of 1/1024 of a second.
 *
 * @param {(Uint8Array|Array<number>)} bytes - The packet, byte by byte
 * @returns {Object} { ok: true, heartRate, contact, energyExpended, intervals }
 *   or { ok: false, reason }
 */
module.exports = function parseHeartRatePacketFeature(bytes) {

    if (bytes.length === 0) {
        return { ok: false, reason: "empty" };
    }

    //=====================
    // The first byte: one flag in each bit. Bits 5 to 7 are not in use; a
    // later version of the service may give them a meaning that moves the
    // rest of the packet, so a packet that sets one is not guessed at.
    //======================
    const flags = bytes[0];
    if ((flags & 0xE0) !== 0) {
        return { ok: false, reason: "reserved-flags" };
    }
    const rateInTwoBytes = (flags & 0x01) !== 0;
    const contactNow = (flags & 0x02) !== 0;
    const contactKnown = (flags & 0x04) !== 0;
    const hasEnergy = (flags & 0x08) !== 0;
    const hasIntervals = (flags & 0x10) !== 0;

    // A number of two bytes has its low byte first.
    let at = 1;
    const rateBytes = rateInTwoBytes ? 2 : 1;
    if (at + rateBytes > bytes.length) {
        return { ok: false, reason: "cut-short" };
    }
    const heartRate = rateInTwoBytes ? bytes[at] + bytes[at + 1] * 256 : bytes[at];
    at += rateBytes;

    let energyExpended = null;
    if (hasEnergy) {
        if (at + 2 > bytes.length) {
            return { ok: false, reason: "cut-short" };
        }
        energyExpended = bytes[at] + bytes[at + 1] * 256;
        at += 2;
    }

    //=====================
    // Every two bytes that are left are one interval, the oldest first.
    // One byte left over is half an interval; bytes left when the flags
    // announce no interval are bytes nothing accounts for.
    //======================
    const left = bytes.length - at;
    const intervals = [];
    if (hasIntervals) {
        if (left % 2 !== 0) {
            return { ok: false, reason: "cut-short" };
        }
        for (let here = at; here < bytes.length; here += 2) {
            intervals.push(bytes[here] + bytes[here + 1] * 256);
        }
    } else if (left !== 0) {
        return { ok: false, reason: "unexpected-bytes" };
    }

    let contact = "not-supported";
    if (contactKnown) {
        contact = contactNow ? "detected" : "not-detected";
    }

    return {
        ok: true,
        heartRate: heartRate,
        contact: contact,
        energyExpended: energyExpended,
        intervals: intervals
    };
};
