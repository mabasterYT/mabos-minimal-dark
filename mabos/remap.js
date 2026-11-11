// MabOS: Steam's and the theme's hardcoded colors in MabOS's palette. Each stylesheet of the window
// (Steam's own and Minimal Dark's, @imports included) gets a copy right after it with only its color
// declarations, mapped onto the palette roles that colors.css defines as --mabos-* variables: greys by
// lightness along the surface → text ramp, blue to primary, green to success. Other colors (badges,
// artwork, seasonal accents) stay. Every mapped color falls back to the original, so without
// colors.css's roles (MabOS's Steam tick off) the theme looks as its author made it. Stylesheets added
// later (options switched on, Steam's lazy chunks) are mapped when they arrive.

const doc = document;

// --- color math ------------------------------------------------------------------------------------

function parseColor(token) {
    token = token.trim().toLowerCase();
    if (token === "white") return [255, 255, 255, 1];
    if (token === "black") return [0, 0, 0, 1];
    if (token[0] === "#") {
        let h = token.slice(1);
        if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join("");
        if (h.length !== 6 && h.length !== 8) return null;
        const n = [0, 2, 4, 6].map(i => parseInt(h.slice(i, i + 2) || "ff", 16));
        return [n[0], n[1], n[2], n[3] / 255];
    }
    const m = token.match(/^rgba?\(([^)]*)\)$/);
    if (!m) return null;
    const parts = m[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const values = parts.map((p, i) => p.endsWith("%") ? parseFloat(p) * (i < 3 ? 2.55 : 0.01) : parseFloat(p));
    if (values.some(isNaN)) return null;
    return [values[0], values[1], values[2], values.length > 3 ? values[3] : 1];
}

// OKLab lightness, chroma and hue (degrees)
function oklch([r, g, b]) {
    const lin = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    [r, g, b] = [lin(r), lin(g), lin(b)];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return { L, C: Math.hypot(A, B), H: Math.atan2(B, A) * 180 / Math.PI };
}

// Greys by OKLab lightness → MabOS's roles; between two points the colors are mixed
const RAMP = [
    [0.15, "surface-lowest"], [0.19, "surface"], [0.245, "surface-container"],
    [0.29, "surface-container-high"], [0.335, "surface-container-highest"], [0.40, "outline-variant"],
    [0.62, "outline"], [0.80, "on-surface-variant"], [0.93, "on-surface"]
];
const GREY_CHROMA = 0.06; // Steam's greys lean blue (#2a475e is 0.053)
const ACCENT_CHROMA = 0.09; // greens; any blue above the greys is Steam's accent (#4c91ac, online, is 0.081)

function mix(a, b, share) {
    if (share >= 0.995) return `var(--mabos-${a})`;
    if (share <= 0.005) return `var(--mabos-${b})`;
    return `color-mix(in oklab, var(--mabos-${a}) ${(share * 100).toFixed(1)}%, var(--mabos-${b}))`;
}

function ramp(L) {
    if (L <= RAMP[0][0]) return mix(RAMP[0][1], RAMP[0][1], 1);
    for (let i = 1; i < RAMP.length; i++) {
        if (L <= RAMP[i][0]) {
            const [l0, a] = RAMP[i - 1], [l1, b] = RAMP[i];
            return mix(a, b, (l1 - L) / (l1 - l0));
        }
    }
    return mix(RAMP.at(-1)[1], RAMP.at(-1)[1], 1);
}

// The color's kind: "grey", "accent" (blue to cyan), "success" (green) or null (left alone)
function kind(rgba) {
    const { C, H } = oklch(rgba);
    if (C < GREY_CHROMA) return "grey";
    if (H >= -155 && H <= -95) return "accent"; // blue to cyan (#57cbde is −150°)
    if (C >= ACCENT_CHROMA && H >= 120 && H <= 150) return "success";
    return null;
}

// CSS for a color, or null to keep it. onFill: the rule's background is an accent or a green, so its
// light text becomes the matching on_ color
function mapColor(rgba, onFill) {
    const [r, g, b, a] = rgba;
    if (a === 0) return null;
    const k = kind(rgba);
    if (!k) return null;
    const { L } = oklch(rgba);
    // Black overlays and shadows stay black
    if (k === "grey" && r + g + b === 0 && a < 1) return null;
    let value;
    if (k === "grey")
        value = onFill && L > 0.7 ? `var(--mabos-on-${onFill})` : ramp(L);
    else if (k === "accent")
        value = L < 0.45 ? "var(--mabos-primary-container)" : L > 0.85 ? "var(--mabos-on-primary-container)" : "var(--mabos-primary)";
    else
        value = L < 0.45 ? "var(--mabos-success-container)" : "var(--mabos-success)";
    return a < 1 ? `color-mix(in oklab, ${value} ${(a * 100).toFixed(1)}%, transparent)` : value;
}

// --- rules -----------------------------------------------------------------------------------------

const PROPS = new Set(["color", "background-color", "background-image", "border-top-color", "border-right-color",
    "border-bottom-color", "border-left-color", "outline-color", "fill", "stroke", "caret-color",
    "text-decoration-color", "column-rule-color", "-webkit-text-fill-color", "-webkit-text-stroke-color",
    "box-shadow", "stop-color", "flood-color", "lighting-color"]);
const TOKEN = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/g;
const varNames = new Map(); // mapped CSS → --mabos-m-N, defined once per window
let rampStyle = null;
let rampDirty = false;

// The mapped color as a variable, falling back to the original: without the roles the variable is
// invalid, and the original applies
function varFor(value, token) {
    let name = varNames.get(value);
    if (!name) {
        name = `--mabos-m-${varNames.size}`;
        varNames.set(value, name);
        rampDirty = true;
    }
    return `var(${name}, ${token})`;
}

function flushRamp() {
    if (!rampDirty) return;
    rampDirty = false;
    if (!rampStyle) {
        rampStyle = doc.createElement("style");
        rampStyle.id = "mabos-ramp";
        doc.head.appendChild(rampStyle);
    }
    rampStyle.textContent = ":root {\n" + [...varNames].map(([value, name]) => `${name}: ${value};`).join("\n") + "\n}\n";
}

function mapValue(value, onFill) {
    if (value.includes("var(") || value.includes("url(")) return null;
    let changed = false;
    const out = value.replace(TOKEN, token => {
        const rgba = parseColor(token);
        const mapped = rgba && mapColor(rgba, onFill);
        if (!mapped) return token;
        changed = true;
        return varFor(mapped, token);
    });
    return changed ? out : null;
}

// The fill a rule paints its background with, so its text gets the matching on_ color
function fillOf(style) {
    const rgba = parseColor(style.getPropertyValue("background-color") || "");
    if (!rgba || rgba[3] < 0.5) return null;
    const k = kind(rgba);
    return k === "accent" ? "primary" : k === "success" ? "success" : null;
}

function declarations(style, everything) {
    const onFill = fillOf(style);
    const out = [];
    for (const prop of style) {
        const value = style.getPropertyValue(prop);
        const priority = style.getPropertyPriority(prop) ? " !important" : "";
        if (PROPS.has(prop)) {
            const mapped = mapValue(value, onFill);
            if (mapped) out.push(`${prop}: ${mapped}${priority}`);
            else if (everything) out.push(`${prop}: ${value}${priority}`);
        } else if (everything) {
            out.push(`${prop}: ${value}${priority}`);
        }
    }
    return out;
}

function mapRules(rules) {
    const out = [];
    for (const rule of rules) {
        if (rule instanceof CSSStyleRule) {
            const decls = declarations(rule.style, false);
            if (decls.length) out.push(`${rule.selectorText} { ${decls.join("; ")} }`);
        } else if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule) {
            const inner = mapRules(rule.cssRules);
            if (inner.length) out.push(`@${rule instanceof CSSMediaRule ? "media" : "supports"} ${rule.conditionText} {\n${inner.join("\n")}\n}`);
        } else if (rule instanceof CSSKeyframesRule) {
            // A later @keyframes of the same name replaces the whole animation: copy every frame
            const frames = [...rule.cssRules].map(f => `${f.keyText} { ${declarations(f.style, true).join("; ")} }`);
            if (frames.some(f => f.includes("var(--mabos-m-")))
                out.push(`@keyframes ${rule.name} {\n${frames.join("\n")}\n}`);
        }
    }
    return out;
}

// --- stylesheets -----------------------------------------------------------------------------------

// The theme's files come from another origin (millennium.host), so their rules can't be read through
// the DOM; they are fetched and parsed again. replaceSync() drops @import, so imports are followed here
const fetched = new Map();

function fetchRules(url, seen) {
    if (seen.has(url)) return Promise.resolve([]);
    seen = new Set(seen).add(url);
    if (!fetched.has(url)) {
        fetched.set(url, (async () => {
            try {
                const response = await fetch(url);
                if (!response.ok) return { imports: [], rules: [] };
                const text = await response.text();
                const imports = [...text.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g)]
                    .map(m => new URL(m[1], url).href);
                const sheet = new CSSStyleSheet();
                sheet.replaceSync(text.replace(/@import[^;]*;/g, ""));
                return { imports, rules: [...sheet.cssRules] };
            } catch {
                return { imports: [], rules: [] };
            }
        })());
    }
    return fetched.get(url).then(async ({ imports, rules }) => {
        const out = [];
        for (const i of imports) out.push(...await fetchRules(i, seen));
        return out.concat(rules);
    });
}

async function expand(rules, base, seen) {
    const out = [];
    for (const rule of rules) {
        if (rule instanceof CSSImportRule) {
            let inner = null;
            try {
                inner = rule.styleSheet?.cssRules;
            } catch {
                // another origin: fetched below
            }
            const url = new URL(rule.href, base).href;
            out.push(...(inner ? await expand(inner, url, seen) : await fetchRules(url, seen)));
        } else {
            out.push(rule);
        }
    }
    return out;
}

async function rulesOf(node) {
    let rules = null;
    try {
        rules = node.sheet?.cssRules;
    } catch {
        // another origin
    }
    const base = node.href || doc.baseURI;
    if (rules) return expand(rules, base, new Set());
    return node.href ? fetchRules(node.href, new Set()) : [];
}

const done = new WeakSet();

function skipped(node) {
    const id = node.id || "";
    return id.startsWith("mabos-") || id === "MillenniumQuickCss" || id === "SystemAccentColorInject" || id === "RootColors";
}

async function mapSheet(node) {
    if (done.has(node) || skipped(node)) return;
    done.add(node);
    const css = mapRules(await rulesOf(node)).join("\n");
    if (!css || !node.isConnected) return;
    flushRamp();
    const style = doc.createElement("style");
    style.id = "mabos-remap";
    style.textContent = css;
    node.after(style);
}

function mapNode(node) {
    if (node.nodeName === "STYLE") mapSheet(node);
    else if (node.nodeName === "LINK" && node.rel === "stylesheet") {
        if (node.sheet) mapSheet(node);
        else node.addEventListener("load", () => mapSheet(node), { once: true });
    }
}

function start() {
    doc.querySelectorAll("link[rel=stylesheet], style").forEach(mapNode);
    new MutationObserver(records => {
        for (const record of records) record.addedNodes.forEach(mapNode);
    }).observe(doc.head, { childList: true });
}

if (doc.head) start();
else doc.addEventListener("DOMContentLoaded", start, { once: true });
