import { connection } from "./server.js";
import { undo, redo } from "./history.js";
import { saveFinished } from "./changes.js";
import { loadJoinForm } from "./joinForm.js";
import "./clipboard.js";
import "./sidePanel.js";
import "./boardDeleted.js";

window.addEventListener("keydown", (e) => {
    if (!e.shiftKey) {
        setTimeout(saveFinished, 100);
    }

    if (!e.ctrlKey && !e.metaKey) return;
    if (e.target.closest?.("input, textarea")) return;

    const isUndo = e.code === "KeyZ" && !e.shiftKey;
    const isRedo = e.code === "KeyY" || (e.code === "KeyZ" && e.shiftKey);
    if (!isUndo && !isRedo) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    if (isUndo) undo(); else redo();
}, true);

await connection.start().catch((err) => console.log(err));
await loadJoinForm().catch((err) => console.log(err));
