import { state } from "./state.js";
import { connection } from "./server.js";
import { applyDraw, applyFile } from "./changes.js";
import { showUsers } from "./users.js";
import { showCursor, removeOldCursors } from "./cursors.js";

let waiting = [];

connection.on("Draw", (boardId, elements) => receive(boardId, () => applyDraw(elements)));
connection.on("File", (boardId, file) => receive(boardId, () => applyFile(file)));
connection.on("Users", (boardId, users) => receive(boardId, () => {
    showUsers(users);
    removeOldCursors();
}));

// an old position is useless, so a cursor never waits
connection.on("Cursor", (boardId, userId, x, y) => {
    if (state.ready && boardId === state.boardId) showCursor(userId, x, y);
});

function receive(boardId, apply) {
    if (state.ready && boardId === state.boardId) apply();
    else waiting.push({ boardId, apply });
}

export function applyWaiting() {
    const messages = waiting;
    waiting = [];
    messages
        .filter((message) => message.boardId === state.boardId)
        .forEach((message) => receive(message.boardId, message.apply));
}
