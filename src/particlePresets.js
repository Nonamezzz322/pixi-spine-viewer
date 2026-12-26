// Ready effects to start from, in the games' own format (EmitterConfigV2), so each of them can be copied into a game.
// The values are picked for the size of the built-in images. "motion" is for the effects that are trails.
const list = (...pairs) => ({ list: pairs.map(([time, value]) => ({ time, value })) });
const between = (min, max = min) => ({ min, max });
const circle = (r) => ({ spawnType: "circle", spawnCircle: { x: 0, y: 0, r } });
// particles leave a ring straight out from its centre, startRotation is added to that
const ring = (r, minR = r) => ({ spawnType: "ring", spawnCircle: { x: 0, y: 0, r, minR } });
const line = (...points) => ({ spawnType: "polygonalChain", spawnPolygon: points.map(([x, y]) => ({ x, y })) });
const rect = (w, h) => ({ spawnType: "rect", spawnRect: { x: -w / 2, y: -h / 2, w, h } });

const ENDLESS = { emitterLifetime: -1, maxParticles: 500, addAtBack: false, noRotation: false, pos: { x: 0, y: 0 }, blendMode: "add", spawnType: "point" };
// one wave: the library counts the wave's own interval first, so the life must be a bit longer than it
const ONCE = { ...ENDLESS, frequency: 0.1, emitterLifetime: 0.15 };
const EVERY_SIDE = between(0, 360);

// the frames of the base-slot coin sheet
export const COIN_FRAMES = Array.from({ length: 30 }, (_, i) => `coin_${String(i).padStart(4, "0")}`);
const COIN_FLIP = { framerate: 30, loop: true, textures: COIN_FRAMES };
export const CONFETTI_IMAGES = ["confetti_0", "confetti_1", "confetti_2", "confetti_3", "confetti_4"];
export const LEAF_IMAGES = ["leaf_0", "leaf_1", "leaf_2"];
export const GEM_IMAGES = ["gem_white", "gem_blue", "gem_green", "gem_red"];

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
	},
	{ name: "Green fire", images: "particle", config: { ...FIRE, color: list([0, "#f4ffd0"], [0.3, "#7dff3a"], [0.7, "#0fa03a"], [1, "#04301a"]) } },
	{
		name: "Torch",
		images: "particle",
		config: { ...FIRE, ...circle(10), scale: list([0, 1.8], [1, 0.2]), speed: list([0, 420], [1, 200]), startRotation: between(266, 274), lifetime: between(0.3, 0.6) }
	},
	{
		name: "Fire wall",
		images: "particle",
		config: { ...FIRE, ...rect(1300, 10), scale: list([0, 3.6], [1, 0.6]), frequency: 0.002 }
	},
	{
		name: "Fire ring",
		images: "particle",
		config: { ...FIRE, ...ring(210, 195), scale: list([0, 2.2], [1, 0.4]), speed: list([0, 170], [1, 60]), startRotation: between(-20, 20), frequency: 0.004 }
	},
	{
		name: "Flamethrower",
		images: "particle",
		config: {
			...FIRE,
			...circle(6),
			alpha: list([0, 0.9], [0.6, 0.5], [1, 0]),
			scale: list([0, 0.6], [0.6, 4], [1, 5]),
			speed: list([0, 1500], [1, 500]),
			minimumSpeedMultiplier: 0.8,
			startRotation: between(-8, 8),
			lifetime: between(0.5, 0.8),
			frequency: 0.004,
			pos: { x: -400, y: 0 }
		}
	},
	{
		name: "Steam",
		images: "particle",
		config: {
			...ENDLESS,
			...circle(6),
			blendMode: "normal",
			alpha: list([0, 0.35], [1, 0]),
			scale: list([0, 0.8], [1, 6]),
			minimumScaleMultiplier: 0.6,
			speed: list([0, 560], [0.4, 180], [1, 60]),
			minimumSpeedMultiplier: 0.7,
			startRotation: between(262, 278),
			lifetime: between(1, 1.7),
			frequency: 0.012
		}
	},
	{
		name: "Fog",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(1700, 260),
			blendMode: "normal",
			alpha: list([0, 0], [0.4, 0.16], [1, 0]),
			scale: list([0, 13], [1, 19]),
			minimumScaleMultiplier: 0.6,
			color: list([0, "#dfe8f0"], [1, "#9fb0c0"]),
			speed: list([0, 50]),
			minimumSpeedMultiplier: 0.3,
			startRotation: between(-6, 6),
			lifetime: between(5, 8),
			frequency: 0.1
		}
	},
	{
		name: "Ash",
		images: "square",
		config: {
			...ENDLESS,
			...rect(1920, 20),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 0.8], [0.8, 0.7], [1, 0]),
			scale: list([0, 0.35], [1, 0.2]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#d0c8c0"], [1, "#6a625c"]),
			speed: list([0, 120]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(65, 115),
			rotationSpeed: between(-90, 90),
			lifetime: between(7, 10),
			frequency: 0.04,
			pos: { x: 0, y: -420 }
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
	},
	{
		name: "Twinkle",
		images: "star",
		config: {
			...ENDLESS,
			...rect(1200, 600),
			alpha: list([0, 0], [0.5, 1], [1, 0]),
			scale: list([0, 0], [0.5, 1.4], [1, 0]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [1, "#ffe27a"]),
			startRotation: between(0),
			lifetime: between(0.6, 1.4),
			frequency: 0.015
		}
	},
	{
		name: "Fairy dust",
		images: "particle",
		config: {
			...ENDLESS,
			...circle(50),
			alpha: list([0, 1], [0.4, 0.3], [0.6, 1], [0.8, 0.3], [1, 0]),
			scale: list([0, 0.7], [1, 0.1]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#fff3a0"], [0.5, "#ff9af0"], [1, "#9ad8ff"]),
			speed: list([0, 170]),
			minimumSpeedMultiplier: 0.2,
			acceleration: { x: 0, y: 160 },
			startRotation: EVERY_SIDE,
			lifetime: between(1, 2),
			frequency: 0.007
		}
	},
	{
		name: "Healing",
		images: "plus",
		config: {
			...ENDLESS,
			...rect(280, 80),
			alpha: list([0, 0], [0.2, 0.9], [0.7, 0.9], [1, 0]),
			scale: list([0, 0.4], [0.3, 1.1], [1, 0.6]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#d8ffb0"], [1, "#2ee86a"]),
			speed: list([0, 190], [1, 70]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(268, 272),
			noRotation: true,
			lifetime: between(1, 1.8),
			frequency: 0.06
		}
	},
	{
		name: "Level up",
		images: "streak",
		config: {
			...ENDLESS,
			...rect(320, 20),
			alpha: list([0, 0], [0.3, 0.9], [1, 0]),
			scale: list([0, 1], [1, 3.4]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#fff6c0"], [1, "#ffb31a"]),
			speed: list([0, 250], [1, 900]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(270),
			lifetime: between(0.5, 0.9),
			frequency: 0.01
		}
	},
	{
		name: "Vortex",
		images: "streak",
		config: {
			...ENDLESS,
			...ring(330, 230),
			alpha: list([0, 0], [0.3, 1], [1, 0]),
			scale: list([0, 1.8], [1, 0.6]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#5affea"], [0.5, "#4a8cff"], [1, "#b04aff"]),
			speed: list([0, 200], [1, 700]),
			minimumSpeedMultiplier: 0.8,
			// past the centre, not into it
			startRotation: between(212, 222),
			lifetime: between(0.6, 0.9),
			frequency: 0.004
		}
	},
	{
		name: "Black hole",
		images: "particle",
		config: {
			...ENDLESS,
			...ring(430, 300),
			alpha: list([0, 0], [0.3, 0.9], [1, 0.4]),
			scale: list([0, 1.6], [1, 0.2]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#7a2aff"], [0.5, "#ff5a2a"], [1, "#fff0c0"]),
			speed: list([0, 60], [1, 760]),
			minimumSpeedMultiplier: 0.8,
			startRotation: between(188, 196),
			lifetime: between(0.8, 1.1),
			frequency: 0.004
		}
	},
	{
		name: "Aura",
		images: "ring",
		config: {
			...ENDLESS,
			alpha: list([0, 0], [0.3, 0.6], [1, 0]),
			scale: list([0, 0.6], [1, 3.4]),
			minimumScaleMultiplier: 1,
			color: list([0, "#fff0b0"], [1, "#ff9a2a"]),
			startRotation: between(0),
			lifetime: between(2),
			frequency: 0.45
		}
	},
	{
		name: "Lightning",
		images: "bolt",
		config: {
			...ENDLESS,
			...ring(130, 90),
			alpha: list([0, 1], [0.3, 0.3], [0.5, 1], [1, 0]),
			scale: list([0, 1.5]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#ffffff"], [1, "#5ab0ff"]),
			startRotation: between(-25, 25),
			lifetime: between(0.1, 0.25),
			frequency: 0.025
		}
	},
	{
		name: "Frost",
		images: "snowflake",
		config: {
			...ENDLESS,
			...circle(60),
			alpha: list([0, 0], [0.2, 1], [0.7, 0.8], [1, 0]),
			scale: list([0, 0.1], [0.4, 0.8], [1, 0.6]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [1, "#6ac8ff"]),
			speed: list([0, 320], [1, 20]),
			minimumSpeedMultiplier: 0.3,
			startRotation: EVERY_SIDE,
			rotationSpeed: between(-60, 60),
			lifetime: between(1, 2),
			frequency: 0.03
		}
	},
	{
		name: "Soul lights",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(800, 100),
			alpha: list([0, 0], [0.3, 0.9], [1, 0]),
			scale: list([0, 0.4], [0.3, 2.8], [1, 0.4]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#d8fff6"], [0.4, "#3affc8"], [1, "#0a6a9a"]),
			speed: list([0, 60], [1, 220]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(255, 285),
			lifetime: between(2, 3.5),
			frequency: 0.06
		}
	},
	{
		name: "Lucky clovers",
		images: "clover",
		config: {
			...ENDLESS,
			...circle(240),
			blendMode: "normal",
			alpha: list([0, 1], [0.8, 1], [1, 0]),
			scale: list([0, 0], [0.3, 0.9], [0.8, 0.8], [1, 0.5]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#b8ff7a"], [1, "#1fb84a"]),
			speed: list([0, 60], [1, 20]),
			minimumSpeedMultiplier: 0.4,
			startRotation: EVERY_SIDE,
			rotationSpeed: between(-90, 90),
			lifetime: between(1, 1.8),
			frequency: 0.06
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
	},
	{
		name: "Gold explosion",
		images: "particle",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.5, 1], [0.6, 0.3], [0.7, 1], [0.8, 0.3], [1, 0]),
			scale: list([0, 1.1], [1, 0.2]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [0.2, "#ffe27a"], [0.7, "#ffb31a"], [1, "#a85a00"]),
			speed: list([0, 1300]),
			minimumSpeedMultiplier: 0.1,
			acceleration: { x: 0, y: 900 },
			startRotation: EVERY_SIDE,
			lifetime: between(0.8, 1.8),
			particlesPerWave: 200
		}
	},
	{
		name: "Big firework",
		images: "streak",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.6, 0.9], [0.7, 0.3], [0.8, 0.9], [0.9, 0.2], [1, 0]),
			scale: list([0, 1.3], [1, 0.6]),
			minimumScaleMultiplier: 0.6,
			color: list([0, "#ffffff"], [0.2, "#ffe08a"], [1, "#ff8a1a"]),
			speed: list([0, 560]),
			minimumSpeedMultiplier: 0.35,
			acceleration: { x: 0, y: 380 },
			startRotation: EVERY_SIDE,
			lifetime: between(1.4, 2.2),
			particlesPerWave: 160
		}
	},
	{
		name: "Ring firework",
		images: "streak",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.7, 0.9], [1, 0]),
			scale: list([0, 1], [0.3, 1.8], [1, 0.5]),
			minimumScaleMultiplier: 1,
			color: list([0, "#ffffff"], [0.3, "#5affd0"], [1, "#2a7aff"]),
			speed: list([0, 1000], [0.4, 260], [1, 40]),
			minimumSpeedMultiplier: 1,
			startRotation: between(0),
			lifetime: between(1.2),
			particlesPerWave: 40,
			spawnType: "burst",
			particleSpacing: 9,
			angleStart: 0
		}
	},
	{
		name: "Flash",
		images: "particle",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.3, 0.8], [1, 0]),
			scale: list([0, 3], [0.2, 24], [1, 32]),
			minimumScaleMultiplier: 1,
			color: list([0, "#ffffff"], [1, "#ffd27a"]),
			startRotation: between(0),
			lifetime: between(0.6),
			particlesPerWave: 1
		}
	},
	{
		name: "Light burst",
		images: "streak",
		config: {
			...ONCE,
			...ring(70, 40),
			alpha: list([0, 0.9], [0.4, 0.6], [1, 0]),
			scale: list([0, 1], [0.4, 6], [1, 8]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffffff"], [1, "#ffc23a"]),
			speed: list([0, 700], [1, 120]),
			minimumSpeedMultiplier: 0.4,
			startRotation: between(0),
			lifetime: between(0.5, 1),
			particlesPerWave: 36
		}
	},
	{
		name: "Star rain",
		images: "star",
		config: {
			...ENDLESS,
			...rect(1920, 20),
			alpha: list([0, 1], [0.8, 1], [1, 0]),
			scale: list([0, 1.6]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [0.5, "#ffe27a"], [1, "#ffa81a"]),
			speed: list([0, 520]),
			minimumSpeedMultiplier: 0.5,
			startRotation: between(85, 95),
			rotationSpeed: between(-200, 200),
			lifetime: between(2.4, 3.2),
			frequency: 0.02,
			pos: { x: 0, y: -560 }
		}
	},
	{
		name: "Glitter",
		images: "square",
		config: {
			...ENDLESS,
			...rect(1100, 560),
			alpha: list([0, 0], [0.2, 1], [0.4, 0.1], [0.6, 1], [0.8, 0.1], [1, 0]),
			scale: list([0, 0.4]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#fff6d0"], [1, "#ffc23a"]),
			speed: list([0, 70]),
			minimumSpeedMultiplier: 0.3,
			startRotation: between(60, 120),
			rotationSpeed: between(-300, 300),
			lifetime: between(0.8, 1.6),
			frequency: 0.006
		}
	},
	{
		name: "Heart burst",
		images: "heart",
		config: {
			...ONCE,
			blendMode: "normal",
			alpha: list([0, 1], [0.7, 1], [1, 0]),
			scale: list([0, 0.2], [0.3, 1.8], [1, 0.8]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffb0cc"], [1, "#ff2e63"]),
			speed: list([0, 1000], [0.4, 220], [1, 40]),
			minimumSpeedMultiplier: 0.2,
			startRotation: EVERY_SIDE,
			noRotation: true,
			lifetime: between(0.9, 1.5),
			particlesPerWave: 50
		}
	},
	{
		name: "Confetti blast",
		images: CONFETTI_IMAGES,
		config: {
			...ONCE,
			...CONFETTI,
			speed: list([0, 1100]),
			minimumSpeedMultiplier: 0.1,
			acceleration: { x: 0, y: 600 },
			noRotation: true,
			startRotation: EVERY_SIDE,
			lifetime: between(1.4, 2.4),
			particlesPerWave: 180
		}
	},
	{
		name: "Gem burst",
		images: GEM_IMAGES,
		config: {
			...ONCE,
			blendMode: "normal",
			scale: list([0, 0.2], [1, 0.6]),
			minimumScaleMultiplier: 0.5,
			speed: list([0, 1500]),
			minimumSpeedMultiplier: 0.3,
			acceleration: { x: 0, y: 2400 },
			noRotation: true,
			startRotation: between(200, 340),
			rotationSpeed: between(-300, 300),
			lifetime: between(1.4, 1.8),
			particlesPerWave: 40
		}
	},
	{
		name: "Gem rain",
		images: GEM_IMAGES,
		config: {
			...ENDLESS,
			...rect(1920, 20),
			blendMode: "normal",
			scale: list([0, 0.45]),
			minimumScaleMultiplier: 0.5,
			speed: list([0, 800]),
			minimumSpeedMultiplier: 0.7,
			startRotation: between(88, 92),
			rotationSpeed: between(-160, 160),
			lifetime: between(2.2, 2.6),
			frequency: 0.05,
			pos: { x: 0, y: -640 }
		}
	},
	{
		name: "Symbol frame",
		images: "star",
		config: {
			...ENDLESS,
			...line([-120, -120], [120, -120], [120, 120], [-120, 120], [-120, -120]),
			alpha: list([0, 0], [0.3, 1], [1, 0]),
			scale: list([0, 0.2], [0.4, 1], [1, 0.1]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [0.5, "#ffe27a"], [1, "#ff9a1f"]),
			speed: list([0, 30]),
			minimumSpeedMultiplier: 0.2,
			startRotation: EVERY_SIDE,
			rotationSpeed: between(-120, 120),
			lifetime: between(0.4, 0.9),
			frequency: 0.008
		}
	},
	{
		name: "Win line",
		images: "particle",
		config: {
			...ENDLESS,
			...line([-700, 0], [-350, -180], [0, 0], [350, 180], [700, 0]),
			alpha: list([0, 0], [0.3, 0.9], [1, 0]),
			scale: list([0, 0.4], [0.3, 1.2], [1, 0.2]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [0.4, "#7ae0ff"], [1, "#2a5aff"]),
			speed: list([0, 40]),
			minimumSpeedMultiplier: 0.2,
			startRotation: EVERY_SIDE,
			lifetime: between(0.4, 0.9),
			frequency: 0.003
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
	},
	{
		name: "Snowflakes",
		images: "snowflake",
		config: {
			...ENDLESS,
			...rect(1920, 20),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 0.9], [0.8, 0.9], [1, 0]),
			scale: list([0, 0.7]),
			minimumScaleMultiplier: 0.3,
			speed: list([0, 130]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(70, 110),
			rotationSpeed: between(-40, 40),
			lifetime: between(7, 9),
			frequency: 0.07,
			pos: { x: 0, y: -430 }
		}
	},
	{
		name: "Blizzard",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(300, 1500),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 0.9], [1, 0.7]),
			scale: list([0, 1.1]),
			minimumScaleMultiplier: 0.2,
			speed: list([0, 1500]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(160, 172),
			lifetime: between(1.6, 2.2),
			frequency: 0.004,
			pos: { x: 1100, y: -200 }
		}
	},
	{
		name: "Autumn leaves",
		images: LEAF_IMAGES,
		config: {
			...ENDLESS,
			...rect(1920, 20),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 1], [0.9, 1], [1, 0]),
			scale: list([0, 1.2]),
			minimumScaleMultiplier: 0.5,
			speed: list([0, 210]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(65, 115),
			rotationSpeed: between(-110, 110),
			lifetime: between(5, 7),
			frequency: 0.08,
			pos: { x: 0, y: -480 }
		}
	},
	{
		name: "Leaves in the wind",
		images: "leaf",
		config: {
			...ENDLESS,
			...rect(60, 900),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 1], [0.9, 1], [1, 0]),
			scale: list([0, 0.9]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#d4f58a"], [1, "#5ab82e"]),
			speed: list([0, 420], [0.5, 700], [1, 480]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(-5, 20),
			rotationSpeed: between(-200, 200),
			lifetime: between(3, 4.5),
			frequency: 0.06,
			pos: { x: -1000, y: -60 }
		}
	},
	{
		name: "Clover rain",
		images: "clover",
		config: {
			...ENDLESS,
			...rect(1920, 20),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 1], [0.9, 1], [1, 0]),
			scale: list([0, 0.8]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#a8f26a"], [1, "#1fa84a"]),
			speed: list([0, 260]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(80, 100),
			rotationSpeed: between(-100, 100),
			lifetime: between(4.5, 6),
			frequency: 0.07,
			pos: { x: 0, y: -500 }
		}
	},
	{
		name: "Waterfall",
		images: "streak",
		config: {
			...ENDLESS,
			...rect(380, 20),
			alpha: list([0, 0], [0.1, 0.5], [0.8, 0.4], [1, 0]),
			scale: list([0, 1.5], [1, 2.4]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#d8f0ff"], [1, "#4aa0ff"]),
			speed: list([0, 260]),
			minimumSpeedMultiplier: 0.6,
			acceleration: { x: 0, y: 1300 },
			startRotation: between(87, 93),
			lifetime: between(0.9, 1.1),
			frequency: 0.003,
			pos: { x: 0, y: -420 }
		}
	},
	{
		name: "Splash",
		images: "particle",
		config: {
			...ONCE,
			alpha: list([0, 1], [0.7, 0.8], [1, 0]),
			scale: list([0, 1], [1, 0.3]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffffff"], [1, "#3aa0ff"]),
			speed: list([0, 1000]),
			minimumSpeedMultiplier: 0.25,
			acceleration: { x: 0, y: 2200 },
			startRotation: between(225, 315),
			lifetime: between(0.6, 0.9),
			particlesPerWave: 90
		}
	},
	{
		name: "Rain on water",
		images: "ring",
		config: {
			...ENDLESS,
			...rect(1300, 560),
			blendMode: "normal",
			alpha: list([0, 0.8], [1, 0]),
			scale: list([0, 0.05], [1, 0.9]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#e0f2ff"], [1, "#7ab8f0"]),
			startRotation: between(0),
			lifetime: between(0.7, 1.3),
			frequency: 0.04
		}
	},
	{
		name: "Sandstorm",
		images: "particle",
		config: {
			...ENDLESS,
			...rect(200, 1000),
			blendMode: "normal",
			alpha: list([0, 0], [0.2, 0.3], [0.8, 0.25], [1, 0]),
			scale: list([0, 4], [1, 9]),
			minimumScaleMultiplier: 0.1,
			color: list([0, "#f0d49a"], [1, "#b88a4a"]),
			speed: list([0, 1200]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(-6, 6),
			lifetime: between(1.6, 2.2),
			frequency: 0.007,
			pos: { x: -1000, y: 0 }
		}
	},
	{
		name: "Falling stars",
		images: "streak",
		config: {
			...ENDLESS,
			...rect(1700, 300),
			alpha: list([0, 0], [0.2, 1], [1, 0]),
			scale: list([0, 2], [1, 5]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffffff"], [1, "#8ac0ff"]),
			speed: list([0, 1500], [1, 900]),
			minimumSpeedMultiplier: 0.6,
			startRotation: between(143, 147),
			lifetime: between(0.6, 1),
			frequency: 0.25,
			pos: { x: 350, y: -350 }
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
	},
	{
		name: "Ice trail",
		images: "snowflake",
		motion: "eight",
		config: {
			...ENDLESS,
			...circle(14),
			alpha: list([0, 1], [0.6, 0.9], [1, 0]),
			scale: list([0, 0.6], [1, 0.1]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [1, "#4ab8ff"]),
			speed: list([0, 80], [1, 20]),
			minimumSpeedMultiplier: 0.3,
			startRotation: EVERY_SIDE,
			rotationSpeed: between(-120, 120),
			lifetime: between(0.6, 1.4),
			frequency: 0.01
		}
	},
	{
		name: "Rainbow trail",
		images: "particle",
		motion: "circle",
		config: {
			...ENDLESS,
			// added light would make the colors white
			blendMode: "normal",
			alpha: list([0, 0.8], [0.7, 0.6], [1, 0]),
			scale: list([0, 1.8], [1, 0.8]),
			minimumScaleMultiplier: 1,
			color: list([0, "#ff4a4a"], [0.25, "#ffd23a"], [0.5, "#4aff6a"], [0.75, "#3ac8ff"], [1, "#b04aff"]),
			startRotation: between(0),
			lifetime: between(1.3),
			frequency: 0.005
		}
	},
	{
		name: "Magic wand",
		images: ["star", "star", "particle"],
		motion: "eight",
		config: {
			...ENDLESS,
			...circle(8),
			alpha: list([0, 1], [0.5, 0.4], [0.7, 1], [1, 0]),
			scale: list([0, 1], [1, 0.1]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#ffffff"], [0.4, "#ff9af0"], [1, "#6a7aff"]),
			speed: list([0, 150]),
			minimumSpeedMultiplier: 0.2,
			acceleration: { x: 0, y: 260 },
			noRotation: true,
			startRotation: EVERY_SIDE,
			lifetime: between(0.7, 1.5),
			frequency: 0.007
		}
	},
	{
		name: "Heart trail",
		images: "heart",
		motion: "eight",
		config: {
			...ENDLESS,
			...circle(10),
			blendMode: "normal",
			alpha: list([0, 1], [0.6, 1], [1, 0]),
			scale: list([0, 1], [1, 0.2]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ff9ac0"], [1, "#ff2e63"]),
			speed: list([0, 80], [1, 30]),
			minimumSpeedMultiplier: 0.3,
			startRotation: between(230, 310),
			noRotation: true,
			lifetime: between(0.7, 1.3),
			frequency: 0.025
		}
	},
	{
		name: "Bubble trail",
		images: "bubble",
		motion: "line",
		config: {
			...ENDLESS,
			...circle(16),
			blendMode: "normal",
			alpha: list([0, 0.9], [0.8, 0.8], [1, 0]),
			scale: list([0, 0.1], [0.8, 0.6], [1, 0.7]),
			minimumScaleMultiplier: 0.3,
			color: list([0, "#a8e4ff"], [1, "#ffffff"]),
			speed: list([0, 60], [1, 160]),
			minimumSpeedMultiplier: 0.4,
			startRotation: between(250, 290),
			noRotation: true,
			lifetime: between(0.9, 1.6),
			frequency: 0.025
		}
	},
	{
		name: "Toxic trail",
		images: "particle",
		motion: "circle",
		config: {
			...ENDLESS,
			...circle(8),
			alpha: list([0, 0.7], [1, 0]),
			scale: list([0, 1], [1, 3.4]),
			minimumScaleMultiplier: 0.5,
			color: list([0, "#f0ff7a"], [0.3, "#6ae81a"], [1, "#0a4a1a"]),
			speed: list([0, 60], [1, 20]),
			minimumSpeedMultiplier: 0.3,
			startRotation: EVERY_SIDE,
			lifetime: between(0.6, 1.2),
			frequency: 0.007
		}
	},
	{
		name: "Confetti trail",
		images: CONFETTI_IMAGES,
		motion: "circle",
		config: {
			...ENDLESS,
			...CONFETTI,
			scale: list([0, 0.6]),
			speed: list([0, 200]),
			minimumSpeedMultiplier: 0.2,
			acceleration: { x: 0, y: 420 },
			noRotation: true,
			startRotation: EVERY_SIDE,
			lifetime: between(0.7, 1.4),
			frequency: 0.012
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
	},
	{
		name: "Coin shower",
		images: COIN_FLIP,
		config: { ...COINS, ...rect(1920, 20), scale: list([0, 0.7]), speed: list([0, 400]), acceleration: { x: 0, y: 900 }, startRotation: between(90), lifetime: between(1.6, 1.9), frequency: 0.035, pos: { x: 0, y: -640 } }
	},
	{
		name: "Coin jackpot",
		images: COIN_FLIP,
		config: { ...COINS, scale: list([0, 0.3], [1, 1.3]), speed: list([0, 2300]), startRotation: between(240, 300), lifetime: between(1.8, 2.2), frequency: 0.01, pos: { x: 0, y: 480 } }
	},
	{
		name: "Coin blast",
		images: COIN_FRAMES,
		config: {
			...ONCE,
			blendMode: "normal",
			scale: list([0, 0.2], [1, 2.2]),
			minimumScaleMultiplier: 0.5,
			speed: list([0, 400], [1, 1900]),
			minimumSpeedMultiplier: 0.4,
			startRotation: EVERY_SIDE,
			rotationSpeed: between(-300, 300),
			lifetime: between(0.9, 1.3),
			particlesPerWave: 45
		}
	},
	{
		name: "Coin magnet",
		images: COIN_FLIP,
		config: {
			...ENDLESS,
			...ring(560, 440),
			blendMode: "normal",
			alpha: list([0, 0], [0.2, 1], [0.9, 1], [1, 0]),
			scale: list([0, 0.7], [1, 0.25]),
			minimumScaleMultiplier: 0.7,
			speed: list([0, 120], [1, 1000]),
			minimumSpeedMultiplier: 0.9,
			startRotation: between(180),
			noRotation: true,
			lifetime: between(0.85, 0.95),
			frequency: 0.03
		}
	},
	{
		name: "Coins to counter",
		images: COIN_FLIP,
		config: {
			...ENDLESS,
			...circle(60),
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 1], [0.95, 1], [1, 0]),
			scale: list([0, 0.7], [1, 0.35]),
			// an arc to the point 640, -430: its length is 771, its middle is 200 above the straight line
			speed: list([0, 342.7], [1, 1370.7]),
			extraData: { path: "-0.001345696*x*(771.038-x)" },
			startRotation: between(-33.897),
			noRotation: true,
			lifetime: between(0.9),
			frequency: 0.07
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
