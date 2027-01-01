import React from "react";
import { createRoot } from "react-dom/client";
import { Excalidraw, CaptureUpdateAction, MainMenu, exportToSvg } from "exc";


let api = null;
let root = null;
let ready = false;
let opening = false;
let waiting = [];
let userName = "";
let undoStack = [];
let redoStack = [];
let saveTimer = null;
let pointerDown = false;
let savedElements = [];
let savedFiles = {};
let savedTheme = "light";
let boardId = null;
let myCursor = null;
let cursorTimer = null;


const userColors = new Map();
const cursors = new Map();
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
const closeBoardsBtn = document.getElementById("closeBoardsBtn");
const boardsList = document.getElementById("boardsList");
const boardListGrid = document.getElementById("boardListGrid");
const addDialog = document.getElementById("addDialog");
const addForm = document.getElementById("addForm");
const boardNameInput = document.getElementById("boardName");
const addError = document.getElementById("addError");
const createBtn = document.getElementById("createBtn");
const cancelAddBtn = document.getElementById("cancelAddBtn");
const usersDiv = document.getElementById("usersDiv");
const usersCount = document.getElementById("usersCount");
const usersList = document.getElementById("usersList");
const loader = boardGrid.querySelector(".loader");
const h = React.createElement;


var connection = new signalR.HubConnectionBuilder().withUrl("/drawHub").build();


connection.on("Draw", (id, elements) => receive({ id, elements }));
connection.on("File", (id, file) => receive({ id, file }));
connection.on("Users", (id, users) => receive({ id, users }));
connection.on("Cursor", (id, userId, x, y) => {
    if (ready && id === boardId) showCursor(userId, x, y);
});
function receive(message) {
    if (!ready || message.id !== boardId) {
        waiting.push(message);
        return;
    }
    if (message.users) showUsers(message.users);
    else if (message.file) applyFile(message.file);
    else applyDraw(message.elements);
}

function showUsers(users) {
    const isMe = (user) => user.id === connection.connectionId;
    users.sort((a, b) => isMe(b) - isMe(a));

    userColors.clear();
    users.forEach((user) => userColors.set(user.id, user.color));

    for (const id of cursors.keys()) {
        if (!userColors.has(id)) removeCursor(id);
    }

    usersCount.textContent = users.length + " online";
    usersList.replaceChildren(...users.map((user) => {
        const row = document.createElement("div");
        const circle = document.createElement("span");
        const name = document.createElement("span");

        row.className = "user";
        row.title = user.name;

        circle.className = "user-circle";
        circle.textContent = [...user.name][0].toUpperCase();
        circle.style.background = user.color;

        name.className = "user-name";
        name.textContent = user.name;

        row.append(circle, name);
        if (isMe(user)) {
            const you = document.createElement("span");
            you.className = "user-you";
            you.textContent = "you";
            row.append(you);
        }
        return row;
    }));
}


// ---------- cursors of other users ----------

// exc calls this on every mouse move. We send at most one position in 50 ms
function sendCursor({ pointer }) {
    myCursor = pointer;
    if (cursorTimer) return;

    cursorTimer = setTimeout(() => {
        cursorTimer = null;
        sendPosition(myCursor.x, myCursor.y);
    }, 50);
}

function stopCursor() {
    clearTimeout(cursorTimer);
    cursorTimer = null;
}

function sendPosition(x, y) {
    if (boardId === null || connection.state !== signalR.HubConnectionState.Connected) return;
    connection.send("Cursor", boardId, x, y).catch((err) => console.log(err));
}

function showCursor(userId, x, y) {
    if (x === null) {
        removeCursor(userId);
        return;
    }
    if (!userColors.has(userId)) return;

    let cursor = cursors.get(userId);
    const isNew = !cursor;
    if (isNew) {
        cursor = document.createElement("div");
        cursor.className = "cursor";
        cursor.style.color = userColors.get(userId);
        cursor.innerHTML = '<svg viewBox="0 0 16 20"><path d="M1 1V17L5.3 13L12.5 12.5Z"/></svg>';
        cursors.set(userId, cursor);
    }

    cursor.style.transform = `translate(${x}px, ${y}px)`;
    if (isNew) document.getElementById("cursors").append(cursor);
}

function removeCursor(userId) {
    cursors.get(userId)?.remove();
    cursors.delete(userId);
}

function moveCursorsLayer(state) {
    const zoom = state.zoom.value;
    const layer = document.getElementById("cursors");
    layer.style.transform = `scale(${zoom}) translate(${state.scrollX}px, ${state.scrollY}px)`;
    layer.style.setProperty("--zoom", zoom);
}




function applyWaiting() {
    const messages = waiting.filter((m) => m.id === boardId);
    waiting = [];
    messages.forEach(receive);
}

function applyFile(file) {
    sentFiles.add(file.id);
    api.addFiles([file]);
}

function applyDraw(received) {
    const merged = new Map();
    api.getSceneElementsIncludingDeleted().forEach((el) => merged.set(el.id, el));

    received.forEach((el) => {
        const local = merged.get(el.id);
        if (!local || el.version > local.version) {
            merged.set(el.id, el);
            versions.set(el.id, el.version);
            snapshot.set(el.id, structuredClone(el));
            blockElement(el.id);
        }
    });

    const elements = [...merged.values()].sort(byIndex);
    const oldVersions = elements.map((el) => el.version);

    api.updateScene({
        elements,
        captureUpdate: CaptureUpdateAction.NEVER
    });
    elements.forEach((el, i) => el.version = oldVersions[i]);
}

function byIndex(a, b) {
    if (a.index === b.index) return a.id < b.id ? -1 : 1;
    return a.index < b.index ? -1 : 1;
}

function handleChanges(elements, state) {
    const changed = elements.filter((el) =>
        versions.get(el.id) != el.version &&
        el.id !== state.editingTextElement?.id
    );

    if (changed.length == 0) return;
    if (connection.state != signalR.HubConnectionState.Connected) return;

    changed.forEach(function (el) {
        versions.set(el.id, el.version);
    });

    connection.invoke("Draw", boardId, changed);
    scheduleSave();
}

function saveFinished(force = false) {
    if (!api || connection.state !== signalR.HubConnectionState.Connected) return;

    const state = api.getAppState();
    if (!force && (pointerDown || state.editingTextElement || state.multiElement)) return;

    api.getSceneElementsIncludingDeleted().forEach((el) => {
        const before = snapshot.get(el.id);
        const name = getActionName(before, el);
        if (!name) return;

        const after = structuredClone(el);
        connection.invoke("Save", boardId, name, after);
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

function blockElement(elId) {
    for (const action of [...undoStack, ...redoStack]) {
        if (action.id === elId) action.blocked = true;
    }
    updateButtons();
}

function applyState(id, state) {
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

    connection.invoke("Save", boardId, restored.isDeleted ? "Remove" : "Change", restored);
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

function updateButtons() {
    const nextUndo = undoStack.findLast((a) => !a.blocked);
    const nextRedo = redoStack.findLast((a) => !a.blocked);

    undoBtn.disabled = !nextUndo;
    redoBtn.disabled = !nextRedo;
}



function App() {
    return h(Excalidraw, {
        autoFocus: true,
        excalidrawAPI: (value) => {
            api = value;
            api.onPointerUp(() => setTimeout(saveFinished, 0));
        },
        onChange: (elements, state, files) => {
            if (!ready) {
                ready = true;
                elements.forEach((el) => el.version = versions.get(el.id) ?? el.version);
                setTimeout(applyWaiting, 0);
            }
            moveCursorsLayer(state);
            usersDiv.classList.toggle("dark", state.theme === "dark");
            handleChanges(elements, state);
            sendFiles(files);
        },
        onPointerUpdate: sendCursor,
        initialData: {
            elements: savedElements,
            files: savedFiles,
            appState: { theme: savedTheme }
        },
    },
        h("div", { id: "cursors" }),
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


async function openBoard(id) {
    if (opening || id === boardId) return;
    opening = true;

    try {
        const texts = await connection.invoke("JoinBoard", id, userName);
        const files = await loadFiles(id);

        const oldId = boardId;
        if (root) closeBoard();

        boardId = id;
        savedFiles = files;
        Object.keys(files).forEach((fileId) => sentFiles.add(fileId));
        savedElements = texts
            .map((text) => JSON.parse(text))
            .sort(byIndex);
        savedElements.forEach((el) => {
            versions.set(el.id, el.version);
            snapshot.set(el.id, structuredClone(el));
        });

        root = createRoot(app);
        root.render(h(App));

        if (oldId !== null) await connection.invoke("LeaveBoard", oldId);
    } catch (err) {
        console.log(err);
        if (boardId !== id) connection.invoke("LeaveBoard", id).catch(() => { });
    } finally {
        opening = false;
    }
}

function closeBoard() {
    document.activeElement?.blur();
    saveFinished(true);
    clearTimeout(saveTimer);
    stopCursor();
    cursors.clear();
    savedTheme = api.getAppState().theme;

    root.unmount();
    root = null;
    api = null;
    ready = false;

    undoStack = [];
    redoStack = [];
    versions.clear();
    snapshot.clear();
    sentFiles.clear();
    updateButtons();
}


async function loadPreview(bId, img) {
    const elements = (await connection.invoke("GetElements", bId))
        .map((text) => JSON.parse(text))
        .filter((el) => !el.isDeleted)
        .sort(byIndex);
    if (elements.length == 0) {
        const emptyText = document.createElement("p");
        emptyText.textContent = "Empty";
        return emptyText;
    }
    const svg = await exportToSvg({
        elements,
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

    label.htmlFor = input.id;

    div.className = "board";

    div.append(title);
    label.append(await loadPreview(b.id, img));
    div.append(input);
    div.append(label);

    input.checked = b.id === boardId;
    return div;
}

async function fillGrid(grid) {
    if (!grid.querySelector(".board")) grid.replaceChildren(loader.cloneNode(true));

    try {
        const boards = await connection.invoke("GetBoards");
        const cards = await Promise.all(boards.map(loadBoard));
        grid.replaceChildren(...cards);
    } catch (err) {
        if (!grid.querySelector(".board")) {
            const text = document.createElement("p");
            text.className = "grid-error";
            text.textContent = "Could not load the boards. Refresh the page.";
            grid.replaceChildren(text);
        }
        throw err;
    }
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

document.documentElement.addEventListener("mouseleave", () => {
    stopCursor();
    sendPosition(null, null);
});


undoBtn.addEventListener("click", undo);
redoBtn.addEventListener("click", redo);


joinBtn.addEventListener("click", async (event) => {
    event.preventDefault();
    const name = inputUserName.value.trim();
    const chosen = document.querySelector('input[name="board"]:checked')?.value;
    if (!chosen || !name) return;

    userName = name;
    await openBoard(Number(chosen));
    if (boardId === null) return;

    formDiv.remove();
    app.style.display = "block";
    stackDiv.style.display = "flex";
    sidePanelBtnDiv.style.display = "flex";
    usersDiv.style.display = "block";
});


function closePanel() {
    boardsList.style.display = "none";
    sidePanelBtnDiv.style.display = "flex";
    boardListGrid.replaceChildren();
}

sidePanelBtn.addEventListener("click", () => {
    sidePanelBtnDiv.style.display = "none";
    boardsList.style.display = "flex";
    fillGrid(boardListGrid).catch((err) => console.log(err));
});

closeBoardsBtn.addEventListener("click", closePanel);

boardListGrid.addEventListener("change", (e) => {
    const id = Number(e.target.value);
    closePanel();
    openBoard(id);
});

addBtn.addEventListener("click", () => {
    addForm.reset();
    addError.textContent = "";
    addDialog.showModal();
});

addForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = boardNameInput.value.trim();
    if (!name) return;

    createBtn.disabled = true;
    try {
        const board = await connection.invoke("CreateBoard", name);
        addDialog.close();
        await fillGrid(boardGrid);

        const input = document.getElementById(board.id);
        input.checked = true;
        input.parentElement.scrollIntoView({ block: "nearest" });
    } catch (err) {
        console.log(err);
        addError.textContent = "Could not create the board. Try again.";
    } finally {
        createBtn.disabled = false;
    }
});


cancelAddBtn.addEventListener("click", () => addDialog.close());


await connection.start().catch((err) => console.log(err));
await fillGrid(boardGrid).catch((err) => console.log(err));
