import { state } from "./state.js";
import { getServerText } from "./server.js";
import { createNameField, setError } from "./validation.js";
import { fillGrid } from "./grid.js";
import { openBoard } from "./board.js";
import { openAddDialog } from "./addDialog.js";

const boardGrid = document.getElementById("boardGrid");
const boardError = document.getElementById("boardError");
const userName = createNameField(
    document.getElementById("userName"), document.getElementById("nameError"), 30, "Enter your name");

export function loadJoinForm() {
    return fillGrid(boardGrid);
}

function getChosenBoard() {
    return boardGrid.querySelector("input:checked");
}

function checkBoard() {
    const chosen = getChosenBoard();
    setError(boardError, boardGrid, chosen ? "" : "Choose a board");
    return chosen !== null;
}

boardGrid.addEventListener("change", checkBoard);

document.getElementById("joinBtn").addEventListener("click", async () => {
    // check both, so the user sees all errors at once
    const nameIsGood = userName.validate();
    const boardIsGood = checkBoard();
    if (!nameIsGood || !boardIsGood) return;

    state.userName = userName.getName();
    const error = await openBoard(Number(getChosenBoard().value));
    if (error) setError(boardError, boardGrid, getServerText(error, "Could not open the board. Try again."));
    if (state.boardId !== null) showBoard();
});

function showBoard() {
    document.getElementById("formDiv").remove();
    document.getElementById("app").style.display = "block";
    document.getElementById("stack").style.display = "flex";
    document.getElementById("sidePanelBtnDiv").style.display = "flex";
    document.getElementById("usersDiv").style.display = "block";
}

document.getElementById("addBoard").addEventListener("click", () => openAddDialog(chooseNewBoard));

async function chooseNewBoard(id) {
    await fillGrid(boardGrid);

    const input = document.getElementById(id);
    input.checked = true;
    checkBoard();
    input.parentElement.scrollIntoView({ block: "nearest" });
}
