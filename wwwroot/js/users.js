import { connection } from "./server.js";

export const userColors = new Map();

const usersDiv = document.getElementById("usersDiv");
const usersCount = document.getElementById("usersCount");
const usersList = document.getElementById("usersList");

usersDiv.addEventListener("click", () => usersDiv.classList.toggle("open"));
document.addEventListener("pointerdown", (event) => {
    if (!usersDiv.contains(event.target)) usersDiv.classList.remove("open");
}, true);

export function showUsers(users) {
    const isMe = (user) => user.id === connection.connectionId;
    users.sort((a, b) => isMe(b) - isMe(a));

    userColors.clear();
    users.forEach((user) => userColors.set(user.id, user.color));

    usersCount.textContent = users.length + " online";
    usersList.replaceChildren(...users.map((user) => createRow(user, isMe(user))));
}

function createRow(user, isMe) {
    const row = document.createElement("div");
    const name = document.createElement("span");

    row.className = "user";
    row.title = user.name;

    name.className = "user-name";
    name.textContent = user.name;

    row.append(name);
    if (isMe) {
        const you = document.createElement("span");
        you.className = "user-you";
        you.textContent = "you";
        row.append(you);
    }
    return row;
}
