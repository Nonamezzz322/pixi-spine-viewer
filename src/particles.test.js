import { test } from "node:test";
import assert from "node:assert/strict";
import { upgradeConfig } from "@pixi/particle-emitter";
import { Container } from "@pixi/display";
import { Texture } from "@pixi/core";
import { PreviewEmitter } from "./PreviewEmitter.js";
import { getMotionPlace } from "./motion.js";
import { GAME_GROUP } from "./gamePresets.js";
import { PRESET_GROUPS } from "./particlePresets.js";
import { getEmitterConfig } from "./gameConfig.js";
import {
	addTextures, createEmitterConfig, createList, deleteLinePoint, findBehavior, fixLists, getDirection, getEmissionProblem, getEmitMode, getFly, getHandles, getLine, getListValue, getRate, getShape, getShapeData,
	getTextureNames, getTurn, isLineClosed, keepFly, moveHandle, multiplySize, parseConfig, setConfigTextures, setCurveUse, setDirection, setEmitMode, setFixedValue, setFly, setLineClosed, setMove, setRate,
	setShape, setTextures, setTurn, takePart, toGameConfig
} from "./particles.js";

const clean = (value) => JSON.parse(JSON.stringify(value));
const toConfig = (game, art) => parseConfig(JSON.stringify(game), art);
// behaviors do not depend on their order in the list
const sortBehaviors = (config) => ({ ...config, behaviors: config.behaviors.toSorted((a, b) => a.type.localeCompare(b.type)) });
const play = (config, time, seed = 1) => new PreviewEmitter(new Container(), setConfigTextures(config, () => Texture.EMPTY), time, seed);
const getParticles = (emitter) => emitter._parent.children.map(({ x, y, alpha, scale }) => [x, y, alpha, scale.x].map((value) => Math.round(value * 100) / 100));

const PRESETS = [...PRESET_GROUPS, GAME_GROUP].flatMap((group) => group.presets);

test("every preset survives the way to the games' format and back", () => {
	for (const { name, images, config } of PRESETS) {
		const start = toConfig(config, images);
		const { game, art, lost } = toGameConfig(start);
		assert.deepEqual(lost, [], name);
		assert.deepEqual(clean(sortBehaviors(toConfig(game, art))), clean(sortBehaviors(start)), name);
	}
});

test("every preset has its own name, gives particles and fits into its limit", () => {
	assert.equal(new Set(PRESETS.map(({ name }) => name)).size, PRESETS.length);
	for (const { name, images, config } of PRESETS) {
		const start = toConfig(config, images);
		assert.equal(getEmissionProblem(start), "", name);
		assert.ok(play(start, start.lifetime.min * 0.8).particleCount > 0, name);
	}
});

test("a moving emitter leaves its particles on the way, also when it is played again", () => {
	const way = { type: "circle", size: 200, time: 2 };
	const config = createEmitterConfig();
	setMove(config, "none");
	const playMoving = (time) => new PreviewEmitter(new Container(), setConfigTextures(config, () => Texture.EMPTY), time, 1, (moment) => getMotionPlace(way, moment));
	const playing = playMoving(0);
	for (let i = 0; i < 330; i++) playing.update(1 / 60);
	const [a, b] = [playing, playMoving(playing.time)].map((emitter) => getParticles(emitter).sort((p, q) => p[2] - q[2]));
	assert.equal(a.length, b.length);
	assert.ok(new Set(a.map(([x]) => Math.round(x))).size > 20, "the particles are not in one place");
	a.forEach(([x, y], i) => {
		assert.ok(Math.abs(Math.hypot(x, y) - 100) < 1, "every particle is on the circle");
		assert.ok(Math.hypot(x - b[i][0], y - b[i][1]) < 1, "the trail is the same");
	});
});

test("the mouse way goes through the places where the mouse was", () => {
	const points = [{ time: 1, x: 0, y: 0 }, { time: 2, x: 100, y: 50 }];
	const at = (time) => getMotionPlace({ type: "mouse" }, time, points);
	assert.deepEqual([at(0), at(1.5), at(9)], [{ x: 0, y: 0 }, { x: 50, y: 25 }, { x: 100, y: 50 }]);
	assert.deepEqual(getMotionPlace({ type: "mouse" }, 1, []), { x: 0, y: 0 });
});

test("what the form can set survives the way to the games' format and back", () => {
	const changes = {
		gravity: (c) => setMove(c, "moveAcceleration"),
		"gravity and spin": (c) => { setMove(c, "moveAcceleration"); setTurn(c, "spin"); },
		"gravity, upright": (c) => { setTurn(c, "upright"); setMove(c, "moveAcceleration"); },
		"gravity, then speed with spin": (c) => { setMove(c, "moveAcceleration"); setTurn(c, "spin"); setMove(c, "moveSpeedStatic"); },
		rectangle: (c) => setShape(c, "rect"),
		circle: (c) => setShape(c, "torus"),
		"even circle": (c) => setShape(c, "burst"),
		"closed line": (c) => setShape(c, "polygonalChain"),
		"flight to a point": (c) => setMove(c, "fly"),
		"flight with an even speed": (c) => { setMove(c, "fly"); setFly(c, { x: -300, y: 40, bend: 0, speedUp: 0 }); setTurn(c, "upright"); },
		"one size": (c) => { setCurveUse(c, "scale", false); setFixedValue(c, "scale", { min: 0.5, max: 2 }); },
		"one color": (c) => setCurveUse(c, "color", false),
		"one alpha": (c) => { setCurveUse(c, "alpha", false); setFixedValue(c, "alpha", 0.5); },
		animation: (c) => setTextures(c, ["a", "b"], "animation"),
		"images in order": (c) => setTextures(c, ["a", "b"], "order"),
		"one burst": (c) => setEmitMode(c, "once")
	};
	for (const [name, change] of Object.entries(changes)) {
		const config = createEmitterConfig();
		change(config);
		const { game, art, lost } = toGameConfig(config);
		assert.deepEqual(lost, [], name);
		assert.deepEqual(clean(sortBehaviors(toConfig(game, art))), clean(sortBehaviors(config)), name);
	}
});

test("two-point lists give start / end, longer ones give lists, and lost settings are named", () => {
	const config = createEmitterConfig();
	assert.equal(toGameConfig(config).format, "EmitterConfigV1");
	assert.deepEqual(toGameConfig(config).game.speed, { start: 200, end: 50, minimumSpeedMultiplier: 1 });
	findBehavior(config, ["alpha"]).config.alpha.list.splice(1, 0, { value: 0.5, time: 0.3 });
	const { format, game } = toGameConfig(config);
	assert.equal(format, "EmitterConfigV2");
	assert.equal(game.minimumSpeedMultiplier, 1);
	assert.equal(game.alpha.list.length, 3);
	setShape(config, "torus");
	getShapeData(config).innerRadius = 40;
	assert.equal(toGameConfig(config).lost.length, 1);
	assert.match(getEmitterConfig("Big win 2", config), /^\/\/ NOT kept.*\n\/\/ images for upgradeConfig: 'particle'\nconst BIG_WIN_2_EMITTER_CONFIG: EmitterConfigV2 = \{\n/);
	assert.match(getEmitterConfig("Fire", config), /\n {8}list: \[\{ time: 0, value: '#ffdd55' \}, \{ time: 1, value: '#ff4400' \}\],\n/);
	assert.match(getEmitterConfig("Вогонь", config), /\nconst EMITTER_CONFIG: /);
});

test("a flat or unfinished list does not break the emitter", () => {
	const config = createEmitterConfig();
	findBehavior(config, ["alpha"]).config.alpha = createList(1, 1);
	findBehavior(config, ["scale"]).config.scale = { list: [{ value: 1, time: 0 }, { value: 2, time: 0.4 }, { value: 3, time: 0.8 }] };
	assert.ok(play(config, 1.5).particleCount > 0);
	assert.equal(findBehavior(config, ["alpha"]).config.alpha.list.length, 2, "the given config is not changed");
	assert.equal(findBehavior(fixLists(config), ["scale"]).config.scale.list.at(-1).time, 1);
});

test("a replayed emitter has the same particles as the one that was playing", () => {
	for (const time of [0.7, 7.3, 60]) {
		const config = createEmitterConfig();
		const playing = play(config, 0);
		for (let i = 0; i < Math.round(time * 60); i++) playing.update(1 / 60);
		const replayed = play(config, playing.time);
		const [a, b] = [playing, replayed].map((emitter) => getParticles(emitter).sort((p, q) => p[0] - q[0]));
		assert.equal(a.length, b.length);
		// steps of the replay do not start at the same moments, so a place may differ by a few pixels
		a.forEach((particle, i) => particle.forEach((value, j) => assert.ok(Math.abs(value - b[i][j]) < 4, `${time} s: ${value} and ${b[i][j]}`)));
	}
});

test("a change keeps the other values of the particles, another seed does not", () => {
	const { random } = Math;
	const config = createEmitterConfig();
	const before = getParticles(play(config, 5));
	findBehavior(config, ["scale"]).config.scale.list[1].value = 3;
	const after = getParticles(play(config, 5));
	assert.deepEqual(after.map(([x, y]) => [x, y]), before.map(([x, y]) => [x, y]));
	assert.notDeepEqual(after.map((particle) => particle[3]), before.map((particle) => particle[3]));
	assert.notDeepEqual(getParticles(play(config, 5, 2)), after);
	assert.equal(Math.random, random, "Math.random is given back");
});

test("emission modes: one burst is one wave, a timed one ends, an endless one goes on", () => {
	const config = createEmitterConfig();
	setEmitMode(config, "once");
	assert.equal(getEmitMode(config), "once");
	assert.equal(play(config, 0.05).particleCount, 30);
	assert.equal(play(config, 0.4).particleCount, 30);
	assert.equal(play(config, 2).particleCount, 0);
	setEmitMode(config, "time");
	assert.equal(getEmitMode(config), "time");
	assert.equal(Math.round(getRate(config)), 30);
	assert.ok(play(config, 0.9).particleCount > 5);
	assert.equal(play(config, 3).particleCount, 0);
	setEmitMode(config, "endless");
	assert.ok(play(config, 100).particleCount > 5);
	setRate(config, 2000);
	assert.match(getEmissionProblem(config), /about 2000 particles/);
});

test("too short a time is reported, because the library gives nothing then", () => {
	const config = { ...createEmitterConfig(), frequency: 1, emitterLifetime: 1 };
	assert.equal(play(config, 0.5).particleCount, 0);
	assert.match(getEmissionProblem(config), /Nothing comes out/);
});

test("handles are put back where they are dragged", () => {
	const config = createEmitterConfig();
	setShape(config, "rect");
	setDirection(config, { angle: 270, spread: 40 });
	const find = (name) => getHandles(config, 1).find((handle) => handle.name === name);
	moveHandle(config, "move", { x: 50, y: -20 });
	assert.deepEqual(find("move"), { name: "move", x: 50, y: -20 });
	moveHandle(config, "size", { x: 50 + 150, y: -20 + 30 });
	assert.deepEqual(getShapeData(config), { x: -150, y: -30, w: 300, h: 60 });
	moveHandle(config, "direction", { x: 50, y: 80 });
	assert.deepEqual(getDirection(config), { angle: 90, spread: 40 });
	moveHandle(config, "spread", { x: 50 + 60, y: -20 });
	assert.deepEqual(getDirection(config), { angle: 90, spread: 180 });
	setShape(config, "torus");
	moveHandle(config, "radius", { x: 50 + 30, y: -20 + 40 });
	assert.equal(getShapeData(config).radius, 50);
	assert.equal(getShape(config), "torus");
});

test("the turn of the images follows the movement", () => {
	const config = createEmitterConfig();
	setTurn(config, "spin");
	setMove(config, "moveAcceleration");
	assert.equal(getTurn(config), "spin");
	assert.equal(findBehavior(config, ["moveAcceleration"]).config.rotate, false);
	setTurn(config, "along");
	assert.equal(getTurn(config), "along");
	assert.equal(findBehavior(config, ["noRotation"]), undefined);
	// the base-slot coins: gravity turns the images, the spin in the config does nothing
	const coins = toConfig({ lifetime: { min: 2, max: 3 }, frequency: 0.005, speed: { start: 3500, end: 0 }, acceleration: { x: 0, y: 5000 }, rotationSpeed: { min: 100, max: 360 } }, ["a", "b"]);
	assert.equal(getTurn(coins), "along");
});

test("values between points, for numbers and colors", () => {
	assert.equal(getListValue(createList(0, 10).list, 0.25), 2.5);
	assert.equal(getListValue(createList("#000000", "ffffff").list, 0.5), "#808080");
	assert.equal(getListValue(createList(1, 0).list, 0), 1);
});

test("own images replace the built-in one, then add up; the size on the screen can be kept", () => {
	const config = createEmitterConfig();
	addTextures(config, ["a.png"], ["particle"]);
	assert.deepEqual(getTextureNames(config), ["a.png"]);
	addTextures(config, ["b.png", "a.png"], ["particle"]);
	assert.deepEqual(getTextureNames(config), ["a.png", "b.png"]);
	assert.equal(findBehavior(config, ["textureRandom"]).config.textures.length, 2);
	multiplySize(config, 0.25);
	assert.deepEqual(findBehavior(config, ["scale"]).config.scale.list.map((node) => node.value), [0.25, 0.075]);
});

test("configs of the old editor are read, other JSON is not", () => {
	const config = parseConfig(JSON.stringify({ alpha: { start: 1, end: 0 }, lifetime: { min: 1, max: 2 }, frequency: 0.1, autoUpdate: true, spawnType: "circle", spawnCircle: { x: 0, y: 0, r: 10 } }), ["particle"]);
	assert.equal(getShape(config), "torus");
	assert.deepEqual(config.pos, { x: 0, y: 0 });
	assert.equal("autoUpdate" in config, false);
	assert.throws(() => parseConfig("{\"frames\":{}}", ["particle"]), /not an emitter config/);
	assert.equal(upgradeConfig(config, []), config);
});

test("a flight ends in its point, through the bend, whatever the speed", () => {
	for (const speedUp of [-0.8, 0, 1]) {
		const config = createEmitterConfig();
		setMove(config, "fly");
		setFly(config, { x: -800, y: 600, bend: 200, speedUp });
		assert.deepEqual(getFly(config), { x: -800, y: 600, bend: 200, speedUp });
		keepFly(config, (c) => { c.lifetime = { min: 1, max: 2 }; });
		assert.deepEqual(config.lifetime, { min: 2, max: 2 });
		// the first particle comes out at 0.02 s
		const [x, y] = getParticles(play(config, 2.019)).at(0);
		assert.ok(Math.hypot(x + 800, y - 600) < 30, `${speedUp}: ${x}, ${y}`);
		moveHandle(config, "target", { x: 500, y: 0 });
		moveHandle(config, "bend", { x: 250, y: -90 });
		assert.deepEqual(getFly(config), { x: 500, y: 0, bend: -90, speedUp });
		const find = (name) => getHandles(config, 1).find((handle) => handle.name === name);
		assert.deepEqual([find("bend"), find("target")].map((handle) => [Math.round(handle.x), Math.round(handle.y)]), [[250, -90], [500, 0]]);
	}
});

test("a closed line stays closed when its points are moved, deleted or it is opened", () => {
	const config = createEmitterConfig();
	setShape(config, "polygonalChain");
	assert.equal(getHandles(config, 1).filter(({ name }) => name === "point").length, 4);
	moveHandle(config, "point", { x: -50, y: -60 }, 0);
	const line = getLine(config);
	assert.deepEqual([line[0], line.at(-1)], [{ x: -50, y: -60 }, { x: -50, y: -60 }]);
	deleteLinePoint(line, 0);
	assert.ok(isLineClosed(line));
	assert.equal(line.length, 4);
	deleteLinePoint(line, 0);
	assert.equal(line.length, 4, "a closed line keeps three points");
	setLineClosed(line, false);
	assert.equal(line.length, 3);
	assert.ok(!isLineClosed(line));
});

test("a part taken from another emitter leaves the other parts as they are", () => {
	const from = createEmitterConfig();
	setMove(from, "fly");
	setTurn(from, "spin");
	setShape(from, "rect");
	const config = createEmitterConfig();
	config.lifetime = { min: 3, max: 4 };
	takePart(config, from, "movement");
	assert.deepEqual(getFly(config), getFly(from));
	assert.equal(getTurn(config), "spin");
	assert.equal(getShape(config), "point");
	takePart(config, from, "area");
	takePart(config, { ...from, frequency: 0.5 }, "emission");
	assert.equal(getShape(config), "rect");
	assert.equal(config.frequency, 0.5);
	assert.deepEqual(getFly(config), getFly(from));
});
