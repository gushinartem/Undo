import React from  "react";
import {createRoot} from "react-dom/client";
import { Excalidraw, CaptureUpdateAction, MainMenu , exportToSvg } from "exc";


let api = null;
let undoStack = [];
let redoStack = [];
let saveTimer = null;
let pointerDown = false;
let savedElements = [];
let boardId = null;
let savedFiles = {};


const sentFiles = new Set();
const versions = new Map();
const snapshot = new Map();
const app = document.getElementById("app");
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const joinBtn = document.getElementById("joinBtn");
const formDiv = document.getElementById("formDiv");
const inputUserName = document.getElementById("userName");
const boardGrid = document.getElementById("boardGrid");
const addBtn = document.getElementById("addBoard");
const stackDiv = document.getElementById("stack");
const sidePanelBtnDiv = document.getElementById("sidePanelBtnDiv");
const sidePanelBtn = document.getElementById("sidePanelBtn");
const boardsList = document.getElementById("boardsList");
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

connection.on("File", (file) => {
    sentFiles.add(file.id);
    if (api) api.addFiles([file]);
    else savedFiles[file.id] = file;
});


function handleChanges(elements, state){

    const changed = elements.filter((el) =>
        versions.get(el.id) != el.version &&
        el.id !== state.editingTextElement?.id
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
        onChange: (elements, state, files) => {
            handleChanges(elements, state); sendFiles(files)
        },
        initialData: { elements: savedElements , files : savedFiles},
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


function sendFiles(files) {
    if (connection.state !== signalR.HubConnectionState.Connected) return;
    for (const file of Object.values(files)) {
        if (sentFiles.has(file.id)) continue;
        sentFiles.add(file.id);
        connection.invoke("SaveFile", boardId, file).catch((err) => console.log(err));
    }
}

async function loadFiles(id) {
    const files = (await connection.invoke("GetFiles", id)).map((text) => JSON.parse(text));
    return Object.fromEntries(files.map((f) => [f.id, f]));
}



async function loadPreview(bId, img ){
    const elements = (await connection.invoke("GetElements", bId))
        .map((text) => JSON.parse(text))
        .sort((a, b) => a.index < b.index ? -1 : 1);
    if (elements.length == 0) {
        const emptyText = document.createElement("p");
        emptyText.textContent = "Empty";
        return emptyText;
    }
    const svg = await exportToSvg({
        elements,
        files: null,
        exportPadding: 10,
        files: await loadFiles(bId),
    });

    img.append(svg);
    return img;
}

async function loadBoard(b) {
    const div = document.createElement("div");
    const input = document.createElement("input");
    const label = document.createElement("label");
    const title = document.createElement("span");
    const img = document.createElement("div");

    title.className = "board-title";
    title.textContent = b.name;

    input.className = "btn-check";
    input.name = "board";
    input.id = b.id;
    input.value = b.id;
    input.type = "radio";
    input.required = true;

    label.htmlFor = input.id

    div.className = "board";


    div.append(title);
    label.append(await loadPreview(b.id, img));
    div.append(input);
    div.append(label);

    input.checked = b.id === boardId;
    return div;
}


async function fillGrid(grid) {
    const boards = await connection.invoke("GetBoards");
    const cards = await Promise.all(boards.map(loadBoard));
    grid.replaceChildren(...cards);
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


joinBtn.addEventListener("click", async (event) => {
    event.preventDefault();
    const userName = inputUserName.value.trim();
    const chosen = document.querySelector('input[name="board"]:checked')?.value
    if (!chosen || !userName) return;

    boardId = Number(chosen);

    savedElements = (await connection.invoke("JoinBoard", boardId, userName))
        .map((text) => {
            const e = JSON.parse(text);
            versions.set(e.id, e.version);
            snapshot.set(e.id, structuredClone(e));
            return e;
        })
        .sort((a, b) => a.index < b.index ? -1 : 1);
    Object.assign(savedFiles, await loadFiles(boardId));
    Object.keys(savedFiles).forEach((id) => sentFiles.add(id));
    formDiv.remove();
    createRoot(document.getElementById("app")).render(h(App));
    stack.style.display = "block";
    app.style.display = "block";
    sidePanelBtnDiv.style.display = "flex";
});

sidePanelBtn.addEventListener("click", () => {
    sidePanelBtnDiv.style.display = "none";
    boardsList.style.display = "flex";
    fillGrid(document.getElementById("boardListGrid")).catch((err) => console.log(err));
});

document.getElementById("closeBoardsBtn").addEventListener("click", () => {
    boardsList.style.display = "none";
    sidePanelBtnDiv.style.display = "flex";
});



await connection.start().catch((err) => console.log(err));
//const boards = await connection.invoke("GetBoards");
//boards.forEach((b) => {
//    loadBoard(b);
//});
await fillGrid(boardGrid);
