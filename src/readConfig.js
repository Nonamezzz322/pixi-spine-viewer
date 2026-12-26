// Reads emitter configs from the text of a game's TypeScript file (or from JSON). The text is only read, never run,
// so it may hold plain values, names of other constants from the same text, "...name" and simple arithmetic.

const SPACE = /(?:\s|\/\/.*|\/\*[\s\S]*?\*\/)*/y;
const NUMBER = /0x[\da-f_]+|\d[\d_]*(?:\.[\d_]*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?/iy;
const STRING = /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\$])*`/y;
const NAME = /[A-Za-z_$][\w$]*/y;
const TYPE_NOTE = /(?:as|satisfies)\s+[\w.]+(?:<[^>]*>)?(?:\[\])*/y;
const WORDS = { true: true, false: false, null: null, undefined, Infinity };

// known: values of the constants read before
const createReader = (text, known) => {
	let place = 0;

	const take = (pattern) => {
		pattern.lastIndex = place;
		const found = pattern.exec(text);
		if (found) place = pattern.lastIndex;
		return found?.[0];
	};
	const skip = (mark) => {
		take(SPACE);
		if (!text.startsWith(mark, place)) return false;
		place += mark.length;
		return true;
	};
	const need = (mark) => {
		if (!skip(mark)) throw new Error(`"${mark}" is expected at "${text.slice(place, place + 20).split("\n")[0]}"`);
	};

	const readName = () => {
		const name = take(NAME);
		if (!name) throw new Error(`can not read "${text.slice(place, place + 20).split("\n")[0]}"`);
		return name;
	};

	const readObject = () => {
		const value = {};
		while (!skip("}")) {
			if (skip("...")) Object.assign(value, readValue());
			else {
				take(SPACE);
				const key = take(STRING)?.slice(1, -1) ?? take(NUMBER) ?? readName();
				value[key] = skip(":") ? readValue() : getKnown(key);
			}
			if (!skip(",")) {
				need("}");
				break;
			}
		}
		return value;
	};

	const readList = () => {
		const value = [];
		while (!skip("]")) {
			if (skip("...")) value.push(...readValue());
			else value.push(readValue());
			if (!skip(",")) {
				need("]");
				break;
			}
		}
		return value;
	};

	const getKnown = (name) => {
		if (Object.hasOwn(WORDS, name)) return WORDS[name];
		if (!Object.hasOwn(known, name)) throw new Error(`${name} is not in this text: copy it too, or put its value in place of the name`);
		return known[name];
	};

	const readOne = () => {
		if (skip("{")) return readObject();
		if (skip("[")) return readList();
		if (skip("-")) return -readOne();
		if (skip("(")) {
			const value = readValue();
			need(")");
			return value;
		}
		const string = take(STRING);
		if (string) return string.slice(1, -1).replace(/\\(.)/g, "$1");
		const number = take(NUMBER);
		if (number) return Number(number.replaceAll("_", ""));
		let value = getKnown(readName());
		while (skip(".")) value = value?.[readName()];
		return value;
	};

	const readProduct = () => {
		let value = readOne();
		for (;;) {
			if (skip("*")) value *= readOne();
			else if (skip("/")) value /= readOne();
			else return value;
		}
	};

	function readValue() {
		let value = readProduct();
		for (;;) {
			if (skip("+")) value += readProduct();
			else if (skip("-")) value -= readProduct();
			else if (!take(TYPE_NOTE)) return value;
		}
	}

	return (start) => {
		place = start;
		return readValue();
	};
};

const CONSTANT = /\b(?:const|let|var)\s+([\w$]+)\s*(?::[^=]+)?=(?!>)/g;
const MAX_DEPTH = 8;

// COIN_LITTLE_EMITTER_CONFIG and coinLittleConfig are both "Coin little"
export const toEmitterName = (name) => {
	const words = name.replace(/([a-z\d])([A-Z])/g, "$1_$2").toLowerCase().split(/[_$]+/).filter((word) => word && word !== "config" && word !== "emitter").join(" ");
	return words ? words[0].toUpperCase() + words.slice(1) : "Emitter";
};

const isEmitter = (value) => !!value.lifetime && (value.frequency !== undefined || !!value.behaviors);

// [{ name, config, images, delay }]; images and delay are there when "Copy for game" has left them in comments
export const readEmitters = (text) => {
	const found = [];
	const seen = new Set();
	const collect = (value, name, extra, depth = 0) => {
		if (!value || typeof value !== "object" || seen.has(value) || depth > MAX_DEPTH) return;
		seen.add(value);
		if (isEmitter(value)) {
			found.push({ name: toEmitterName(name), config: value, ...extra });
			return;
		}
		for (const [key, item] of Object.entries(value)) collect(item, key === "config" || Array.isArray(value) ? name : key, extra, depth + 1);
	};

	let json;
	try {
		json = JSON.parse(text);
	} catch {
		// not JSON, so it is code
	}
	if (json) collect(json, "");
	else {
		const known = {};
		const read = createReader(text, known);
		let problem = null;
		let end = 0;
		const constants = [...text.matchAll(CONSTANT)];
		for (const { 0: start, 1: name, index } of constants) {
			const notes = text.slice(end, index);
			end = index + start.length;
			try {
				known[name] = read(end);
				const [, images] = notes.match(/images for upgradeConfig: (.+)/) || [];
				const [, delay] = notes.match(/start it ([\d.]+) s after/) || [];
				collect(known[name], name, { ...(images && { images: createReader(images, {})(0) }), ...(delay && { delay: Number(delay) }) });
			} catch (err) {
				problem ||= err;
			}
		}
		const start = text.indexOf("{");
		if (constants.length === 0 && start !== -1) collect(read(start), "");
		if (found.length === 0 && problem) throw problem;
	}
	if (found.length === 0) throw new Error("there is no emitter config in this text");
	return found;
};
