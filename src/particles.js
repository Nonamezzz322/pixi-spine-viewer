import { upgradeConfig } from "@pixi/particle-emitter";
import { getEdgeMiddle } from "./polygon.js";

// Work with @pixi/particle-emitter configs (the current format, with a "behaviors" list).
// Functions that take a config and a value change the given config, so callers pass a copy.

export const DEFAULT_PARTICLE = "particle";
const SPAWN_TYPES = ["spawnPoint", "spawnShape", "spawnBurst"];
const TEXTURE_TYPES = ["textureSingle", "textureRandom", "textureOrdered", "animatedSingle", "animatedRandom"];
const MOVE_TYPES = ["moveSpeed", "moveSpeedStatic", "moveAcceleration", "movePath"];
const DIRECTION_TYPES = ["rotation", "rotationStatic"];
const RADIANS = Math.PI / 180;

const round = (value, digits = 3) => Number(value.toFixed(digits));

export const createList = (start, end) => ({ list: [{ value: start, time: 0 }, { value: end, time: 1 }] });

export const findBehavior = (config, types) => config.behaviors.find((behavior) => types.includes(behavior.type));

export const removeBehaviors = (config, types) => {
	config.behaviors = config.behaviors.filter((behavior) => !types.includes(behavior.type));
};

const setBehavior = (config, types, type, value) => {
	removeBehaviors(config, types);
	config.behaviors.push({ type, config: value });
};

export const createEmitterConfig = () => ({
	lifetime: { min: 0.5, max: 1.5 },
	frequency: 0.02,
	spawnChance: 1,
	particlesPerWave: 1,
	emitterLifetime: -1,
	maxParticles: 500,
	pos: { x: 0, y: 0 },
	addAtBack: false,
	behaviors: [
		{ type: "alpha", config: { alpha: createList(1, 0) } },
		{ type: "scale", config: { scale: createList(1, 0.3), minMult: 1 } },
		{ type: "color", config: { color: createList("#ffdd55", "#ff4400") } },
		{ type: "moveSpeed", config: { speed: createList(200, 50), minMult: 1 } },
		{ type: "rotationStatic", config: { min: 0, max: 360 } },
		{ type: "spawnPoint", config: {} },
		{ type: "textureSingle", config: { texture: DEFAULT_PARTICLE } }
	]
});

const isFlatList = (nodes) => nodes.length <= 2 && nodes.every((node) => node.value === nodes[0].value);

// particle-emitter crashes on every update when a list is flat and short (it keeps only the first node) or ends before time 1,
// so the emitter and the exported JSON get a copy without such lists
export const fixLists = (config) => {
	const copy = structuredClone(config);
	for (const behavior of copy.behaviors) {
		for (const value of Object.values(behavior.config || {})) {
			const nodes = value?.list;
			if (!Array.isArray(nodes) || nodes.length === 0) continue;
			if (isFlatList(nodes)) value.list = [0, 0.5, 1].map((time) => ({ value: nodes[0].value, time }));
			else if (nodes[nodes.length - 1].time < 1) nodes.push({ value: nodes[nodes.length - 1].value, time: 1 });
		}
	}
	return copy;
};

const changeTextures = (config, getTexture) => {
	for (const { config: part } of config.behaviors) {
		for (const item of [part, part?.anim, ...(part?.anims || [])]) {
			if (typeof item?.texture === "string") item.texture = getTexture(item.texture);
			if (item?.textures) item.textures = item.textures.map((texture) => (typeof texture === "string" ? getTexture(texture) : { ...texture, texture: getTexture(texture.texture) }));
		}
	}
	return config;
};

// a copy for the emitter with textures in place of their names
export const setConfigTextures = (config, getTexture) => changeTextures(fixLists(config), getTexture);

// names: new names of images by the old ones
export const renameTextures = (config, names) => changeTextures(structuredClone(config), (name) => names[name] ?? name);

// takes any emitter config; configs of the old Pixi Particles Editor and of the games have no behaviors list and get the given textures
export const parseConfig = (value, textures) => {
	const { emit, autoUpdate, ...parsed } = typeof value === "string" ? JSON.parse(value) : value;
	if (!parsed.lifetime) throw new Error("this is not an emitter config");
	// the copy drops the undefined fields upgradeConfig leaves
	const config = JSON.parse(JSON.stringify(upgradeConfig(parsed, textures)));
	for (const { config: part } of config.behaviors) {
		for (const key of ["alpha", "scale", "color", "speed"]) if (part?.[key]?.start !== undefined) part[key] = createList(part[key].start, part[key].end);
	}
	return {
		...config,
		frequency: config.frequency > 0 ? config.frequency : 1,
		maxParticles: config.maxParticles || 1000,
		pos: { x: config.pos?.x || 0, y: config.pos?.y || 0 }
	};
};

// ---- images

// null when the config has something the form can not show (several animations, repeated frames)
export const getTextureNames = (config) => {
	const behavior = findBehavior(config, TEXTURE_TYPES);
	if (!behavior) return [];
	const { texture, textures, anim } = behavior.config;
	const names = texture ? [texture] : textures || anim?.textures;
	return names?.every((name) => typeof name === "string") ? names : null;
};

export const getTextureUse = (config) => ({ animatedSingle: "animation", textureOrdered: "order" })[findBehavior(config, TEXTURE_TYPES)?.type] || "random";

export const setTextures = (config, names, use = getTextureUse(config)) => {
	const anim = findBehavior(config, ["animatedSingle"])?.config.anim || { framerate: 30, loop: true };
	if (use === "animation") setBehavior(config, TEXTURE_TYPES, "animatedSingle", { anim: { ...anim, textures: names } });
	else if (use === "order") setBehavior(config, TEXTURE_TYPES, "textureOrdered", { textures: names });
	else if (names.length === 1) setBehavior(config, TEXTURE_TYPES, "textureSingle", { texture: names[0] });
	else setBehavior(config, TEXTURE_TYPES, "textureRandom", { textures: names });
};

// the first own images take the place of the built-in ones, the next ones are added to them
export const addTextures = (config, names, builtIn) => {
	const own = (getTextureNames(config) || []).filter((name) => !builtIn.includes(name));
	setTextures(config, [...new Set([...own, ...names])]);
};

// keeps the size on the screen when an image is changed to a bigger or smaller one
export const multiplySize = (config, factor) => {
	const curve = findBehavior(config, ["scale"])?.config.scale.list;
	const fixed = findBehavior(config, ["scaleStatic"])?.config;
	if (curve) for (const node of curve) node.value = round(node.value * factor);
	else if (fixed) Object.assign(fixed, { min: round(fixed.min * factor), max: round(fixed.max * factor) });
	else config.behaviors.push({ type: "scaleStatic", config: { min: round(factor), max: round(factor) } });
};

// ---- emission

// the library counts a wave's own interval before it spawns the wave, so this many waves come out
const getWaveCount = ({ emitterLifetime, frequency }) => Math.max(0, Math.ceil(round(emitterLifetime / frequency, 6)) - 1);

export const getEmitMode = (config) => (!(config.emitterLifetime > 0) ? "endless" : getWaveCount(config) === 1 ? "once" : "time");

export const setEmitMode = (config, mode) => {
	const count = config.particlesPerWave || 1;
	// one wave becomes the same number of particles spread over a second
	if (getEmitMode(config) === "once") Object.assign(config, { frequency: round(1 / count, 6), particlesPerWave: 1 });
	config.emitterLifetime = mode === "time" ? 1 : -1;
	if (mode === "once") {
		const size = count > 1 ? count : 30;
		Object.assign(config, { frequency: 0.1, emitterLifetime: 0.15, particlesPerWave: size, maxParticles: Math.max(size, config.maxParticles) });
	}
};

export const getRate = (config) => (config.particlesPerWave || 1) / config.frequency;

export const setRate = (config, rate) => {
	config.frequency = round((config.particlesPerWave || 1) / rate, 6);
};

// how many particles live at the same time when the limit does not stop them
export const getNeededCount = (config) => {
	const mode = getEmitMode(config);
	const life = (config.lifetime.min + config.lifetime.max) / 2;
	const time = mode === "time" ? Math.min(life, config.emitterLifetime) : life;
	return mode === "once" ? config.particlesPerWave || 1 : Math.round(getRate(config) * time);
};

export const getEmissionProblem = (config) => {
	if (getEmitMode(config) === "time" && getWaveCount(config) === 0) return "Nothing comes out in such a short time: make the time or the number per second bigger";
	const needed = getNeededCount(config);
	return needed > config.maxParticles ? `The limit cuts the effect: about ${needed} particles live at the same time` : "";
};

// the moment the last particle is gone
export const getEndTime = (config) => (config.emitterLifetime > 0 ? config.emitterLifetime + Math.max(config.lifetime.min, config.lifetime.max) : Infinity);

// ---- start area

const SHAPES = {
	point: () => ({ type: "spawnPoint", config: {} }),
	torus: () => ({ type: "spawnShape", config: { type: "torus", data: { x: 0, y: 0, radius: 100, innerRadius: 0, affectRotation: false } } }),
	rect: () => ({ type: "spawnShape", config: { type: "rect", data: { x: -100, y: -50, w: 200, h: 100 } } }),
	burst: () => ({ type: "spawnBurst", config: { start: 0, spacing: 30, distance: 0 } }),
	// a closed line has its first point again at the end
	polygonalChain: () => ({ type: "spawnShape", config: { type: "polygonalChain", data: [[-120, -120], [120, -120], [120, 120], [-120, 120], [-120, -120]].map(([x, y]) => ({ x, y })) } })
};

export const getShape = (config) => {
	const behavior = findBehavior(config, SPAWN_TYPES);
	return !behavior || behavior.type === "spawnPoint" ? "point" : behavior.type === "spawnBurst" ? "burst" : behavior.config.type;
};

// the numbers of the area: the shape's data or the burst's config
export const getShapeData = (config) => {
	const behavior = findBehavior(config, SPAWN_TYPES);
	return behavior?.type === "spawnShape" ? behavior.config.data : behavior?.config;
};

export const setShape = (config, name) => {
	const { type, config: value } = SHAPES[name]();
	setBehavior(config, SPAWN_TYPES, type, value);
};

// ---- a line particles start along

// null when the shape is not a line or has several lines
export const getLine = (config) => {
	const data = getShape(config) === "polygonalChain" ? getShapeData(config) : null;
	return Array.isArray(data) && data.length > 1 && !Array.isArray(data[0]) ? data : null;
};

export const isLineClosed = (points) => points.length > 3 && points[0].x === points.at(-1).x && points[0].y === points.at(-1).y;

export const setLineClosed = (points, isClosed) => {
	if (isClosed === isLineClosed(points)) return;
	if (isClosed) points.push({ ...points[0] });
	else points.pop();
};

export const setLinePoint = (points, index, { x, y }) => {
	const isEnd = index === 0 && isLineClosed(points);
	points[index] = { x, y };
	if (isEnd) points[points.length - 1] = { x, y };
};

// a line needs two points, a closed one three
export const deleteLinePoint = (points, index) => {
	const isClosed = isLineClosed(points);
	if (points.length <= (isClosed ? 4 : 2)) return;
	if (isClosed) points.pop();
	points.splice(index, 1);
	if (isClosed) points.push({ ...points[0] });
};

// a rectangle grows from its own centre
export const setRectSize = (data, w, h) => Object.assign(data, { x: round(data.x + (data.w - w) / 2), y: round(data.y + (data.h - h) / 2), w, h });

// ---- movement

export const getMove = (config) => findBehavior(config, MOVE_TYPES)?.type || "none";

const getStartSpeed = (config) => {
	const move = findBehavior(config, MOVE_TYPES);
	if (!move) return { min: 200, max: 200 };
	const { speed, minMult = 1, min, max, minStart, maxStart } = move.config;
	if (speed) return { min: round((speed.list?.[0].value ?? 200) * minMult), max: speed.list?.[0].value ?? 200 };
	return { min: min ?? minStart, max: max ?? maxStart };
};

export const setMove = (config, type) => {
	const { min, max } = getStartSpeed(config);
	const turn = getTurn(config);
	removeBehaviors(config, MOVE_TYPES);
	if (type === "moveSpeed") config.behaviors.push({ type, config: { speed: createList(max, round(max / 4)), minMult: max ? round(min / max) : 1 } });
	if (type === "moveSpeedStatic") config.behaviors.push({ type, config: { min, max } });
	if (type === "moveAcceleration") config.behaviors.push({ type, config: { accel: { x: 0, y: 500 }, minStart: min, maxStart: max, rotate: true, maxSpeed: 0 } });
	if (type === "fly") setFly(config, { x: 600, y: -300, bend: -150, speedUp: 0.5 });
	setTurn(config, turn);
};

// the angle particles start at, in degrees: 0 is right, 90 is down
export const getDirection = (config) => {
	const value = findBehavior(config, DIRECTION_TYPES)?.config;
	const min = value?.minStart ?? value?.min ?? 0;
	const max = value?.maxStart ?? value?.max ?? 0;
	return { angle: round((min + max) / 2), spread: round(max - min) };
};

export const setDirection = (config, { angle, spread }) => {
	const min = round(angle - spread / 2);
	const max = round(angle + spread / 2);
	const behavior = findBehavior(config, DIRECTION_TYPES);
	if (behavior?.type === "rotation") Object.assign(behavior.config, { minStart: min, maxStart: max });
	else setBehavior(config, DIRECTION_TYPES, "rotationStatic", { min, max });
};

// ---- a flight to a point

const FLY_PATH = /^(-?[\d.]+)\*x\*\(([\d.]+)-x\)$/;

// The library moves particles along a path y = f(x) turned by their start angle. An arc to a point is such a path when all
// particles live the same time and their middle speed takes them the whole way. x, y: the point, bend: how far the middle
// of the way is from the straight line, speedUp: from -1 (fast, then slow) to 1. null for the other movements.
export const getFly = (config) => {
	const { path, speed } = findBehavior(config, ["movePath"])?.config || {};
	const [, curve, way] = String(path).match(FLY_PATH) || [];
	if (!way || !speed?.list) return null;
	const angle = getDirection(config).angle * RADIANS;
	const [first, last] = [speed.list[0].value, speed.list.at(-1).value];
	return { x: Math.round(Math.cos(angle) * way), y: Math.round(Math.sin(angle) * way), bend: Math.round((curve * way * way) / 4), speedUp: round((last - first) / (last + first), 2) };
};

export const setFly = (config, { x, y, bend, speedUp }) => {
	const way = round(Math.max(1, Math.hypot(x, y)));
	const life = config.lifetime.max;
	const [first, last] = [1 - speedUp, 1 + speedUp].map((part) => round((way / life) * part));
	config.lifetime = { min: life, max: life };
	setBehavior(config, MOVE_TYPES, "movePath", {
		// the library does not read numbers like 1e-7
		path: `${((4 * bend) / (way * way)).toFixed(9)}*x*(${way}-x)`,
		// two equal points would be made one, and the library fails on a list of one
		speed: first === last ? { list: [0, 0.5, 1].map((time) => ({ value: first, time })) } : createList(first, last),
		minMult: 1
	});
	setDirection(config, { angle: Math.atan2(y, x) / RADIANS, spread: 0 });
};

// a change of the life must not move the point where the particles land
export const keepFly = (config, change) => {
	const fly = getFly(config);
	change(config);
	if (fly) setFly(config, fly);
};

// how the image itself is turned: along its way, spinning or always upright
export const getTurn = (config) => {
	const spin = findBehavior(config, ["rotation"])?.config;
	// this flag of the library wins over any spin
	if (findBehavior(config, ["moveAcceleration"])?.config.rotate) return "along";
	if (spin) return "spin";
	return findBehavior(config, ["noRotation"]) ? "upright" : "along";
};

export const setTurn = (config, turn) => {
	const direction = getDirection(config);
	const spin = findBehavior(config, ["rotation"])?.config;
	const gravity = findBehavior(config, ["moveAcceleration"])?.config;
	removeBehaviors(config, [...DIRECTION_TYPES, "noRotation"]);
	if (turn === "spin") config.behaviors.push({ type: "rotation", config: { minSpeed: -180, maxSpeed: 180, accel: 0, ...spin } });
	setDirection(config, direction);
	// under gravity the games' format can turn the flag off only together with noRotation
	if (turn === "upright" || (turn === "spin" && gravity)) config.behaviors.push({ type: "noRotation", config: {} });
	if (gravity) gravity.rotate = turn === "along";
};

// ---- values over life

export const toRgb = (color) => [0, 2, 4].map((i) => parseInt(color.replace("#", "").slice(-6).substr(i, 2), 16));
export const toColor = (value) => `#${toRgb(String(value)).map((part) => part.toString(16).padStart(2, "0")).join("")}`;

// the value between two points, for numbers and colors
export const getListValue = (list, time) => {
	const next = list.findIndex((node) => node.time >= time);
	if (next <= 0) return list[next === 0 ? 0 : list.length - 1].value;
	const [a, b] = [list[next - 1], list[next]];
	const part = (time - a.time) / (b.time - a.time);
	if (typeof a.value === "number") return round(a.value + (b.value - a.value) * part);
	const to = toRgb(b.value);
	return toColor(toRgb(a.value).map((from, i) => Math.round(from + (to[i] - from) * part).toString(16).padStart(2, "0")).join(""));
};

// a color curve with even steps
export const setColors = (config, colors) => setBehavior(config, ["color", "colorStatic"], "color", { color: { list: colors.map((value, i) => ({ value, time: round(i / (colors.length - 1)) })) } });

const LIFE_START = { alpha: 1, scale: 1, color: "#ffffff" };

// one value for the whole life: a number or color, for the size { min, max }
export const getFixedValue = (config, key) => {
	const value = findBehavior(config, [`${key}Static`])?.config;
	if (key === "scale") return { min: value?.min ?? 1, max: value?.max ?? 1 };
	return value?.[key] ?? LIFE_START[key];
};

export const setFixedValue = (config, key, value) => setBehavior(config, [key, `${key}Static`], `${key}Static`, key === "scale" ? value : { [key]: value });

// switches between one value and a curve, the start value stays
export const setCurveUse = (config, key, useCurve) => {
	if (useCurve) {
		const { min, max } = getFixedValue(config, "scale");
		const start = key === "scale" ? max : getFixedValue(config, key);
		const end = { alpha: 0, scale: round(max * 0.3), color: start }[key];
		setBehavior(config, [`${key}Static`], key, { [key]: createList(start, end), ...(key === "scale" ? { minMult: max ? round(min / max) : 1 } : {}) });
		return;
	}
	const { [key]: curve, minMult = 1 } = findBehavior(config, [key]).config;
	const start = curve.list[0].value;
	setFixedValue(config, key, key === "scale" ? { min: round(start * minMult), max: start } : start);
};

// ---- parts of an emitter that can be taken from another one

const EMISSION_KEYS = ["lifetime", "frequency", "spawnChance", "particlesPerWave", "emitterLifetime", "maxParticles"];
export const PARTS = {
	color: { text: "Color and blend", types: ["color", "colorStatic", "blendMode"] },
	size: { text: "Size and alpha", types: ["scale", "scaleStatic", "alpha", "alphaStatic"] },
	movement: { text: "Movement", types: [...MOVE_TYPES, ...DIRECTION_TYPES, "noRotation"] },
	area: { text: "Start area", types: SPAWN_TYPES },
	emission: { text: "Emission", types: [] },
	images: { text: "Images", types: TEXTURE_TYPES }
};

export const takePart = (config, from, part) => {
	const { types } = PARTS[part];
	const taken = structuredClone(from);
	keepFly(config, () => {
		if (part === "emission") for (const key of EMISSION_KEYS) config[key] = taken[key];
	});
	removeBehaviors(config, types);
	config.behaviors.push(...taken.behaviors.filter(({ type }) => types.includes(type)));
	// the speed of a flight is made for the life of its own emitter
	const fly = part === "movement" && getFly(from);
	if (fly) setFly(config, fly);
};

// ---- handles on the canvas; unit is how many scene units one screen pixel is

const DIRECTION_DISTANCE = 90;
const SPREAD_DISTANCE = 60;

export const getHandles = (config, unit) => {
	const { x, y } = config.pos;
	const handles = [{ name: "move", x, y }];
	const add = (name, dx, dy, index) => handles.push({ name, x: x + dx, y: y + dy, ...(index === undefined ? {} : { index }) });
	const shape = getShape(config);
	const data = getShapeData(config);
	if (shape === "torus") {
		add("radius", data.x + data.radius, data.y);
		if (data.innerRadius) add("innerRadius", data.x - data.innerRadius, data.y);
	}
	if (shape === "rect") add("size", data.x + data.w, data.y + data.h);
	const line = getLine(config);
	if (line) {
		for (let i = 0; i < line.length - 1; i++) {
			const { x: middleX, y: middleY } = getEdgeMiddle(line, i);
			add("edge", middleX, middleY, i);
		}
		line.forEach((point, i) => (i < line.length - 1 || !isLineClosed(line)) && add("point", point.x, point.y, i));
	}
	const fly = getFly(config);
	if (fly) {
		const middle = getFlyPlace(fly, 0.5);
		add("bend", middle.x, middle.y);
		add("target", fly.x, fly.y);
	} else if (getMove(config) !== "none") {
		const { angle, spread } = getDirection(config);
		const addTurned = (name, degrees, distance) => add(name, Math.cos(degrees * RADIANS) * distance * unit, Math.sin(degrees * RADIANS) * distance * unit);
		addTurned("spread", angle + spread / 2, SPREAD_DISTANCE);
		addTurned("direction", angle, DIRECTION_DISTANCE);
	}
	return handles;
};

// part: 0 is the start of the flight, 1 is its end
export const getFlyPlace = ({ x, y, bend }, part) => {
	const way = Math.max(1, Math.hypot(x, y));
	const height = 4 * bend * part * (1 - part);
	return { x: x * part - (y / way) * height, y: y * part + (x / way) * height };
};

export const moveHandle = (config, name, point, index) => {
	const dx = point.x - config.pos.x;
	const dy = point.y - config.pos.y;
	const { angle, spread } = getDirection(config);
	const pointAngle = Math.round(Math.atan2(dy, dx) / RADIANS);
	const data = getShapeData(config);
	const fly = getFly(config);
	if (name === "move") config.pos = { x: Math.round(point.x), y: Math.round(point.y) };
	if (name === "point") setLinePoint(data, index, { x: Math.round(dx), y: Math.round(dy) });
	if (name === "target") setFly(config, { ...fly, x: Math.round(dx), y: Math.round(dy) });
	if (name === "bend") setFly(config, { ...fly, bend: Math.round((fly.x * dy - fly.y * dx) / Math.max(1, Math.hypot(fly.x, fly.y))) });
	if (name === "direction") setDirection(config, { angle: (pointAngle + 360) % 360, spread });
	if (name === "spread") {
		// the shorter way round between the two angles
		const away = Math.abs(((((pointAngle - angle) % 360) + 540) % 360) - 180);
		setDirection(config, { angle, spread: Math.round(away * 2) });
	}
	const distance = Math.round(Math.hypot(dx - (data?.x || 0), dy - (data?.y || 0)));
	if (name === "radius") Object.assign(data, { radius: distance, innerRadius: Math.min(data.innerRadius || 0, distance) });
	if (name === "innerRadius") data.innerRadius = Math.min(distance, data.radius);
	if (name === "size") setRectSize(data, Math.round(Math.abs(dx - data.x - data.w / 2) * 2), Math.round(Math.abs(dy - data.y - data.h / 2) * 2));
};

// ---- the games' format

// The games keep emitters in the format from before "behaviors" (EmitterConfigV1 with start / end, EmitterConfigV2 with lists)
// and pass them to upgradeConfig together with the images. "lost" names what that format can not hold.
export const toGameConfig = (config) => {
	const get = (type) => findBehavior(config, [type])?.config;
	const one = (value) => ({ list: [{ value, time: 0 }] });
	const getPart = (min, max) => (max ? round(min / max, 4) : 1);
	const gravity = get("moveAcceleration");
	const path = get("movePath");
	const move = get("moveSpeed") || path;
	const steady = get("moveSpeedStatic") || (gravity && { min: gravity.minStart, max: gravity.maxStart });
	const spin = get("rotation");
	const size = get("scale");
	const fixedSize = get("scaleStatic");
	const lists = {
		alpha: get("alpha")?.alpha || (get("alphaStatic") && one(get("alphaStatic").alpha)),
		scale: size?.scale || (fixedSize && one(fixedSize.max)),
		color: get("color")?.color || (get("colorStatic") && one(get("colorStatic").color)),
		speed: move?.speed || (steady && one(steady.max))
	};
	const multipliers = {
		scale: { minimumScaleMultiplier: size ? size.minMult ?? 1 : fixedSize && getPart(fixedSize.min, fixedSize.max) },
		speed: { minimumSpeedMultiplier: move ? move.minMult ?? 1 : steady && getPart(steady.min, steady.max) }
	};
	for (const [key, value] of Object.entries(lists)) if (value?.list && isFlatList(value.list)) lists[key] = one(value.list[0].value);
	const isSimple = Object.values(lists).every((value) => !value || (!value.ease && !value.isStepped && value.list?.length <= 2 && (value.list[1]?.time ?? 1) === 1));

	const game = {};
	for (const [key, value] of Object.entries(lists)) {
		if (!value) continue;
		if (isSimple) game[key] = { start: value.list[0].value, end: value.list[value.list.length - 1].value, ...multipliers[key] };
		else Object.assign(game, { [key]: value }, multipliers[key]);
	}
	const { angle, spread } = getDirection(config);
	Object.assign(game, {
		acceleration: gravity?.accel,
		maxSpeed: gravity?.maxSpeed,
		extraData: path && { path: path.path },
		startRotation: { min: round(angle - spread / 2), max: round(angle + spread / 2) },
		rotationSpeed: spin && { min: spin.minSpeed || 0, max: spin.maxSpeed || 0 },
		rotationAcceleration: spin?.accel || undefined,
		noRotation: !!get("noRotation"),
		lifetime: config.lifetime,
		ease: config.ease,
		blendMode: get("blendMode")?.blendMode || "normal",
		frequency: config.frequency,
		particlesPerWave: config.particlesPerWave,
		spawnChance: config.spawnChance,
		emitterLifetime: config.emitterLifetime ?? -1,
		maxParticles: config.maxParticles,
		addAtBack: !!config.addAtBack,
		orderedArt: !!get("textureOrdered") || undefined,
		pos: config.pos
	});

	const lost = [];
	const shape = getShape(config);
	const data = getShapeData(config);
	if (shape === "point") game.spawnType = "point";
	if (shape === "burst") {
		Object.assign(game, { spawnType: "burst", particleSpacing: data.spacing, angleStart: data.start || 0 });
		if (data.distance) lost.push("the distance of the even circle");
	}
	if (shape === "torus") {
		const circle = { x: data.x || 0, y: data.y || 0, r: data.radius };
		Object.assign(game, data.affectRotation ? { spawnType: "ring", spawnCircle: { ...circle, minR: data.innerRadius || 0 } } : { spawnType: "circle", spawnCircle: circle });
		if (data.innerRadius && !data.affectRotation) lost.push("the inner radius (only together with \"Fly out from the centre\")");
	}
	if (shape === "rect") Object.assign(game, { spawnType: "rect", spawnRect: data });
	if (shape === "polygonalChain") Object.assign(game, { spawnType: "polygonalChain", spawnPolygon: data });
	if (get("noRotation")?.rotation) lost.push("the fixed angle of the images");
	if (gravity && !!gravity.rotate === game.noRotation) lost.push("how the images turn under gravity");
	const known = [...SPAWN_TYPES, ...TEXTURE_TYPES, ...MOVE_TYPES, ...DIRECTION_TYPES, "noRotation", "blendMode", ...["alpha", "scale", "color"].flatMap((key) => [key, `${key}Static`])];
	for (const { type } of config.behaviors) if (!known.includes(type)) lost.push(type);

	return {
		format: isSimple ? "EmitterConfigV1" : "EmitterConfigV2",
		game: Object.fromEntries(Object.entries(game).filter(([, value]) => value !== undefined)),
		// what the games give to upgradeConfig next to the config
		art: get("animatedRandom")?.anims || get("animatedSingle")?.anim || get("textureSingle")?.texture || findBehavior(config, TEXTURE_TYPES)?.config.textures,
		lost
	};
};
