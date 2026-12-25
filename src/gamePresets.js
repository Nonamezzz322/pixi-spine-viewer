import { COIN_FRAMES, GEM_IMAGES } from "./particlePresets.js";

// Emitters of our games with their own numbers, landscape values. The art of the games is not here:
// all coins are the base-slot ones and the gems are drawn by us. "note" says where an effect is from.
const COIN_RAIN = {
	alpha: { start: 1, end: 1 },
	scale: { start: 0.5, end: 2.5, minimumScaleMultiplier: 1 },
	color: { start: "#ffffff", end: "#ffffff" },
	speed: { start: 3500, end: 0, minimumSpeedMultiplier: 0.8 },
	startRotation: { min: 250, max: 290 },
	rotationSpeed: { min: 100, max: 360 },
	lifetime: { min: 2, max: 3 },
	pos: { x: 0, y: 200 },
	noRotation: false,
	maxSpeed: 0,
	blendMode: "normal",
	emitterLifetime: -1,
	maxParticles: 1500,
	addAtBack: false,
	spawnType: "point"
};
const getRain = (gravity, frequency, changes) => ({ ...COIN_RAIN, acceleration: { x: 0, y: gravity }, frequency, ...changes });

// coin rain presets of base-slot (packages/base-slot/src/features/coin-emitter)
export const EMITTER_PRESETS = [
	{ name: "Coins low", config: getRain(5000, 0.005) },
	{ name: "Coins middle", config: getRain(4300, 0.0044) },
	{ name: "Coins high", config: getRain(4050, 0.026) },
	{ name: "Coins highest", config: getRain(3800, 0.0024) }
];

// a game has one emitter for every gem color; here one emitter gives all colors, so its waves are as many times closer
const getOlderGamePresets = (name, note, changes) => [
	{ name: `${name}: big coins`, note, images: COIN_FRAMES, config: getRain(5000, 0.03, changes) },
	{ name: `${name}: mega coins`, note, images: COIN_FRAMES, config: getRain(4300, 0.035, changes) },
	{ name: `${name}: mega gems`, note, images: ["gem_white", "gem_blue"], config: getRain(4300, 0.2 / 2, changes) },
	{ name: `${name}: epic coins`, note, images: COIN_FRAMES, config: getRain(3800, 0.018, changes) },
	{ name: `${name}: epic gems`, note, images: GEM_IMAGES, config: getRain(3800, 0.3 / 4, changes) }
];

const PIGEON_NOTE = "Pigeon King, 3 Eagles of Freedom, 3 Patrick's Pots, 5 Grand Crowns, Rhino Express";

// coins fly out of the pots at the player
const POTS_NOTE = "4 Pots of Luck";
const getPotsPreset = (level, particlesPerWave) => ({
	name: `Pots: ${level}`,
	note: POTS_NOTE,
	images: COIN_FRAMES,
	config: {
		alpha: { list: [{ time: 0, value: 0 }, { time: 0.12, value: 1 }, { time: 0.7, value: 1 }, { time: 1, value: 0 }] },
		scale: { list: [{ time: 0, value: 0.45 }, { time: 0.5, value: 1 }, { time: 0.8, value: 1.4 }, { time: 1, value: 2.5 }] },
		minimumScaleMultiplier: 0.5,
		speed: { list: [{ time: 0, value: 700 }, { time: 0.6, value: 1800 }, { time: 1, value: 3800 }] },
		minimumSpeedMultiplier: 0.5,
		startRotation: { min: 0, max: 360 },
		rotationSpeed: { min: 60, max: 240 },
		lifetime: { min: 1.2, max: 2.2 },
		pos: { x: 0, y: 0 },
		noRotation: false,
		blendMode: "normal",
		frequency: 0.035,
		particlesPerWave,
		emitterLifetime: -1,
		maxParticles: 2500,
		addAtBack: true,
		spawnType: "circle",
		spawnCircle: { x: 0, y: 0, r: 120 }
	}
});
const getPotsFlipPreset = (level, particlesPerWave) => {
	const { config, ...preset } = getPotsPreset(`${level} flip`, particlesPerWave);
	return { ...preset, images: { framerate: 32, loop: true, textures: COIN_FRAMES }, config: { ...config, rotationSpeed: { min: 20, max: 60 } } };
};

const ARES_NOTE = "Victory of Ares 1000";
const ARES = { ...COIN_RAIN, rotationSpeed: { min: -220, max: 220 }, noRotation: true, pos: { x: 0, y: 0 } };
const getAresHit = (level, speed, frequency) => ({
	name: `Ares: hit ${level}`,
	note: ARES_NOTE,
	images: COIN_FRAMES,
	config: {
		...ARES,
		scale: { start: 0.8, end: 2.4, minimumScaleMultiplier: 0.8 },
		speed: { start: speed, end: 0, minimumSpeedMultiplier: 0.3 },
		acceleration: { x: 0, y: 2500 },
		startRotation: { min: 0, max: 360 },
		lifetime: { min: 1.6, max: 2.2 },
		emitterLifetime: 0.12,
		frequency
	}
});
const getAresStream = (level, speed, frequency) => ({
	name: `Ares: stream ${level}`,
	note: ARES_NOTE,
	images: COIN_FRAMES,
	config: {
		...ARES,
		scale: { start: 0.6, end: 2.6, minimumScaleMultiplier: 0.8 },
		speed: { start: speed, end: 0, minimumSpeedMultiplier: 0.55 },
		acceleration: { x: 0, y: 2700 },
		startRotation: { min: 205, max: 335 },
		lifetime: { min: 2.2, max: 2.5 },
		frequency
	}
});
const ARES_OUTRO = { ...ARES, acceleration: { x: 0, y: 3000 }, startRotation: { min: 205, max: 335 }, lifetime: { min: 1.8, max: 2.4 } };

export const GAME_GROUP = {
	name: "From our games",
	presets: [
		...EMITTER_PRESETS.map((preset) => ({ ...preset, note: "Coin rain of base-slot; also 3 Power Sevens, Diamond Glow, Solar Strike", images: COIN_FRAMES })),
		...getOlderGamePresets("Hold", "Big, mega and epic win of the 3x3 and 3x5 Hold the Spin games and other older games (42 games)"),
		...getOlderGamePresets("Pouches", "Fortune Pouches", { speed: { start: 3000, end: 0, minimumSpeedMultiplier: 0.8 } }),
		{ name: "Pigeon: middle", note: PIGEON_NOTE, images: COIN_FRAMES, config: getRain(4300, 0.006) },
		{ name: "Pigeon: highest", note: PIGEON_NOTE, images: COIN_FRAMES, config: getRain(3800, 0.003) },
		{ name: "Pigeon: few middle", note: PIGEON_NOTE, images: COIN_FRAMES, config: getRain(4300, 0.033) },
		{ name: "Pigeon: few highest", note: PIGEON_NOTE, images: COIN_FRAMES, config: getRain(3800, 0.05) },
		...EMITTER_PRESETS.map(({ name, config }) => ({ name: name.replace("Coins", "Piggy:"), note: "3 Piggy Vaults Heist: the coins spin instead of turning along their way", images: COIN_FRAMES, config: { ...config, noRotation: true } })),
		getPotsPreset("low", 4),
		getPotsPreset("middle", 5),
		getPotsPreset("high", 6),
		getPotsFlipPreset("low", 2),
		getPotsFlipPreset("middle", 3),
		getPotsFlipPreset("high", 4),
		getAresHit("low", 3400, 0.00208),
		getAresHit("middle", 4000, 0.00146),
		getAresHit("high", 4600, 0.00104),
		getAresStream("low", 2015, 0.01917),
		getAresStream("middle", 2210, 0.01604),
		getAresStream("high", 2405, 0.01292),
		{
			name: "Ares: outro",
			note: ARES_NOTE,
			images: COIN_FRAMES,
			config: { ...ARES_OUTRO, scale: { start: 0.4, end: 2.2, minimumScaleMultiplier: 0.8 }, speed: { start: 2100, end: 0, minimumSpeedMultiplier: 0.45 }, frequency: 0.00917 }
		},
		{
			name: "Ares: outro hit",
			note: ARES_NOTE,
			images: COIN_FRAMES,
			config: { ...ARES_OUTRO, scale: { start: 0.8, end: 2.4, minimumScaleMultiplier: 0.8 }, speed: { start: 4200, end: 0, minimumSpeedMultiplier: 0.35 }, emitterLifetime: 0.12, frequency: 0.00167 }
		}
	]
};
