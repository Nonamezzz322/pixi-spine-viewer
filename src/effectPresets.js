import { GAME_GROUP } from "./gamePresets.js";
import { PRESET_GROUPS } from "./particlePresets.js";

const ALL = [...PRESET_GROUPS, GAME_GROUP].flatMap((group) => group.presets);

// a preset by its name, when it starts and where; the last part is drawn on top
const part = (name, delay = 0, pos) => {
	const preset = ALL.find((item) => item.name === name);
	return { ...preset, delay, config: pos ? { ...preset.config, pos } : preset.config };
};

// effects made of several emitters: "parts" in place of images and config
const EFFECTS = [
	{ name: "Grand explosion", parts: [part("Shockwave", 0.05), part("Explosion"), part("Gold explosion", 0.05), part("Flash")] },
	{ name: "Firework show", parts: [part("Firework", 0, { x: -420, y: -60 }), part("Big firework", 0.5, { x: 380, y: -200 }), part("Ring firework", 1.1, { x: 0, y: 0 })] },
	{ name: "Jackpot", parts: [part("Light burst"), part("Coin jackpot", 0.15), part("Confetti blast", 0.3), part("Flash")] },
	{ name: "Party", parts: [part("Confetti rain", 0.4), part("Confetti cannon"), part("Star burst", 0.2)] },
	{ name: "Gem treasure", parts: [part("Light rays"), part("Gem burst", 0.1), part("Coin burst"), part("Glitter", 0.3)] },
	{ name: "Campfire", parts: [part("Smoke", 0, { x: 0, y: -90 }), part("Embers", 0, { x: 0, y: 0 }), part("Fire")] },
	{ name: "Magic gate", parts: [part("Energy"), part("Portal"), part("Magic stars")] },
	{ name: "Ice storm", parts: [part("Fog"), part("Blizzard"), part("Snowflakes")] },
	{ name: "Thunderstorm", parts: [part("Rain on water", 0, { x: 0, y: 260 }), part("Rain"), part("Lightning", 0, { x: 0, y: -200 })] },
	{ name: "Lucky day", parts: [part("Clover rain"), part("Coin fountain"), part("Sparks", 0.2)] },
	{ name: "Mega win (Hold)", note: "Mega win of the Hold the Spin games: coins and gems together", parts: [part("Hold: mega coins"), part("Hold: mega gems")] },
	{ name: "Epic win (Hold)", note: "Epic win of the Hold the Spin games: coins and gems together", parts: [part("Hold: epic coins"), part("Hold: epic gems")] }
];

export const PRESET_LIST = [{ name: "Ready effects", presets: EFFECTS }, ...PRESET_GROUPS, GAME_GROUP];
