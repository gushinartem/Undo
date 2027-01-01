import { state } from "./state.js";
import { connection } from "./server.js";

const deleteDialog = document.getElementById("deleteDialog");
const deleteText = document.getElementById("deleteText");
const deleteUsers = document.getElementById("deleteUsers");
const deleteError = document.getElementById("deleteError");
const deleteBtn = document.getElementById("deleteBtn");

let boardId = null;

export async function openDeleteDialog(board) {
    boardId = board.id;
    deleteText.textContent = `“${board.name}” and everything on it will be deleted forever.`;
    deleteUsers.textContent = "";
    deleteError.textContent = "";
    deleteDialog.showModal();

    try {
        const count = await connection.invoke("GetUsersCount", board.id);
        if (boardId === board.id) deleteUsers.textContent = getUsersText(count, board.id === state.boardId);
    } catch (err) {
        console.log(err);
    }
}

export function closeDeleteDialog(id) {
    if (boardId === id) deleteDialog.close();
}

function getUsersText(count, amIHere) {
    if (amIHere) {
        if (count <= 1) return "Only you are on this board now.";
        return count === 2
            ? "You and 1 more person are on this board now."
            : `You and ${count - 1} more people are on this board now.`;
    }
    if (count === 0) return "Nobody is on this board now.";
    return count === 1 ? "1 person is on this board now." : `${count} people are on this board now.`;
}

document.getElementById("cancelDeleteBtn").addEventListener("click", () => deleteDialog.close());

deleteBtn.addEventListener("click", async () => {
    const id = boardId;
    deleteBtn.disabled = true;
    deleteError.textContent = "";
    try {
        await connection.invoke("DeleteBoard", id);
        closeDeleteDialog(id);
    } catch (err) {
        console.log(err);
        if (boardId === id) deleteError.textContent = "Could not delete the board. Try again.";
    } finally {
        deleteBtn.disabled = false;
    }
});
