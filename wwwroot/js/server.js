export const connection = new signalR.HubConnectionBuilder().withUrl("/drawHub").build();

export function isConnected() {
    return connection.state === signalR.HubConnectionState.Connected;
}

export function parseElements(texts) {
    return texts.map((text) => JSON.parse(text)).sort(byIndex);
}


export async function loadFiles(boardId) {
    const files = (await connection.invoke("GetFiles", boardId)).map((text) => JSON.parse(text));
    return Object.fromEntries(files.map((file) => [file.id, file]));
}

export function byIndex(a, b) {
    if (a.index === b.index) return a.id < b.id ? -1 : 1;
    return a.index < b.index ? -1 : 1;
}

export function getServerText(err, otherText) {
    return err.message.split("HubException: ")[1] ?? otherText;
}
