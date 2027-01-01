import { state } from "./state.js";
import { connection } from "./server.js";
import { removeCard } from "./grid.js";
import { waitForOpening, leaveBoard } from "./board.js";
import { loadJoinForm, showJoinForm } from "./joinForm.js";
import { closePanel } from "./sidePanel.js";
import { closeHistory } from "./historyPanel.js";
import { closeDeleteDialog } from "./deleteDialog.js";

connection.on("BoardDeleted", (...args) => handleDeleted(...args).catch((err) => console.log(err)));

async function handleDeleted(boardId, boardName, userId, userName) {
    state.deletedBoards.add(boardId);
    removeCard(boardId);
    closeDeleteDialog(boardId);

    await waitForOpening();

    if (state.boardId === boardId) {
        document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
        closePanel();
        closeHistory();
        leaveBoard();

        const who = userId === connection.connectionId ? "You" : userName;
        await showJoinForm(`${who} deleted the board “${boardName}”. Choose another one.`);
    } else if (state.boardId === null && !document.querySelector(".board")) {
        await loadJoinForm();
    }
}
