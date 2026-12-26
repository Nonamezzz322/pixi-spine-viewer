import { getInLayout } from "./layout.js";
import { toGameConfig } from "./particles.js";

// an element as a piece of the game's TypeScript config: single quotes, 4 spaces, tint as 0x number
const quote = (value) => `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

// numbers only, like { x, y } or { landscape: { x, y }, portrait: { x, y } }: written on one line
const isFlat = (value) => typeof value === "number" || (!!value && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(isFlat));

// a point of an emitter's list, a color too
const isPoint = (value) => value?.time !== undefined && value.value !== undefined;

const toTs = (value, indent = "") => {
	if (typeof value === "string") return quote(value);
	if (Array.isArray(value)) return `[${value.map((item) => (isPoint(item) ? `{ time: ${item.time}, value: ${toTs(item.value)} }` : toTs(item, indent))).join(", ")}]`;
	if (value && typeof value === "object") {
		const entries = Object.entries(value);
		if (isFlat(value)) return `{ ${entries.map(([key, item]) => `${key}: ${toTs(item)}`).join(", ")} }`;
		const inner = indent + "    ";
		return `{\n${entries.map(([key, item]) => `${inner}${key}: ${key === "tint" ? toHex(item) : toTs(item, inner)},`).join("\n")}\n${indent}}`;
	}
	return String(value);
};

const toHex = (color) => "0x" + String(color).replace("#", "").toLowerCase();

const toLines = (config) => Object.entries(config).map(([key, value]) => `${key}: ${key === "tint" ? toHex(value) : toTs(value)},`);

// place: in a slot one position, else { landscape, portrait } for a phone, and desktop when it is not the same as landscape
export function getElementConfig(el) {
	const landscape = getInLayout(el, "landscape");
	const portrait = getInLayout(el, "portrait");
	const isSame = ["x", "y", "scale"].every((key) => landscape[key] === el[key]);
	const place = el.attach
		? { spineSlotName: el.attach.slot, position: { x: el.x, y: el.y } }
		: {
			...(!isSame && { desktop: { position: { x: el.x, y: el.y }, scale: el.scale } }),
			positions: { landscape: { x: landscape.x, y: landscape.y }, portrait: { x: portrait.x, y: portrait.y } },
			scale: { landscape: { x: landscape.scale, y: landscape.scale }, portrait: { x: portrait.scale, y: portrait.scale } }
		};
	const lines = [`// ${el.name}`, ...toLines(place)];
	if (el.type === "bitmap") {
		// CountupViewConfig's textStyle and countupDuration, then the bitmap-value props
		const textStyle = { align: el.align, fontName: el.fontName, fontSize: el.fontSize, letterSpacing: el.letterSpacing, tint: el.tint };
		if (el.maxWidth > 0) textStyle.maxWidth = el.maxWidth;
		lines.push(...toLines({ textStyle, countupDuration: el.incrementTime }));
		const props = {};
		if (el.isShort) props.short = true;
		if (el.scaleToWidth > 0) props.scaleToWidth = el.scaleToWidth;
		if (el.minFitWidthPx > 0) props.minFitWidthPx = el.minFitWidthPx;
		if (Object.keys(props).length > 0) lines.push("// bitmap-value", ...toLines(props));
	}
	if (el.type === "text") lines.push(...toLines({ style: el.style }));
	return lines.join("\n");
}

// goes before the config of a moving emitter
export const TRAIL_NOTE = "// For the trail call emitter.updateOwnerPos(x, y) on every frame.\n// Do not move the container of the emitter: the particles would move with it, without a trail.";

// an emitter as a constant for the game's config file; the images go to upgradeConfig separately
export function getEmitterConfig(name, config, delay = 0) {
	const { format, game, art, lost } = toGameConfig(config);
	const prefix = name.replace(/[^a-z0-9]+/gi, "_").replace(/^[\d_]+|_+$/g, "").toUpperCase();
	return [
		...lost.map((text) => `// NOT kept, this format has no place for it: ${text}`),
		...(delay > 0 ? [`// start it ${delay} s after the effect starts`] : []),
		`// images for upgradeConfig: ${toTs(art).replace(/\s*\n\s*/g, " ")}`,
		`const ${prefix && `${prefix}_`}EMITTER_CONFIG: ${format} = ${toTs(game)};`
	].join("\n");
}
