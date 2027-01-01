import { state } from "./state.js";
import { fillGrid } from "./grid.js";
import { openBoard } from "./board.js";
import { loadJoinForm } from "./joinForm.js";
import { openAddDialog } from "./addDialog.js";
import { openDeleteDialog } from "./deleteDialog.js";
import { isHistoryOpen, openHistory, closeHistory } from "./historyPanel.js";

const boardsList = document.getElementById("boardsList");
const boardListGrid = document.getElementById("boardListGrid");
const sidePanelBtnDiv = document.getElementById("sidePanelBtnDiv");

function loadPanel() {
    return fillGrid(boardListGrid, openDeleteDialog);
}

function openPanel() {
    closeHistory();
    sidePanelBtnDiv.style.display = "none";
    boardsList.style.display = "flex";
    loadPanel().catch((err) => console.log(err));
}

export function closePanel() {
    boardsList.style.display = "none";
    sidePanelBtnDiv.style.display = "flex";
    boardListGrid.replaceChildren();
}

async function openNewBoard(id) {
    if (state.boardId === null) return loadJoinForm();
    await openBoard(id);

    if (state.boardId === id) closePanel();
    else await loadPanel();
}

document.getElementById("sidePanelBtn").addEventListener("click", openPanel);
document.getElementById("closeBoardsBtn").addEventListener("click", closePanel);
document.getElementById("sideAddBtn").addEventListener("click", () => openAddDialog(openNewBoard));

document.getElementById("historyBtn").addEventListener("click", () => {
    if (isHistoryOpen()) {
        closeHistory();
    } else {
        closePanel();
        openHistory();
    }
});

boardListGrid.addEventListener("change", (e) => {
    closePanel();
    openBoard(Number(e.target.value));
});
