import { findBehavior, getEmitMode, getFly, getNeededCount, getRate, getShape, getShapeData, multiplySize, setFly, setRate, toRgb } from "./particles.js";

// Changes of the whole effect at once: 1 (or 0 for the hue) leaves it as it is.
export const NO_CHANGE = { count: 1, size: 1, speed: 1, life: 1, hue: 0 };

const round = (value, digits = 3) => Number(value.toFixed(digits));

const multiply = (part, keys, factor) => {
	for (const key of keys) if (typeof part?.[key] === "number") part[key] = round(part[key] * factor);
};

const multiplySpeed = (config, factor, gravityFactor) => {
	const move = findBehavior(config, ["moveSpeed", "moveSpeedStatic", "moveAcceleration", "movePath"])?.config;
	for (const node of move?.speed?.list || []) node.value = round(node.value * factor);
	multiply(move, ["min", "max", "minStart", "maxStart", "maxSpeed"], factor);
	multiply(move?.accel, ["x", "y"], gravityFactor);
};

const changeCount = (config, factor) => {
	if (getEmitMode(config) !== "once") {
		setRate(config, getRate(config) * factor);
		return;
	}
	const count = config.particlesPerWave || 1;
	config.particlesPerWave = Math.max(1, Math.round(count * factor));
	// the circle stays even and closed
	if (getShape(config) === "burst") getShapeData(config).spacing = round((getShapeData(config).spacing * count) / config.particlesPerWave);
};

// everything that is a distance; the time stays the same
const changeSize = (config, factor) => {
	const fly = getFly(config);
	const data = getShapeData(config);
	multiply(config.pos, ["x", "y"], factor);
	for (const part of [data].flat(2)) multiply(part, ["x", "y", "w", "h", "radius", "innerRadius", "distance"], factor);
	multiplySize(config, factor);
	multiplySpeed(config, factor, factor);
	if (fly) setFly(config, { ...fly, x: fly.x * factor, y: fly.y * factor, bend: fly.bend * factor });
	else {
		const path = findBehavior(config, ["movePath"])?.config;
		if (path) path.path = `${factor.toFixed(4)}*(${path.path.replace(/\bx\b/g, `(x/${factor.toFixed(4)})`)})`;
	}
};

// the same picture, only the time goes faster
const changeSpeed = (config, factor) => {
	const spin = findBehavior(config, ["rotation"])?.config;
	const animation = findBehavior(config, ["animatedSingle"])?.config.anim;
	config.lifetime = { min: round(config.lifetime.min / factor), max: round(config.lifetime.max / factor) };
	config.frequency = round(config.frequency / factor, 6);
	if (config.emitterLifetime > 0) config.emitterLifetime = round(config.emitterLifetime / factor, 6);
	multiplySpeed(config, factor, factor * factor);
	multiply(spin, ["minSpeed", "maxSpeed"], factor);
	multiply(spin, ["accel"], factor * factor);
	if (animation?.framerate > 0) animation.framerate = round(animation.framerate * factor);
};

const changeLife = (config, factor) => {
	const fly = getFly(config);
	config.lifetime = { min: round(config.lifetime.min * factor), max: round(config.lifetime.max * factor) };
	if (fly) setFly(config, fly);
};

// the matrix of the CSS hue-rotate filter: white, grey and black stay as they are
const turnHue = (color, degrees) => {
	const angle = (degrees * Math.PI) / 180;
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const [r, g, b] = toRgb(String(color));
	const parts = [
		(0.213 + cos * 0.787 - sin * 0.213) * r + (0.715 - cos * 0.715 - sin * 0.715) * g + (0.072 - cos * 0.072 + sin * 0.928) * b,
		(0.213 - cos * 0.213 + sin * 0.143) * r + (0.715 + cos * 0.285 + sin * 0.14) * g + (0.072 - cos * 0.072 - sin * 0.283) * b,
		(0.213 - cos * 0.213 - sin * 0.787) * r + (0.715 - cos * 0.715 + sin * 0.715) * g + (0.072 + cos * 0.928 + sin * 0.072) * b
	];
	return `#${parts.map((part) => Math.min(255, Math.max(0, Math.round(part))).toString(16).padStart(2, "0")).join("")}`;
};

const changeHue = (config, degrees) => {
	for (const node of findBehavior(config, ["color"])?.config.color.list || []) node.value = turnHue(node.value, degrees);
	const fixed = findBehavior(config, ["colorStatic"])?.config;
	if (fixed) fixed.color = turnHue(fixed.color, degrees);
};

// emitters: [{ config, delay, ... }], the given ones are not changed
export const changeWhole = (emitters, changes) => emitters.map((item) => {
	const { count, size, speed, life, hue } = { ...NO_CHANGE, ...changes };
	const config = structuredClone(item.config);
	const hadRoom = getNeededCount(config) <= config.maxParticles;
	if (count !== 1) changeCount(config, count);
	if (size !== 1) changeSize(config, size);
	if (speed !== 1) changeSpeed(config, speed);
	if (life !== 1) changeLife(config, life);
	if (hue !== 0) changeHue(config, hue);
	// the limit must not cut what it did not cut before
	const needed = getNeededCount(config);
	if (hadRoom && needed > config.maxParticles) config.maxParticles = Math.ceil(needed * 1.1);
	return { ...item, config, ...(item.delay ? { delay: round(item.delay / speed) } : {}) };
});
