"use strict";

//=====================
// Driver: hands a text to the person as a file to keep. The file is made
// in the browser and goes where the browser saves its downloads; nothing
// is sent anywhere.
//======================
module.exports = function downloadText(inputs) {
    const address = URL.createObjectURL(new Blob([inputs.text], { type: inputs.type }));
    const link = document.createElement("a");
    link.href = address;
    link.download = inputs.name;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // The browser has taken the text by now; a little later the address
    // can be given back.
    setTimeout(function release() {
        URL.revokeObjectURL(address);
    }, 10000);
};
