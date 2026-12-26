import { test } from "node:test";
import assert from "node:assert/strict";
import { Container } from "@pixi/display";
import { Texture } from "@pixi/core";
import { GAME_GROUP } from "./gamePresets.js";
import { PreviewEmitter } from "./PreviewEmitter.js";
import { createEmitterConfig, findBehavior, getEmissionProblem, getFly, getRate, parseConfig, setConfigTextures, setMove, toGameConfig } from "./particles.js";
import { PRESET_GROUPS } from "./particlePresets.js";
import { changeWhole } from "./wholeEffect.js";

const PRESETS = [...PRESET_GROUPS, GAME_GROUP].flatMap((group) => group.presets).map(({ name, images, config }) => ({ name, config: parseConfig(config, images) }));
const change = (config, changes) => changeWhole([{ config }], changes)[0].config;
const getPlaces = (config, time) => {
	const parent = new Container();
	new PreviewEmitter(parent, setConfigTextures(config, () => Texture.EMPTY), time, 1);
	return parent.children.map(({ x, y, scale }) => [x, y, scale.x]);
};

test("every preset can be made bigger, faster, longer and denser, and nothing is cut by its limit", () => {
	for (const { name, config } of PRESETS) {
		const changed = change(config, { count: 3, size: 0.5, speed: 2, life: 2, hue: 90 });
		assert.equal(getEmissionProblem(changed), "", name);
		assert.deepEqual(toGameConfig(changed).lost, [], name);
		assert.ok(getPlaces(changed, changed.lifetime.min * 0.8).length > 0, name);
		assert.deepEqual(change(config, {}), config, name);
	}
});

test("half the size gives the same picture two times smaller", () => {
	for (const { name, config } of PRESETS) {
		const time = config.lifetime.min * 0.7;
		const [before, after] = [getPlaces(config, time), getPlaces(change(config, { size: 0.5 }), time)];
		assert.equal(after.length, before.length, name);
		before.forEach((place, i) => place.forEach((value, j) => assert.ok(Math.abs(value / 2 - after[i][j]) < 1, `${name}: ${value} and ${after[i][j]}`)));
	}
});

test("a hue turn changes colors, but not white", () => {
	const config = createEmitterConfig();
	findBehavior(config, ["color"]).config.color.list = [{ value: "#ffffff", time: 0 }, { value: "#ff0000", time: 1 }];
	const [white, red] = findBehavior(change(config, { hue: 120 }), ["color"]).config.color.list.map(({ value }) => value);
	assert.equal(white, "#ffffff");
	assert.notEqual(red, "#ff0000");
});

test("a flight grows with the effect and lands in the same point when it takes longer", () => {
	const config = createEmitterConfig();
	setMove(config, "fly");
	const fly = getFly(config);
	assert.deepEqual(getFly(change(config, { life: 2, speed: 3 })), fly);
	assert.deepEqual(getFly(change(config, { size: 2 })), { ...fly, x: fly.x * 2, y: fly.y * 2, bend: fly.bend * 2 });
	assert.equal(Math.round(getRate(change(config, { count: 2 }))), Math.round(getRate(config) * 2));
});
