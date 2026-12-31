import React from  "react";
import {createRoot} from "react-dom/client";
import { Excalidraw, CaptureUpdateAction, MainMenu } from "exc";


let api = null;
let undoStack = [];
let redoStack = [];
let saveTimer = null;
let pointerDown = false;
let savedElements = [];
let boardId = null;

const versions = new Map();
const snapshot = new Map();
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const form = document.getElementById("joinForm");
const select = document.getElementById("boardSelect");
const inputUserName = document.getElementById("userName");
const h = React.createElement;


var connection = new signalR.HubConnectionBuilder().withUrl("/drawHub").build();





connection.on("Draw", function (received) {
    if(!api) return;

    const merged = new Map();
    api.getSceneElementsIncludingDeleted().forEach((el) => merged.set(el.id , el));


    received.forEach((el) =>{
        const local = merged.get(el.id);
        if(!local || el.version > local.version){
            merged.set(el.id , el);
            versions.set(el.id , el.version);
            snapshot.set(el.id , structuredClone(el));
            blockElement(el.id);
        }
    });

    api.updateScene({
        elements: [...merged.values()],
        captureUpdate: CaptureUpdateAction.NEVER
    });
});


function handleChanges(elements){

    const changed = elements.filter(
        (el) => versions.get(el.id) != el.version
    );

    if(changed.length == 0) return;
    if(connection.state != signalR.HubConnectionState.Connected) return;

    changed.forEach(function (el) {
        versions.set(el.id , el.version);
    });

    connection.invoke("Draw",boardId, changed);
    scheduleSave();
}




function saveFinished(){
    if(!api || connection.state !== signalR.HubConnectionState.Connected) return;

    const state = api.getAppState();
    if(state.editingTextElement || state.multiElement) return;

    api.getSceneElementsIncludingDeleted().forEach((el) => {
        const before = snapshot.get(el.id);
        const name = getActionName(before, el);
        if(!name) return;

        const after = structuredClone(el);
        connection.invoke("Save" , boardId , name, after);
        snapshot.set(el.id, after);

        undoStack.push({
            id: el.id,
            title: name + " " + el.type,
            before: before ?? null,
            after: after,
            blocked: false
        });

        // since we change the history , old redo actions are forgotten
        redoStack = [];
    });
    updateButtons();
}

function getActionName(before, after) {
    if (!before) return after.isDeleted ? null : "Create";
    if (before.version === after.version) return null;
    if (after.isDeleted && !before.isDeleted) return "Remove";
    if (before.width !== after.width || before.height !== after.height) return "Resize";
    if (before.x !== after.x || before.y !== after.y) return "Move";
    return "Change";
}


function blockElement(elId) {
    for (const action of [...undoStack, ...redoStack]) {
        if (action.id === elId) action.blocked = true;
    }
    updateButtons();
}

function applyState(id, state){
    const elements = api.getSceneElementsIncludingDeleted();
    const current = elements.find((el) => el.id === id);

    const restored = structuredClone(state ?? { ...current, isDeleted: true });
    restored.version = current.version + 1;
    restored.versionNonce = Math.floor(Math.random() * 2 ** 31);

    snapshot.set(id, structuredClone(restored));

    api.updateScene({
        elements: elements.map((el) => el.id === id ? restored : el),
        captureUpdate: CaptureUpdateAction.NEVER
    });

    connection.invoke("Save", boardId, restored.isDeleted ? "Remove" : "Change"
        , restored);
}







function undo() {
    if (!api || connection.state !== signalR.HubConnectionState.Connected) return;

    const action = takeLast(undoStack);
    if (!action) return;
    applyState(action.id, action.before);
    redoStack.push(action);
    updateButtons();
}

function redo() {
    if (!api || connection.state !== signalR.HubConnectionState.Connected) return;

    const action = takeLast(redoStack);
    if (!action) return;
    applyState(action.id, action.after);
    undoStack.push(action);
    updateButtons();
}


function takeLast(stack) {
    while (stack.length > 0) {
        const action = stack.pop();
        if (!action.blocked) return action;
    }
    return null;
}




function updateButtons(){
    const nextUndo = undoStack.findLast((a) => !a.blocked);
    const nextRedo = redoStack.findLast((a) => !a.blocked);

    undoBtn.disabled = !nextUndo;
    redoBtn.disabled = !nextRedo;
}


function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        const state = api.getAppState();
        if (pointerDown || state.editingTextElement || state.multiElement) {
            scheduleSave();
            return;
        }
        saveFinished();
    }, 300);
}



function App() {
    return h(Excalidraw, {
        excalidrawAPI: (value) => {
            api = value;
            api.onPointerUp(() => setTimeout(saveFinished, 0));
        },
        onChange: handleChanges,
        UIOptions: { tools: { image: false } },
        initialData: { elements: savedElements },
    },
        h(MainMenu, null,
            h(MainMenu.DefaultItems.Export),
            h(MainMenu.DefaultItems.SaveAsImage),
            h(MainMenu.DefaultItems.ToggleTheme),
            h(MainMenu.Separator),
            h(MainMenu.DefaultItems.ChangeCanvasBackground)
        )
    );
}


window.addEventListener("keydown", (e) => {
    if (!e.shiftKey) {
        setTimeout(saveFinished, 100);
    }

    if (!e.ctrlKey && !e.metaKey) return;
    if (e.target.closest?.("input, textarea")) return;

    const isUndo = e.code === "KeyZ" && !e.shiftKey;
    const isRedo = e.code === "KeyY" || (e.code === "KeyZ" && e.shiftKey);
    if (!isUndo && !isRedo) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    if (isUndo) undo(); else redo();
}, true);



window.addEventListener("pointerdown", () => pointerDown = true, true);
window.addEventListener("pointerup", () => pointerDown = false, true);
window.addEventListener("pointercancel", () => pointerDown = false, true);

undoBtn.addEventListener("click", undo);
redoBtn.addEventListener("click", redo);


form.addEventListener("submit", async (event) => {
    event.preventDefault();
    boardId = Number(select.value);
    const userName = inputUserName.value;

    savedElements = (await connection.invoke("JoinBoard", boardId, userName))
        .map((text) => {
            const e = JSON.parse(text);
            versions.set(e.id, e.version);
            snapshot.set(e.id, structuredClone(e));
            return e;
        })
        .sort((a, b) => a.index < b.index ? -1 : 1);

    form.remove();
    createRoot(document.getElementById("app")).render(h(App));
    undoBtn.style.display = "";
    redoBtn.style.display = "";
});


await connection.start().catch((err) => console.log(err));
const boards = await connection.invoke("GetBoards");
boards.forEach((b) => {
    select.add(new Option(b.name, b.id));
})


