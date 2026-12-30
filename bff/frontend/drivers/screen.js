"use strict";

//=====================
// Driver: keeps the screen on. A device left untouched dims and then turns
// off its screen, and a page that nobody touches for some minutes is
// exactly what a guided breathing is. The browser gives the hold back by
// itself when the page is hidden.
//======================
module.exports = {
    keepOn: async function keepOn() {
        return navigator.wakeLock.request("screen");
    },
    letGo: async function letGo(hold) {
        return hold.release();
    }
};
