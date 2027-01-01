import { state } from "./state.js";

const system = navigator.clipboard;
const channel = new BroadcastChannel("clipboard");
const nothing = "There is nothing to paste";

let copied = null;
let menuPoint = null;

channel.addEventListener("message", (event) => copied = event.data);

window.addEventListener("pointerdown", (event) => {
    if (!(event.target instanceof HTMLCanvasElement)) return;
    menuPoint = { clientX: event.clientX, clientY: event.clientY };
}, true);

for (const type of ["copy", "cut", "paste"]) {
    window.addEventListener(type, () => document.addEventListener(type, rememberEvent, { once: true }), true);
}

if (system) watchSystemClipboard();
else Object.defineProperty(navigator, "clipboard", { value: { read }, configurable: true });

function watchSystemClipboard() {
    const writeText = system.writeText?.bind(system);
    const write = system.write?.bind(system);

    system.read = read;
    if (writeText) system.writeText = (text) => {
        remember({ "text/plain": text });
        return writeText(text);
    };
    if (write) system.write = async (items) => {
        await write(items);
        remember(await getContent(items));
    };
}

function rememberEvent(event) {
    const data = event.clipboardData;
    const content = {};

    for (const type of ["text/plain", "text/html"]) {
        if (data.getData(type)) content[type] = data.getData(type);
    }
    for (const file of data.files) content[file.type] = file;

    if (event.type !== "paste" && !event.defaultPrevented) {
        content["text/plain"] ??= getSelectedText(event.target);
    }
    remember(content);
}

function getSelectedText(target) {
    if (!target.matches?.("input, textarea")) return getSelection().toString();
    return target.value.slice(target.selectionStart, target.selectionEnd);
}

function remember(content) {
    if (!Object.values(content).some(Boolean)) return;
    copied = content;
    channel.postMessage(content);
}

async function read() {
    const { items, blocked } = await readSystem();
    const found = blocked && copied ? [createItem(copied)] : items;

    if (!found.some((item) => item.types.length > 0)) {
        state.api?.setToast({ message: blocked ? getBlockedMessage() : nothing, duration: 4000 });
        throw new DOMException(nothing, "NotAllowedError");
    }

    if (menuPoint) document.dispatchEvent(new PointerEvent("pointermove", menuPoint));
    return found;
}

async function readSystem() {
    if (!system?.read) return { items: [], blocked: true };
    try {
        return { items: await Clipboard.prototype.read.call(system), blocked: false };
    } catch (err) {
        return { items: [], blocked: err.name === "NotAllowedError" };
    }
}

async function getContent(items) {
    const content = {};
    for (const item of items) {
        for (const type of item.types) content[type] = await item.getType(type);
    }
    return content;
}

function createItem(content) {
    return {
        types: Object.keys(content),
        getType: async (type) => new Blob([content[type]], { type })
    };
}

function getBlockedMessage() {
    if (matchMedia("(pointer: coarse)").matches) return "Copy something on the board first";
    const key = navigator.platform.startsWith("Mac") ? "Cmd" : "Ctrl";
    return `Press ${key}+V to paste`;
}
