import { state } from "./state.js";
import { getServerText } from "./server.js";
import { createNameField, setError } from "./validation.js";
import { fillGrid } from "./grid.js";
import { openBoard } from "./board.js";
import { openAddDialog } from "./addDialog.js";

const formDiv = document.getElementById("formDiv");
const joinMessage = document.getElementById("joinMessage");
const boardGrid = document.getElementById("boardGrid");
const boardError = document.getElementById("boardError");
const nameInput = document.getElementById("userName");
const userName = createNameField(nameInput, document.getElementById("nameError"), 30, "Enter your name");

const boardParts = {
    app: "block",
    stack: "flex",
    sidePanelBtnDiv: "flex",
    usersDiv: "block"
};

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
    const nameIsGood = userName.validate();
    const boardIsGood = checkBoard();
    if (!nameIsGood || !boardIsGood) return;

    state.userName = userName.getName();
    const id = Number(getChosenBoard().value);
    const error = await openBoard(id);
    if (error) {
        const text = state.deletedBoards.has(id) ? "This board was deleted" : "Could not open the board. Try again.";
        setError(boardError, boardGrid, getServerText(error, text));
    }
    if (state.boardId !== null) showBoard();
});

function showBoard() {
    formDiv.style.display = "none";
    boardGrid.replaceChildren();
    for (const [id, display] of Object.entries(boardParts)) {
        document.getElementById(id).style.display = display;
    }
}

export function showJoinForm(message) {
    for (const id of Object.keys(boardParts)) {
        document.getElementById(id).style.display = "none";
    }
    formDiv.style.display = "flex";

    joinMessage.textContent = message;
    nameInput.value = state.userName;
    userName.reset();
    setError(boardError, boardGrid, "");
    return loadJoinForm();
}

document.getElementById("addBoard").addEventListener("click", () => openAddDialog(chooseNewBoard));

async function chooseNewBoard(id) {
    await fillGrid(boardGrid);

    const input = document.getElementById(id);
    input.checked = true;
    checkBoard();
    input.parentElement.scrollIntoView({ block: "nearest" });
}
