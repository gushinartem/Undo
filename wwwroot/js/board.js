import React from "react";
import { createRoot } from "react-dom/client";
import { Excalidraw, MainMenu } from "exc";
import { state } from "./state.js";
import { connection, parseElements, loadFiles } from "./server.js";
import { clearHistory } from "./history.js";
import {
    sendChanges, sendFiles, saveFinished, rememberBoard, restoreVersions, finishChanges, forgetBoard
} from "./changes.js";
import { sendCursor, moveCursorsLayer, clearCursors } from "./cursors.js";
import { applyWaiting } from "./messages.js";
import { reloadHistory } from "./historyPanel.js";
import { JpegButton } from "./jpegButton.js";

const app = document.getElementById("app");
const usersDiv = document.getElementById("usersDiv");
const historyPanel = document.getElementById("historyPanel");
const h = React.createElement;

const uiOptions = {
    canvasActions: {
        export: false,
        saveAsImage: false,
        saveToActiveFile: false
    }
};

let root = null;
let opening = null;
let theme = "light";

export async function openBoard(id) {
    if (opening || id === state.boardId) return;

    opening = loadBoard(id);
    const error = await opening;
    opening = null;
    return error;
}

export function waitForOpening() {
    return opening;
}

async function loadBoard(id) {
    try {
        const elements = parseElements(await connection.invoke("JoinBoard", id, state.userName));
        const files = await loadFiles(id);
        if (state.deletedBoards.has(id)) throw new Error("The board was deleted");

        const oldId = state.boardId;
        if (root) closeBoard();

        state.boardId = id;
        rememberBoard(elements, files);
        root = createRoot(app);
        root.render(h(App, { elements, files }));
        reloadHistory();

        if (oldId !== null) await connection.invoke("LeaveBoard", oldId);
    } catch (err) {
        console.log(err);
        if (state.boardId !== id) connection.invoke("LeaveBoard", id).catch(() => { });
        return err;
    }
}

export function leaveBoard() {
    const id = state.boardId;
    closeBoard();
    state.boardId = null;
    connection.invoke("LeaveBoard", id).catch((err) => console.log(err));
}

function closeBoard() {
    document.activeElement?.blur();
    finishChanges();
    theme = state.api?.getAppState().theme ?? theme;

    root.unmount();
    root = null;
    state.api = null;
    state.ready = false;

    clearCursors();
    clearHistory();
    forgetBoard();
}

function App({ elements, files }) {
    return h(Excalidraw, {
        autoFocus: true,
        excalidrawAPI: (api) => {
            state.api = api;
            api.onPointerUp(() => setTimeout(saveFinished, 0));
        },
        onChange: handleChange,
        onPointerUpdate: sendCursor,
        initialData: { elements, files, appState: { theme } },
        UIOptions: uiOptions,
    },
        h("div", { id: "cursors" }),
        h(JpegButton),
        h(MainMenu, null,
            h(MainMenu.DefaultItems.ToggleTheme),
            h(MainMenu.Separator),
            h(MainMenu.DefaultItems.ChangeCanvasBackground)
        )
    );
}

function handleChange(elements, appState, files) {
    if (!state.ready) {
        state.ready = true;
        restoreVersions(elements);
        setTimeout(applyWaiting, 0);
    }
    moveCursorsLayer(appState);
    usersDiv.classList.toggle("dark", appState.theme === "dark");
    historyPanel.classList.toggle("dark", appState.theme === "dark");
    sendChanges(elements, appState);
    sendFiles(files);
}
