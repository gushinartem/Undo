import { exportToSvg } from "exc";
import { state } from "./state.js";
import { connection, parseElements, loadFiles } from "./server.js";

const loader = document.querySelector(".loader");

export async function fillGrid(grid, onDelete) {
    if (!grid.querySelector(".board")) grid.replaceChildren(loader.cloneNode(true));

    try {
        const boards = await connection.invoke("GetBoards");
        const cards = await Promise.all(boards.map((board) => createCard(board, onDelete)));
        if (!grid.checkVisibility()) return;

        grid.replaceChildren(...cards);
        state.deletedBoards.forEach(removeCard);
    } catch (err) {
        if (!grid.querySelector(".board")) {
            const text = document.createElement("p");
            text.className = "grid-error";
            text.textContent = "Could not load the boards. Refresh the page.";
            grid.replaceChildren(text);
        }
        throw err;
    }
}

export function removeCard(boardId) {
    document.querySelectorAll(`.board input[value="${boardId}"]`)
        .forEach((input) => input.closest(".board").remove());
}

async function createCard(board, onDelete) {
    const card = document.createElement("div");
    const title = document.createElement("span");
    const input = document.createElement("input");
    const label = document.createElement("label");

    card.className = "board";

    title.className = "board-title";
    title.textContent = board.name;

    input.className = "btn-check";
    input.name = "board";
    input.id = board.id;
    input.value = board.id;
    input.type = "radio";

    label.htmlFor = input.id;
    label.append(await createPreview(board.id));

    card.append(title, input, label);
    if (onDelete) card.append(createDeleteButton(board, onDelete));
    input.checked = board.id === state.boardId;
    return card;
}

function createDeleteButton(board, onDelete) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "board-delete";
    button.title = "Delete the board";
    button.setAttribute("aria-label", "Delete the board " + board.name);
    button.innerHTML = '<svg viewBox="0 0 16 16"><path d="M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.5 9h7l.5-9M6.75 7v4M9.25 7v4"/></svg>';
    button.addEventListener("click", () => onDelete(board));
    return button;
}

async function createPreview(boardId) {
    const elements = parseElements(await connection.invoke("GetElements", boardId))
        .filter((el) => !el.isDeleted);

    if (elements.length === 0) {
        const text = document.createElement("p");
        text.textContent = "Empty";
        return text;
    }

    const preview = document.createElement("div");
    preview.append(await exportToSvg({ elements, files: await loadFiles(boardId), exportPadding: 10 }));
    return preview;
}
