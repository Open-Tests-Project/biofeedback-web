"use strict";

//=====================
// Driver: hands a text, or bytes the page holds, to the person as a file
// to keep. The file is made in the browser and goes where the browser
// saves its downloads; nothing is sent anywhere.
//======================
function hand(blob, name) {
    const address = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = address;
    link.download = name;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // The browser has taken the file by now; a little later the address
    // can be given back.
    setTimeout(function release() {
        URL.revokeObjectURL(address);
    }, 10000);
}

module.exports = {
    text: function text(inputs) {
        hand(new Blob([inputs.text], { type: inputs.type }), inputs.name);
    },
    blob: function blob(inputs) {
        hand(inputs.blob, inputs.name);
    }
};
