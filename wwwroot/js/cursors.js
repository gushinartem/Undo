import { state } from "./state.js";
import { connection, isConnected } from "./server.js";
import { userColors } from "./users.js";

const cursors = new Map();

let myCursor = null;
let cursorTimer = null;

document.documentElement.addEventListener("mouseleave", () => {
    stopSending();
    sendPosition(null, null);
});


export function sendCursor({ pointer }) {
    myCursor = pointer;
    if (cursorTimer) return;

    cursorTimer = setTimeout(() => {
        cursorTimer = null;
        sendPosition(myCursor.x, myCursor.y);
    }, 50);
}

function stopSending() {
    clearTimeout(cursorTimer);
    cursorTimer = null;
}

function sendPosition(x, y) {
    if (state.boardId === null || !isConnected()) return;
    connection.send("Cursor", state.boardId, x, y).catch((err) => console.log(err));
}

export function showCursor(userId, x, y) {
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

export function removeOldCursors() {
    for (const id of cursors.keys()) {
        if (!userColors.has(id)) removeCursor(id);
    }
}

// everyone has their own scroll and zoom, so all cursors move together with my board
export function moveCursorsLayer({ zoom, scrollX, scrollY }) {
    const layer = document.getElementById("cursors");
    layer.style.transform = `scale(${zoom.value}) translate(${scrollX}px, ${scrollY}px)`;
    layer.style.setProperty("--zoom", zoom.value);
}

export function clearCursors() {
    stopSending();
    cursors.clear();
}
