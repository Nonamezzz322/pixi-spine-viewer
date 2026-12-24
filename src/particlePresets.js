// Ready effects to start from, in the games' own format (EmitterConfigV2), so each of them can be copied into a game.
// The values are picked for the size of the built-in images. "motion" is for the effects that are trails.
const list = (...pairs) => ({ list: pairs.map(([time, value]) => ({ time, value })) });
const between = (min, max = min) => ({ min, max });
const circle = (r) => ({ spawnType: "circle", spawnCircle: { x: 0, y: 0, r } });
// particles leave a ring straight out from its centre, startRotation is added to that
const ring = (r, minR = r) => ({ spawnType: "ring", spawnCircle: { x: 0, y: 0, r, minR } });
const rect = (w, h) => ({ spawnType: "rect", spawnRect: { x: -w / 2, y: -h / 2, w, h } });

const ENDLESS = { emitterLifetime: -1, maxParticles: 500, addAtBack: false, noRotation: false, pos: { x: 0, y: 0 }, blendMode: "add", spawnType: "point" };
// one wave: the library counts the wave's own interval first, so the life must be a bit longer than it
const ONCE = { ...ENDLESS, frequency: 0.1, emitterLifetime: 0.15 };
const EVERY_SIDE = between(0, 360);

// the frames of the base-slot coin sheet
export const COIN_FRAMES = Array.from({ length: 30 }, (_, i) => `coin_${String(i).padStart(4, "0")}`);
const COIN_FLIP = { framerate: 30, loop: true, textures: COIN_FRAMES };
export const CONFETTI_IMAGES = ["confetti_0", "confetti_1", "confetti_2", "confetti_3", "confetti_4"];

const FIRE = {
	...ENDLESS,
	...circle(30),
	alpha: list([0, 0], [0.15, 0.8], [1, 0]),
	scale: list([0, 3], [1, 0.6]),
	minimumScaleMultiplier: 0.6,
	color: list([0, "#fff0a0"], [0.3, "#ff9a1f"], [0.7, "#e0300a"], [1, "#401008"]),
	speed: list([0, 320], [1, 140]),
	minimumSpeedMultiplier: 0.6,
	startRotation: between(260, 280),
	lifetime: between(0.5, 1.1),
	frequency: 0.008
};

const FIRE_PRESETS = [
	{ name: "Fire", images: "particle", config: FIRE },
	{ name: "Blue fire", images: "particle", config: { ...FIRE, color: list([0, "#e8ffff"], [0.3, "#4ac8ff"], [0.7, "#2050ff"], [1, "#100840"]) } },
	{
		name: "Smoke",
		images: "particle",
		config: {
			...ENDLESS,
			...circle(20),
			blendMode: "normal",
			alpha: list([0, 0], [0.2, 0.3], [1, 0]),
			scale: list([0, 2], [1, 8]),
			minimumScaleMultiplier: 0.6,
			color: list([0, "#d0d0d0"], [1, "#606060"]),
			speed: list([0, 140], [1, 50]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(255, 285),
			lifetime: between(2, 3.5),
			frequency: 0.04
		}
	},
	{
		name: "Embers",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(600, 20),
			alpha: list([0, 0], [0.1, 1], [0.5, 0.5], [0.7, 1], [1, 0]),
			scale: list([0, 0.5], [1, 0.1]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffe08a"], [0.4, "#ff7a1a"], [1, "#a01800"]),
			speed: list([0, 260], [1, 90]),
			minimumSpeedMultiplier: 0.4,
			startRotation: between(250, 290),
			lifetime: between(1.5, 3),
			frequency: 0.02
		}
	}
];

const MAGIC_PRESETS = [
	{
		name: "Magic stars",
		images: "star",
		config: {
			...ENDLESS,
			...circle(160),
			alpha: list([0, 1]),
			scale: list([0, 0], [0.3, 1], [1, 0]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffffff"], [0.5, "#ffd24a"], [1, "#ff7ad9"]),
			speed: list([0, 60], [1, 20]),
			minimumSpeedMultiplier: 0.5,
			startRotation: EVERY_SIDE,
			rotationSpeed: between(-120, 120),
			lifetime: between(0.8, 1.6),
			frequency: 0.02
		}
	},
	{
		name: "Gold dust",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(1000, 500),
			alpha: list([0, 0], [0.3, 0.9], [0.6, 0.4], [0.8, 0.9], [1, 0]),
			scale: list([0, 0.6]),
			minimumScaleMultiplier: 0.2,
			color: list([0, "#ffe9a8"], [1, "#ffb52e"]),
			speed: list([0, 40], [1, 15]),
			minimumSpeedMultiplier: 0.3,
			startRotation: EVERY_SIDE,
			lifetime: between(2, 4),
			frequency: 0.015
		}
	},
	{
		name: "Energy",
		images: "streak",
		config: {
			...ENDLESS,
			...ring(260, 180),
			alpha: list([0, 0], [0.4, 1], [1, 0.2]),
			scale: list([0, 1.4], [1, 0.3]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#3a6bff"], [0.6, "#7ae0ff"], [1, "#ffffff"]),
			speed: list([0, 120], [1, 480]),
			minimumSpeedMultiplier: 0.8,
			// back to the centre
			startRotation: between(180),
			lifetime: between(0.6, 0.8),
			frequency: 0.007
		}
	},
	{
		name: "Portal",
		images: "particle",
		config: {
			...ENDLESS,
			...ring(170, 150),
			alpha: list([0, 0], [0.2, 0.8], [1, 0]),
			scale: list([0, 1.6], [1, 0.4]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#e9a8ff"], [0.5, "#9a3dff"], [1, "#2a1aff"]),
			speed: list([0, 260], [1, 120]),
			minimumSpeedMultiplier: 0.7,
			// along the ring and a little inside
			startRotation: between(110, 120),
			lifetime: between(0.7, 1.3),
			frequency: 0.005
		}
	},
	{
		name: "Light rays",
		images: "streak",
		config: {
			...ENDLESS,
			...ring(150, 110),
			alpha: list([0, 0], [0.4, 0.45], [1, 0]),
			scale: list([0, 3.5], [1, 6]),
			minimumScaleMultiplier: 0.6,
			color: list([0, "#fff6d0"], [1, "#ffc23a"]),
			speed: list([0, 60]),
			minimumSpeedMultiplier: 0.3,
			startRotation: between(0),
			lifetime: between(1, 2),
			frequency: 0.03
		}
	},
	{
		name: "Hearts",
		images: "heart",
		config: {
			...ENDLESS,
			...rect(300, 40),
			blendMode: "normal",
			alpha: list([0, 0], [0.15, 1], [0.7, 1], [1, 0]),
			scale: list([0, 0.4], [0.3, 1.4], [1, 1]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ff8ab5"], [1, "#ff2e63"]),
			speed: list([0, 220], [1, 100]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(255, 285),
			noRotation: true,
			lifetime: between(1.5, 2.5),
			frequency: 0.08
		}
	}
];

const CONFETTI = { alpha: list([0, 1], [0.8, 1], [1, 0]), scale: list([0, 0.9]), minimumScaleMultiplier: 0.5, blendMode: "normal", rotationSpeed: between(-400, 400) };

const WIN_PRESETS = [
	{
		name: "Sparks",
		images: "particle",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.6, 1], [1, 0]),
			scale: list([0, 0.6], [1, 0.1]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#ffffff"], [0.4, "#ffd24a"], [1, "#ff6a00"]),
			speed: list([0, 800]),
			minimumSpeedMultiplier: 0.2,
			acceleration: { x: 0, y: 1000 },
			startRotation: EVERY_SIDE,
			lifetime: between(0.6, 1.2),
			particlesPerWave: 80
		}
	},
	{
		name: "Explosion",
		images: "particle",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.4, 0.8], [1, 0]),
			scale: list([0, 1.5], [0.3, 4], [1, 2]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#ffffff"], [0.2, "#ffe27a"], [0.5, "#ff6a00"], [1, "#401008"]),
			speed: list([0, 900], [0.3, 250], [1, 40]),
			minimumSpeedMultiplier: 0.3,
			startRotation: EVERY_SIDE,
			lifetime: between(0.4, 0.9),
			particlesPerWave: 70
		}
	},
	{
		name: "Firework",
		images: "streak",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.5, 1], [0.6, 0.3], [0.7, 1], [0.8, 0.2], [0.9, 0.7], [1, 0]),
			scale: list([0, 1.2], [1, 0.3]),
			minimumScaleMultiplier: 0.6,
			color: list([0, "#ffffff"], [0.3, "#ff8ad0"], [1, "#8a3dff"]),
			speed: list([0, 1100], [0.3, 300], [1, 40]),
			minimumSpeedMultiplier: 0.6,
			startRotation: EVERY_SIDE,
			lifetime: between(1, 1.6),
			particlesPerWave: 120
		}
	},
	{
		name: "Star burst",
		images: "star",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.7, 1], [1, 0]),
			scale: list([0, 0.4], [0.3, 1.6], [1, 0.4]),
			minimumScaleMultiplier: 1,
			color: list([0, "#ffffff"], [1, "#ffc21a"]),
			speed: list([0, 700], [1, 60]),
			minimumSpeedMultiplier: 1,
			startRotation: between(0),
			rotationSpeed: between(90),
			lifetime: between(0.9),
			particlesPerWave: 16,
			spawnType: "burst",
			particleSpacing: 22.5,
			angleStart: 0
		}
	},
	{
		name: "Shockwave",
		images: "ring",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.5, 0.6], [1, 0]),
			scale: list([0, 0.2], [0.4, 3.5], [1, 5]),
			minimumScaleMultiplier: 1,
			color: list([0, "#ffffff"], [1, "#ffb03a"]),
			startRotation: between(0),
			lifetime: between(0.7),
			particlesPerWave: 1
		}
	},
	{
		name: "Confetti cannon",
		images: CONFETTI_IMAGES,
		config: {
			...ONCE,
			...CONFETTI,
			speed: list([0, 1500]),
			minimumSpeedMultiplier: 0.3,
			acceleration: { x: 0, y: 1100 },
			// under gravity the pieces can spin only with noRotation
			noRotation: true,
			startRotation: between(245, 295),
			lifetime: between(2, 3),
			particlesPerWave: 150,
			pos: { x: 0, y: 400 }
		}
	},
	{
		name: "Confetti rain",
		images: CONFETTI_IMAGES,
		config: {
			...ENDLESS,
			...CONFETTI,
			...rect(1920, 20),
			speed: list([0, 320]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(75, 105),
			lifetime: between(4, 5),
			frequency: 0.02,
			pos: { x: 0, y: -560 }
		}
	}
];

const NATURE_PRESETS = [
	{
		name: "Snow",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(1920, 20),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 0.9], [0.8, 0.9], [1, 0]),
			scale: list([0, 0.8]),
			minimumScaleMultiplier: 0.3,
			speed: list([0, 130]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(75, 105),
			lifetime: between(7, 10),
			frequency: 0.03,
			pos: { x: 0, y: -400 }
		}
	},
	{
		name: "Rain",
		images: "streak",
		config: {
			...ENDLESS,
			...rect(2300, 20),
			blendMode: "normal",
			alpha: list([0, 0.5]),
			scale: list([0, 1.3]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#b8d4ff"]),
			speed: list([0, 1900]),
			minimumSpeedMultiplier: 0.8,
			startRotation: between(98, 100),
			lifetime: between(0.6, 0.75),
			frequency: 0.004,
			pos: { x: 100, y: -600 }
		}
	},
	{
		name: "Fountain",
		images: "particle",
		config: {
			...ENDLESS,
			alpha: list([0, 1], [0.7, 0.8], [1, 0]),
			scale: list([0, 0.7], [1, 0.3]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#e8f8ff"], [1, "#3aa0ff"]),
			speed: list([0, 900]),
			minimumSpeedMultiplier: 0.8,
			acceleration: { x: 0, y: 1200 },
			startRotation: between(260, 280),
			lifetime: between(1.2, 1.6),
			frequency: 0.005
		}
	},
	{
		name: "Bubbles",
		images: "bubble",
		config: {
			...ENDLESS,
			...rect(900, 20),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 0.8], [0.9, 0.8], [1, 0]),
			scale: list([0, 0.4], [0.9, 1], [1, 1.3]),
			minimumScaleMultiplier: 0.2,
			color: list([0, "#a8e4ff"], [1, "#ffffff"]),
			speed: list([0, 100], [1, 220]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(255, 285),
			noRotation: true,
			lifetime: between(3, 5),
			frequency: 0.07,
			pos: { x: 0, y: 350 }
		}
	},
	{
		name: "Petals",
		images: "petal",
		config: {
			...ENDLESS,
			...rect(1920, 20),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 1], [0.85, 1], [1, 0]),
			scale: list([0, 1]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffd3e4"], [1, "#ff8fb8"]),
			speed: list([0, 190]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(60, 100),
			rotationSpeed: between(-90, 90),
			lifetime: between(5, 7),
			frequency: 0.06,
			pos: { x: -100, y: -450 }
		}
	},
	{
		name: "Fireflies",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(1200, 600),
			alpha: list([0, 0], [0.2, 1], [0.4, 0.1], [0.6, 1], [0.8, 0.1], [1, 0]),
			scale: list([0, 0.7]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#f4ff9a"], [1, "#a8ff3a"]),
			speed: list([0, 50], [0.5, 90], [1, 30]),
			minimumSpeedMultiplier: 0.4,
			startRotation: EVERY_SIDE,
			lifetime: between(3, 5),
			frequency: 0.07
		}
	}
];

const TRAIL_PRESETS = [
	{
		name: "Comet",
		images: "particle",
		motion: "circle",
		config: {
			...ENDLESS,
			alpha: list([0, 0.9], [1, 0]),
			scale: list([0, 2.2], [1, 0.2]),
			minimumScaleMultiplier: 0.8,
			color: list([0, "#ffffff"], [0.25, "#7ad0ff"], [1, "#2040ff"]),
			speed: list([0, 30], [1, 10]),
			minimumSpeedMultiplier: 0.2,
			startRotation: EVERY_SIDE,
			lifetime: between(0.5, 0.8),
			frequency: 0.005
		}
	},
	{
		name: "Fire trail",
		images: "particle",
		motion: "circle",
		config: { ...FIRE, ...circle(8), speed: list([0, 90], [1, 160]), lifetime: between(0.4, 0.8), frequency: 0.005 }
	},
	{
		name: "Star trail",
		images: "star",
		motion: "eight",
		config: {
			...ENDLESS,
			...circle(12),
			alpha: list([0, 1], [0.6, 1], [1, 0]),
			scale: list([0, 1], [1, 0.1]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [0.4, "#ffe27a"], [1, "#ff9a1f"]),
			speed: list([0, 80], [1, 20]),
			minimumSpeedMultiplier: 0.3,
			startRotation: EVERY_SIDE,
			rotationSpeed: between(-180, 180),
			lifetime: between(0.6, 1.3),
			frequency: 0.01
		}
	},
	{
		name: "Spark trail",
		images: "streak",
		motion: "eight",
		config: {
			...ENDLESS,
			alpha: list([0, 1], [0.7, 0.8], [1, 0]),
			scale: list([0, 0.6], [1, 0.2]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#ffffff"], [0.3, "#ffd24a"], [1, "#ff5a00"]),
			speed: list([0, 260]),
			minimumSpeedMultiplier: 0.2,
			acceleration: { x: 0, y: 700 },
			startRotation: EVERY_SIDE,
			lifetime: between(0.4, 0.9),
			frequency: 0.005
		}
	},
	{
		name: "Smoke trail",
		images: "particle",
		motion: "line",
		config: {
			...ENDLESS,
			blendMode: "normal",
			alpha: list([0, 0.4], [1, 0]),
			scale: list([0, 1], [1, 4.5]),
			minimumScaleMultiplier: 0.7,
			color: list([0, "#f0f0f0"], [1, "#707070"]),
			speed: list([0, 40], [1, 15]),
			minimumSpeedMultiplier: 0.3,
			startRotation: between(230, 310),
			lifetime: between(1, 1.6),
			frequency: 0.008
		}
	}
];

// the coins turn by their frames, so the images themselves stay upright
const COINS = { ...ENDLESS, blendMode: "normal", noRotation: true, scale: list([0, 0.35], [1, 0.8]), minimumScaleMultiplier: 0.6, minimumSpeedMultiplier: 0.6, acceleration: { x: 0, y: 2400 } };

const COIN_PRESETS = [
	{
		name: "Coin fountain",
		images: COIN_FLIP,
		config: { ...COINS, speed: list([0, 1700]), startRotation: between(262, 278), lifetime: between(1.6, 2), frequency: 0.025, pos: { x: 0, y: 400 } }
	},
	{
		name: "Coin burst",
		// all these coins start in one moment: one animation would flip them all together
		images: COIN_FRAMES,
		config: { ...COINS, speed: list([0, 1500]), minimumSpeedMultiplier: 0.3, startRotation: between(200, 340), lifetime: between(1.4, 1.8), frequency: 0.1, emitterLifetime: 0.15, particlesPerWave: 45, rotationSpeed: between(-360, 360) }
	},
	{
		name: "Coin trail",
		images: COIN_FLIP,
		motion: "circle",
		config: {
			...COINS,
			alpha: list([0, 1], [0.7, 1], [1, 0]),
			scale: list([0, 0.45], [1, 0.1]),
			speed: list([0, 150]),
			acceleration: { x: 0, y: 500 },
			startRotation: EVERY_SIDE,
			lifetime: between(0.6, 1),
			frequency: 0.02
		}
	}
];

export const PRESET_GROUPS = [
	{ name: "Fire and smoke", presets: FIRE_PRESETS },
	{ name: "Magic and light", presets: MAGIC_PRESETS },
	{ name: "Wins", presets: WIN_PRESETS },
	{ name: "Coins", presets: COIN_PRESETS },
	{ name: "Trails", presets: TRAIL_PRESETS },
	{ name: "Nature", presets: NATURE_PRESETS }
];
