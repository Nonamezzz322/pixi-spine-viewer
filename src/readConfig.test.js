import { test } from "node:test";
import assert from "node:assert/strict";
import { getEmitterConfig } from "./gameConfig.js";
import { GAME_GROUP } from "./gamePresets.js";
import { parseConfig } from "./particles.js";
import { PRESET_GROUPS } from "./particlePresets.js";
import { readEmitters, toEmitterName } from "./readConfig.js";

const sort = (config) => ({ ...config, behaviors: config.behaviors.toSorted((a, b) => a.type.localeCompare(b.type)) });

test("what \"Copy for game\" gives can be pasted back, every preset with its images and start time", () => {
	const all = [...PRESET_GROUPS, GAME_GROUP].flatMap((group) => group.presets).map(({ name, images, config }) => ({ name, config: parseConfig(config, images) }));
	const text = all.map(({ name, config }, i) => getEmitterConfig(name, config, i ? 0.25 : 0)).join("\n\n");
	const read = readEmitters(text);
	assert.equal(read.length, all.length);
	read.forEach(({ config, images, delay }, i) => {
		assert.deepEqual(sort(parseConfig(config, images)), sort(all[i].config), all[i].name);
		assert.equal(delay, i ? 0.25 : undefined);
	});
});

test("the code of a game is read: types, comments, other constants and arithmetic", () => {
	const text = `
		import type { EmitterConfigV1 } from '@pixi/particle-emitter';
		const LIFE = { min: 2, max: 3 } as const; // for all
		const base: Partial<EmitterConfigV1> = {
			lifetime: LIFE, /* "quoted" */ 'speed': { start: 3_500, end: -.5 }, frequency: 1 / 4 + 0.5,
		};
		export const coinHighestConfig: EmitterConfigV1 = { ...base, maxParticles: LIFE.max * (2 + 1), pos: { x: 0, y: -200 }, list: [1, ...[2, 3]], };
		const broken = createConfig(1);
		const emitters = { big: { coin: { config: coinHighestConfig, textureName: "coin" }, ruby: { config: { ...base, frequency: 1 }, textureName: "ruby" } } } satisfies Record<string, unknown>;
	`;
	const read = readEmitters(text);
	assert.deepEqual(read.map(({ name }) => name), ["Base", "Coin highest", "Ruby"]);
	assert.deepEqual(read[1].config, { lifetime: { min: 2, max: 3 }, speed: { start: 3500, end: -0.5 }, frequency: 0.75, maxParticles: 9, pos: { x: 0, y: -200 }, list: [1, 2, 3] });
});

test("JSON and one object without a constant are read, the rest is named", () => {
	assert.equal(readEmitters("{\"lifetime\":{\"min\":1,\"max\":2},\"frequency\":0.1}")[0].name, "Emitter");
	assert.equal(readEmitters("config: { lifetime: { min: 1, max: 2 }, frequency: 0.1 },")[0].config.frequency, 0.1);
	assert.throws(() => readEmitters("const a = { lifetime: LIFE, frequency: 1 };"), /LIFE is not in this text/);
	assert.throws(() => readEmitters("hello"), /no emitter config/);
	assert.throws(() => readEmitters("const a = { x: 1 };"), /no emitter config/);
	assert.deepEqual(["COIN_LITTLE_EMITTER_CONFIG", "coinLittleConfig", "config"].map(toEmitterName), ["Coin little", "Coin little", "Emitter"]);
});
