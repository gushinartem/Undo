import { state } from "./state.js";
import { connection } from "./server.js";
import { createHistoryRow } from "./historyRow.js";

const historyBtn = document.getElementById("historyBtn");
const historyPanel = document.getElementById("historyPanel");
const historyList = document.getElementById("historyList");
const historyDays = document.getElementById("historyDays");
const historyEnd = document.getElementById("historyEnd");
const loader = document.querySelector(".loader");

const shownIds = new Set();
let oldestId = null;
let canLoad = false;
let loadNumber = 0;

export function isHistoryOpen() {
    return historyPanel.classList.contains("open");
}

export function openHistory() {
    historyPanel.classList.add("open");
    historyBtn.setAttribute("aria-expanded", "true");
    reloadHistory();
}

export function closeHistory() {
    historyPanel.classList.remove("open");
    historyBtn.setAttribute("aria-expanded", "false");
    clear();
}

export function reloadHistory() {
    if (!isHistoryOpen()) return;
    clear();
    canLoad = true;
    loadMore();
}

function clear() {
    loadNumber++;
    canLoad = false;
    oldestId = null;
    shownIds.clear();
    historyDays.replaceChildren();
    historyEnd.replaceChildren();
}

async function loadMore() {
    if (!canLoad) return;
    canLoad = false;
    const number = loadNumber;
    historyEnd.replaceChildren(loader.cloneNode(true));

    try {
        const actions = await connection.invoke("GetHistory", state.boardId, oldestId);
        if (number !== loadNumber) return;

        actions.forEach((action) => addRow(action, false));
        historyEnd.replaceChildren();

        if (actions.length > 0) {
            oldestId = actions.at(-1).id;
            canLoad = true;
            loadIfNearEnd();
        } else if (shownIds.size === 0) {
            showMessage("Nothing here yet. Draw something!");
        }
    } catch (err) {
        console.log(err);
        if (number === loadNumber) showError();
    }
}

function loadIfNearEnd() {
    const left = historyList.scrollHeight - historyList.scrollTop - historyList.clientHeight;
    if (left < 400) loadMore();
}

function showMessage(text) {
    const message = document.createElement("p");
    message.textContent = text;
    historyEnd.replaceChildren(message);
}

function showError() {
    showMessage("Could not load the history.");

    const button = document.createElement("button");
    button.textContent = "Try again";
    button.addEventListener("click", () => {
        canLoad = true;
        loadMore();
    });
    historyEnd.append(button);
}

function addRow(action, isNew) {
    if (shownIds.has(action.id)) return;
    shownIds.add(action.id);

    const row = createHistoryRow(action);
    const day = getDay(new Date(action.createdAt), isNew);
    if (isNew) {
        row.classList.add("new");
        day.firstElementChild.after(row);
    } else {
        day.append(row);
    }
}
function getDay(date, isNew) {
    const key = date.toDateString();
    const nearest = isNew ? historyDays.firstElementChild : historyDays.lastElementChild;
    if (nearest?.dataset.day === key) return nearest;

    const day = document.createElement("section");
    const title = document.createElement("h3");
    day.dataset.day = key;
    title.textContent = getDayName(date);
    day.append(title);

    if (isNew) historyDays.prepend(day);
    else historyDays.append(day);
    return day;
}

function getDayName(date) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === new Date().toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

historyList.addEventListener("scroll", loadIfNearEnd);
document.getElementById("closeHistoryBtn").addEventListener("click", closeHistory);


connection.on("History", (boardId, action) => {
    if (!isHistoryOpen() || boardId !== state.boardId) return;
    historyEnd.querySelector("p:only-child")?.remove();
    addRow(action, true);
});
