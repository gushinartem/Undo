
const shapes = {
    __proto__: null,
    rectangle: "a rectangle",
    ellipse: "an ellipse",
    diamond: "a diamond",
    arrow: "an arrow",
    line: "a line",
    freedraw: "a pencil line",
    text: "a text",
    image: "an image",
    frame: "a frame"
};

const verbs = {
    __proto__: null,
    create: ["created", "creating"],
    move: ["moved", "moving"],
    resize: ["resized", "resizing"],
    change: ["changed", "changing"],
    edit: ["edited", "editing"],
    remove: ["removed", "removing"]
};

const properties = {
    text: { name: "text", show: showText },
    strokeColor: { name: "color", show: showColor },
    backgroundColor: { name: "background", show: showColor },
    strokeWidth: { name: "line width", show: String },
    strokeStyle: { name: "line style", show: String },
    fillStyle: { name: "fill", show: String },
    fontSize: { name: "font size", show: showNumber },
    textAlign: { name: "text align", show: String },
    opacity: { name: "opacity", show: (value) => value + "%" },
    angle: { name: "angle", show: (value) => Math.round(value * 180 / Math.PI) + "°" },
    fontFamily: { name: "font" },
    roughness: { name: "sloppiness" },
    roundness: { name: "edges" },
    startArrowhead: { name: "arrowhead" },
    endArrowhead: { name: "arrowhead" },
    index: { name: "layer" },
    groupIds: { name: "group" },
    boundElements: { name: "connected shapes" },
    link: { name: "link" },
    locked: { name: "lock" }
};
export function createHistoryRow(action) {
    const before = JSON.parse(action.before || "null");
    const after = JSON.parse(action.after || "null");
    const userName = action.userName || "Unknown";
    const date = new Date(action.createdAt);

    const time = createElement("time", "history-time",
        date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    time.dateTime = action.createdAt;
    time.title = date.toLocaleString();

    const text = createElement("div", "history-text",
        createElement("b", "", userName), " " + getSentence(action, before, after));

    const details = getDetails(action, before, after);
    if (details.length > 0) text.append(createElement("div", "history-details", ...details));

    return createElement("div", "history-row",
        createElement("span", "history-circle", [...userName][0].toUpperCase()), text, time);
}

function createElement(tag, className, ...children) {
    const el = document.createElement(tag);
    el.className = className;
    el.append(...children);
    return el;
}

function parseAction(text) {
    const words = text.toLowerCase().split(" ");
    const name = words.pop();
    return { kind: words[0], name };
}

function getSentence(action, before, after) {
    const { kind, name } = parseAction(action.action);
    const isEdit = before?.text !== undefined && after?.text !== undefined;
    const [past, ing] = verbs[isEdit ? "edit" : name] ?? verbs.change;
    const shape = shapes[action.elementType] ?? "a shape";

    if (kind === "undo") return `undid ${ing} ${shape}`;
    if (kind === "redo") return `redid ${ing} ${shape}`;
    return `${past} ${shape}`;
}

function getDetails(action, before, after) {
    if (!before || !after) {
        const shape = before ?? after;
        if (!shape) return [];
        return shape.text ? [showText(shape.text)] : ["at " + showPosition(shape)];
    }

    const { name } = parseAction(action.action);
    if (name === "move") return ["from ", showPosition(before), " to ", showPosition(after)];

    const changes = Object.keys(properties)
        .filter((key) => key in before || key in after)
        .map((key) => showChange(properties[key], before[key], after[key]));
    if (name === "resize" && !("text" in after)) {
        changes.unshift(["from ", showSize(before), " to ", showSize(after)]);
    }

    return changes.flatMap((change, i) => i === 0 ? change : [", ", ...change]);
}

function showChange({ name, show }, before, after) {
    if (!show || before == null || after == null) return [name];
    return [name + " from ", show(before), " to ", show(after)];
}

function showPosition({ x, y }) {
    return `x: ${showNumber(x)}, y: ${showNumber(y)}`;
}

function showSize({ width, height }) {
    return `${showNumber(width)} × ${showNumber(height)}`;
}

function showNumber(value) {
    return String(Math.round(value));
}

function showText(text) {
    const letters = [...String(text)];
    return `“${letters.length > 80 ? letters.slice(0, 80).join("") + "…" : text}”`;
}

function showColor(color) {
    if (color === "transparent") return "transparent";

    const circle = createElement("span", "history-color");
    circle.style.backgroundColor = color;
    circle.title = color;
    return circle;
}
