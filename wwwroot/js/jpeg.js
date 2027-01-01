import { exportToCanvas } from "exc";
import { state } from "./state.js";
import { connection } from "./server.js";

export async function downloadJpeg() {
    const { api, boardId } = state;
    const elements = api.getSceneElements();
    if (elements.length === 0) {
        api.setToast({ message: "The board is empty", duration: 3000 });
        return;
    }

    try {
        const canvas = await exportToCanvas({
            elements,
            files: api.getFiles(),
            appState: { ...api.getAppState(), exportBackground: true, exportWithDarkMode: false },
            exportPadding: 20,
            getDimensions
        });
        saveFile(await createJpeg(canvas), await getBoardName(boardId) + ".jpg");
    } catch (err) {
        console.log(err);
        api.setToast({ message: "Could not make the JPEG. Try again.", duration: 3000 });
    }
}

function getDimensions(width, height) {
    const maxSide = 16000;
    const maxPixels = 100_000_000;
    const scale = Math.min(2, maxSide / Math.max(width, height), Math.sqrt(maxPixels / (width * height)));
    return { width: width * scale, height: height * scale, scale };
}

function createJpeg(canvas) {
    const context = canvas.getContext("2d");
    context.resetTransform();
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The picture is too big")), "image/jpeg", 0.95);
    });
}

async function getBoardName(boardId) {
    try {
        const boards = await connection.invoke("GetBoards");
        return boards.find((board) => board.id === boardId).name;
    } catch {
        return "Board";
    }
}

function saveFile(blob, name) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
