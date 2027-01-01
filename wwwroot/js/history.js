import { CaptureUpdateAction } from "exc";
import { state } from "./state.js";
import { connection, isConnected } from "./server.js";

export const snapshot = new Map();

const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");

let undoStack = [];
let redoStack = [];

undoBtn.addEventListener("click", undo);
redoBtn.addEventListener("click", redo);

export function addAction(action) {
    undoStack.push(action);
    redoStack = [];
    updateButtons();
}

export function forgetActions(elId) {
    undoStack = undoStack.filter((action) => action.id !== elId);
    redoStack = redoStack.filter((action) => action.id !== elId);
    updateButtons();
}

export function clearHistory() {
    undoStack = [];
    redoStack = [];
    snapshot.clear();
    updateButtons();
}

export function undo() {
    moveAction(undoStack, redoStack, "before", "Undo");
}

export function redo() {
    moveAction(redoStack, undoStack, "after", "Redo");
}

function moveAction(from, to, side, kind) {
    if (from.length === 0 || !isConnected()) return;

    const action = from.pop();
    applyState(action.id, action[side], `${kind} ${action.name.toLowerCase()}`);
    to.push(action);
    updateButtons();
}

function applyState(id, oldState, actionName) {
    const elements = state.api.getSceneElementsIncludingDeleted();
    const current = elements.find((el) => el.id === id);

    const restored = structuredClone(oldState ?? { ...current, isDeleted: true });
    restored.version = current.version + 1;
    restored.versionNonce = Math.floor(Math.random() * 2 ** 31);

    snapshot.set(id, structuredClone(restored));

    state.api.updateScene({
        elements: elements.map((el) => el.id === id ? restored : el),
        captureUpdate: CaptureUpdateAction.NEVER
    });

    connection.invoke("Save", state.boardId, actionName, restored);
}

function updateButtons() {
    undoBtn.disabled = undoStack.length === 0;
    redoBtn.disabled = redoStack.length === 0;
}
