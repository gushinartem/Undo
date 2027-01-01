import { state } from "./state.js";
import { fillGrid } from "./grid.js";
import { openBoard } from "./board.js";
import { openAddDialog } from "./addDialog.js";
import { isHistoryOpen, openHistory, closeHistory } from "./historyPanel.js";
const boardsList = document.getElementById("boardsList");
const boardListGrid = document.getElementById("boardListGrid");
const sidePanelBtnDiv = document.getElementById("sidePanelBtnDiv");

function openPanel() {
    closeHistory();
    sidePanelBtnDiv.style.display = "none";
    boardsList.style.display = "flex";
    fillGrid(boardListGrid).catch((err) => console.log(err));
}

function closePanel() {
    boardsList.style.display = "none";
    sidePanelBtnDiv.style.display = "flex";
    boardListGrid.replaceChildren();
}

async function openNewBoard(id) {
    await openBoard(id);

    if (state.boardId === id) closePanel();
    else await fillGrid(boardListGrid);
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
