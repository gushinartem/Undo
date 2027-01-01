import React from "react";
import { createPortal } from "react-dom";
import { downloadJpeg } from "./jpeg.js";

const app = document.getElementById("app");
const h = React.createElement;

function findToolbar() {
    return app.querySelector(".mobile-misc-tools-container") ?? app.querySelector(".App-toolbar > .Stack_horizontal");
}

export function JpegButton() {
    const [toolbar, setToolbar] = React.useState(null);
    const [loading, setLoading] = React.useState(false);

    React.useEffect(() => {
        const update = () => setToolbar(findToolbar());
        const observer = new MutationObserver(update);
        observer.observe(app, { childList: true, subtree: true });
        update();
        return () => observer.disconnect();
    }, []);

    async function handleClick() {
        setLoading(true);
        await downloadJpeg();
        setLoading(false);
    }

    if (!toolbar) return null;

    return createPortal(
        h("div", { className: "jpeg" },
            h("div", { className: "App-toolbar__divider" }),
            h("button", {
                type: "button",
                className: "jpeg-button",
                title: "Download as JPEG",
                "aria-label": "Download as JPEG",
                disabled: loading,
                onMouseDown: (event) => event.preventDefault(),
                onClick: handleClick
            },
                h("svg", { viewBox: "0 0 20 20" },
                    h("path", { d: "M3.33 14.17v1.66a1.67 1.67 0 0 0 1.67 1.67h10a1.67 1.67 0 0 0 1.67-1.67v-1.66M5.83 9.17 10 13.33l4.17-4.16M10 3.33v10" })
                ),
                h("span", null, "JPEG")
            )
        ),
        toolbar
    );
}
