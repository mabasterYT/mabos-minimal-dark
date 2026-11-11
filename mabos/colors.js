// MabOS: the theme in MabOS's colors. colors.css (next to skin.json, written by MabOS's Quickshell from
// Settings › Personalization › Colors and theme) sets the theme's --minimal_dark_* variables. The
// stylesheets import it once; this script reads it again every second and puts it at the end of the
// window's styles, so open windows recolor as soon as MabOS's theme changes. Without the file, or with
// only its header, the theme keeps its own colors.

const url = new URL("../colors.css", import.meta.url).href;
const POLL_MS = 1000;
let last = null;

function style() {
    let node = document.getElementById("mabos-colors");
    if (!node) {
        node = document.createElement("style");
        node.id = "mabos-colors";
    }
    // Last in <head>, after Millennium's own styles
    if (node !== document.head.lastElementChild)
        document.head.appendChild(node);
    return node;
}

async function read() {
    try {
        const response = await fetch(url, { cache: "no-store" });
        const text = response.ok ? await response.text() : "";
        if (text !== last) {
            last = text;
            style().textContent = text;
        }
    } catch {
        // No file: the imported copy (or the theme's own colors) stays
    }
}

function start() {
    read();
    setInterval(read, POLL_MS);
}

if (document.head) start();
else document.addEventListener("DOMContentLoaded", start, { once: true });
