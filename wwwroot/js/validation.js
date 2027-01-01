
function getNameError(name, maxLength, emptyText) {
    if (name.length === 0) return emptyText;
    if (name.length > maxLength) return `Use ${maxLength} characters or less`;

    // a letter or a number from any language
    if (!/[\p{L}\p{N}]/u.test(name)) return "Use at least one letter or number";
    return "";
}

export function setError(errorText, field, text) {
    errorText.textContent = text;
    field.classList.toggle("invalid", text !== "");
}


export function createNameField(input, errorText, maxLength, emptyText) {
    let tried = false;

    const getName = () => input.value.trim();
    const showError = (text) => setError(errorText, input, text);
    const check = () => {
        const text = getNameError(getName(), maxLength, emptyText);
        showError(text);
        return text === "";
    };

    input.addEventListener("input", () => {
        if (tried) check();
    });

    return {
        getName,
        showError(text) {
            showError(text);
            input.focus();
        },
        validate() {
            tried = true;
            const isGood = check();
            if (!isGood) input.focus();
            return isGood;
        },
        reset() {
            tried = false;
            showError("");
        }
    };
}
