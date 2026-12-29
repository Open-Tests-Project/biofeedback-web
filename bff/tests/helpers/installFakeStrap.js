"use strict";

//=====================
// A heart-rate strap that is not there: what a browser's Web Bluetooth
// gives a page, made of plain objects, so that the driver and the page can
// be tried without a strap and without a person to choose it.
//
// The function stands alone (it names nothing outside itself), because the
// browser tests hand it to the page as it is. It puts the pretended
// Bluetooth in navigator.bluetooth and gives back the handle that plays
// the strap; in a page the handle is also window.__strap.
//
// options:
//   name          the strap's name (default "Polar H10 12345678")
//   bluetooth     false: the browser has no Bluetooth at all
//   chooser       "closed": the person closes the list without choosing
//   reach         false: the strap does not answer when connected to;
//                 "late": it answers only when the test says so (answer()),
//                 and until then the browser waits without end
//   heartRate     false: the device has no heart-rate service
//   facts         false: the strap tells nothing about itself
//======================
module.exports = function installFakeStrap(options) {

    const settings = Object.assign({ name: "Polar H10 12345678" }, options || {});

    function failure(name, message) {
        const error = new Error(message);
        error.name = name;
        return error;
    }

    // Something that can be listened to, as a device and a characteristic are.
    function listenable(target) {
        const listeners = {};
        target.addEventListener = function addEventListener(type, listener) {
            listeners[type] = (listeners[type] || []).concat(listener);
        };
        target.removeEventListener = function removeEventListener(type, listener) {
            listeners[type] = (listeners[type] || []).filter(function other(kept) {
                return kept !== listener;
            });
        };
        target.fire = function fire(type, event) {
            (listeners[type] || []).slice().forEach(function call(listener) {
                listener(event);
            });
        };
        target.listening = function listening(type) {
            return (listeners[type] || []).length;
        };
        return target;
    }

    function view(bytes) {
        return new DataView(Uint8Array.from(bytes).buffer);
    }

    function text(value) {
        return view(Array.from(new TextEncoder().encode(value)));
    }

    const strap = { asked: [], connects: 0, notifying: false, stops: 0, waiting: [], answered: false };

    const measurement = listenable({
        startNotifications: async function startNotifications() {
            strap.notifying = true;
            return measurement;
        },
        stopNotifications: async function stopNotifications() {
            strap.notifying = false;
            strap.stops += 1;
            return measurement;
        }
    });

    const readable = {
        "battery_service": { "battery_level": view([87]) },
        "device_information": {
            "manufacturer_name_string": text("Polar Electro Oy"),
            "model_number_string": text("H10"),
            // A text that ends in a zero byte, as some straps send it.
            "firmware_revision_string": text("5.0.0\u0000")
        }
    };

    const server = {
        getPrimaryService: async function getPrimaryService(service) {
            if (service === "heart_rate" && settings.heartRate !== false) {
                return {
                    getCharacteristic: async function getCharacteristic(characteristic) {
                        if (characteristic !== "heart_rate_measurement") {
                            throw failure("NotFoundError", "No such characteristic");
                        }
                        return measurement;
                    }
                };
            }
            if (Object.hasOwn(readable, service) && settings.facts !== false) {
                return {
                    getCharacteristic: async function getCharacteristic(characteristic) {
                        if (!Object.hasOwn(readable[service], characteristic)) {
                            throw failure("NotFoundError", "No such characteristic");
                        }
                        return {
                            readValue: async function readValue() {
                                return readable[service][characteristic];
                            }
                        };
                    }
                };
            }
            throw failure(service === "heart_rate" ? "NotSupportedError" : "NotFoundError", "No such service");
        }
    };

    const device = listenable({ name: settings.name, gatt: null });
    device.gatt = {
        connected: false,
        connect: async function connect() {
            strap.connects += 1;
            if (settings.reach === false) {
                throw failure("NetworkError", "Connection attempt failed.");
            }
            if (settings.reach === "late" && !strap.answered) {
                return new Promise(function waiting(resolve) {
                    strap.waiting.push(function answer() {
                        device.gatt.connected = true;
                        resolve(server);
                    });
                });
            }
            device.gatt.connected = true;
            return server;
        },
        // A browser tells its listeners also when the page itself lets go.
        disconnect: function disconnect() {
            if (device.gatt.connected) {
                device.gatt.connected = false;
                strap.notifying = false;
                device.fire("gattserverdisconnected", { target: device });
            }
        }
    };

    strap.device = device;
    strap.measurement = measurement;

    // The strap sends a packet, written as in the shared cases: "10 48 00 04".
    strap.send = function send(written) {
        if (!device.gatt.connected || !strap.notifying) {
            return false;
        }
        const bytes = written === "" ? [] : written.split(" ").map(function byte(pair) {
            return parseInt(pair, 16);
        });
        measurement.fire("characteristicvaluechanged", { target: { value: view(bytes) } });
        return true;
    };

    // The strap comes into reach: every attempt that was waiting is answered.
    strap.answer = function answer() {
        strap.answered = true;
        strap.waiting.splice(0).forEach(function each(answerOne) {
            answerOne();
        });
    };

    // The strap goes out of reach: the connection is lost.
    strap.drop = function drop() {
        device.gatt.disconnect();
    };

    const bluetooth = {
        getAvailability: async function getAvailability() {
            return true;
        },
        requestDevice: async function requestDevice(request) {
            strap.asked.push(request);
            if (settings.chooser === "closed") {
                throw failure("NotFoundError", "User cancelled the requestDevice() chooser.");
            }
            return device;
        }
    };

    Object.defineProperty(navigator, "bluetooth", {
        value: settings.bluetooth === false ? undefined : bluetooth,
        configurable: true
    });
    if (typeof window === "object") {
        window.__strap = strap;
    }
    return strap;
};
