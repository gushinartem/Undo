import { connection, getServerText } from "./server.js";
import { createNameField } from "./validation.js";

const addDialog = document.getElementById("addDialog");
const addForm = document.getElementById("addForm");
const createBtn = document.getElementById("createBtn");
const boardName = createNameField(
    document.getElementById("boardName"), document.getElementById("addError"), 50, "Enter a board name");

let onCreated = null;

export function openAddDialog(created) {
    onCreated = created;
    addForm.reset();
    boardName.reset();
    addDialog.showModal();
}

document.getElementById("cancelAddBtn").addEventListener("click", () => addDialog.close());

addForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!boardName.validate()) return;

    createBtn.disabled = true;
    try {
        const board = await connection.invoke("CreateBoard", boardName.getName());
        addDialog.close();
        await onCreated(board.id);
    } catch (err) {
        console.log(err);
        boardName.showError(getServerText(err, "Could not create the board. Try again."));
    } finally {
        createBtn.disabled = false;
    }
});
