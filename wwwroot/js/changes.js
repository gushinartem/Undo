import { CaptureUpdateAction } from "exc";
import { state } from "./state.js";
import { connection, isConnected, byIndex } from "./server.js";
import { snapshot, addAction, forgetActions } from "./history.js";

const versions = new Map();
const sentFiles = new Set();

let saveTimer = null;
let pointerDown = false;

window.addEventListener("pointerdown", () => pointerDown = true, true);
window.addEventListener("pointerup", () => pointerDown = false, true);
window.addEventListener("pointercancel", () => pointerDown = false, true);



export function sendChanges(elements, appState) {
    const changed = elements.filter((el) =>
        versions.get(el.id) !== el.version &&
        el.id !== appState.editingTextElement?.id
    );
    if (changed.length === 0 || !isConnected()) return;

    changed.forEach((el) => versions.set(el.id, el.version));
    connection.invoke("Draw", state.boardId, changed);
    scheduleSave();
}

export function sendFiles(files) {
    if (!isConnected()) return;
    for (const file of Object.values(files)) {
        if (sentFiles.has(file.id)) continue;
        sentFiles.add(file.id);
        connection.invoke("SaveFile", state.boardId, file).catch((err) => console.log(err));
    }
}

function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        if (isDrawing()) scheduleSave();
        else saveFinished();
    }, 300);
}

function isDrawing() {
    const appState = state.api.getAppState();
    return pointerDown || appState.editingTextElement || appState.multiElement;
}
export function saveFinished(force = false) {
    if (!state.api || !isConnected()) return;
    if (!force && isDrawing()) return;

    state.api.getSceneElementsIncludingDeleted().forEach((el) => {
        const before = snapshot.get(el.id);
        const name = getActionName(before, el);
        if (!name) return;

        const after = structuredClone(el);
        connection.invoke("Save", state.boardId, name, after);
        snapshot.set(el.id, after);
        addAction({ id: el.id, name, title: name + " " + el.type, before: before ?? null, after });
    });
}

function getActionName(before, after) {
    if (!before) return after.isDeleted ? null : "Create";
    if (before.version === after.version) return null;
    if (after.isDeleted && !before.isDeleted) return "Remove";
    if (before.width !== after.width || before.height !== after.height) return "Resize";
    if (before.x !== after.x || before.y !== after.y) return "Move";
    return "Change";
}



export function applyDraw(received) {
    const merged = new Map();
    state.api.getSceneElementsIncludingDeleted().forEach((el) => merged.set(el.id, el));

    received.forEach((el) => {
        const local = merged.get(el.id);
        if (!local || el.version > local.version) {
            merged.set(el.id, el);
            rememberElement(el);
            forgetActions(el.id);
        }
    });

    const elements = [...merged.values()].sort(byIndex);
    const oldVersions = elements.map((el) => el.version);

    state.api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER });

    elements.forEach((el, i) => el.version = oldVersions[i]);
}

export function applyFile(file) {
    sentFiles.add(file.id);
    state.api.addFiles([file]);
}


export function rememberBoard(elements, files) {
    elements.forEach(rememberElement);
    Object.keys(files).forEach((id) => sentFiles.add(id));
}

function rememberElement(el) {
    versions.set(el.id, el.version);
    snapshot.set(el.id, structuredClone(el));
}

export function restoreVersions(elements) {
    elements.forEach((el) => el.version = versions.get(el.id) ?? el.version);
}

export function finishChanges() {
    saveFinished(true);
    clearTimeout(saveTimer);
}

export function forgetBoard() {
    versions.clear();
    sentFiles.clear();
}
