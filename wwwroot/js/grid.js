import { exportToSvg } from "exc";
import { state } from "./state.js";
import { connection, parseElements, loadFiles } from "./server.js";

const loader = document.querySelector(".loader");

export async function fillGrid(grid) {
    if (!grid.querySelector(".board")) grid.replaceChildren(loader.cloneNode(true));

    try {
        const boards = await connection.invoke("GetBoards");
        const cards = await Promise.all(boards.map(createCard));
        grid.replaceChildren(...cards);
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

async function createCard(board) {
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
    input.checked = board.id === state.boardId;
    return card;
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
