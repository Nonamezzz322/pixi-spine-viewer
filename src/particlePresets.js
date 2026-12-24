// Ready effects to start from, in the games' own format (EmitterConfigV2), so each of them can be copied into a game.
// The values are picked for the built-in images, 32 px each.
const list = (...pairs) => ({ list: pairs.map(([time, value]) => ({ time, value })) });
const ENDLESS = { emitterLifetime: -1, maxParticles: 500, addAtBack: false, noRotation: false, pos: { x: 0, y: 0 }, blendMode: "add", spawnType: "point" };
// one wave: the library counts the wave's own interval first, so the life must be a bit longer than it
const ONCE = { ...ENDLESS, frequency: 0.1, emitterLifetime: 0.15 };

export const PARTICLE_PRESETS = [
	{
		name: "Fire",
		images: "particle",
		config: {
			...ENDLESS,
			alpha: list([0, 0], [0.15, 0.8], [1, 0]),
			scale: list([0, 3], [1, 0.6]),
			minimumScaleMultiplier: 0.6,
			color: list([0, "#fff0a0"], [0.3, "#ff9a1f"], [0.7, "#e0300a"], [1, "#401008"]),
			speed: list([0, 320], [1, 140]),
			minimumSpeedMultiplier: 0.6,
			startRotation: { min: 260, max: 280 },
			lifetime: { min: 0.5, max: 1.1 },
			frequency: 0.008,
			spawnType: "circle",
			spawnCircle: { x: 0, y: 0, r: 30 }
		}
	},
	{
		name: "Smoke",
		images: "particle",
		config: {
			...ENDLESS,
			blendMode: "normal",
			alpha: list([0, 0], [0.2, 0.3], [1, 0]),
			scale: list([0, 2], [1, 8]),
			minimumScaleMultiplier: 0.6,
			color: list([0, "#d0d0d0"], [1, "#606060"]),
			speed: list([0, 140], [1, 50]),
			minimumSpeedMultiplier: 0.6,
			startRotation: { min: 255, max: 285 },
			lifetime: { min: 2, max: 3.5 },
			frequency: 0.04,
			spawnType: "circle",
			spawnCircle: { x: 0, y: 0, r: 20 }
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
			startRotation: { min: 260, max: 280 },
			lifetime: { min: 1.2, max: 1.6 },
			frequency: 0.005
		}
	},
	{
		name: "Snow",
		images: "particle",
		config: {
			...ENDLESS,
			blendMode: "normal",
			alpha: list([0, 0], [0.1, 0.9], [0.8, 0.9], [1, 0]),
			scale: list([0, 0.8]),
			minimumScaleMultiplier: 0.3,
			speed: list([0, 130]),
			minimumSpeedMultiplier: 0.5,
			startRotation: { min: 75, max: 105 },
			lifetime: { min: 7, max: 10 },
			frequency: 0.03,
			pos: { x: 0, y: -400 },
			spawnType: "rect",
			spawnRect: { x: -960, y: -10, w: 1920, h: 20 }
		}
	},
	{
		name: "Magic stars",
		images: "star",
		config: {
			...ENDLESS,
			alpha: list([0, 1]),
			scale: list([0, 0], [0.3, 1], [1, 0]),
			minimumScaleMultiplier: 0.4,
			color: list([0, "#ffffff"], [0.5, "#ffd24a"], [1, "#ff7ad9"]),
			speed: list([0, 60], [1, 20]),
			minimumSpeedMultiplier: 0.5,
			startRotation: { min: 0, max: 360 },
			rotationSpeed: { min: -120, max: 120 },
			lifetime: { min: 0.8, max: 1.6 },
			frequency: 0.02,
			spawnType: "circle",
			spawnCircle: { x: 0, y: 0, r: 160 }
		}
	},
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
			startRotation: { min: 0, max: 360 },
			lifetime: { min: 0.6, max: 1.2 },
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
			startRotation: { min: 0, max: 360 },
			lifetime: { min: 0.4, max: 0.9 },
			particlesPerWave: 70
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
			startRotation: { min: 0, max: 0 },
			rotationSpeed: { min: 90, max: 90 },
			lifetime: { min: 0.9, max: 0.9 },
			particlesPerWave: 16,
			spawnType: "burst",
			particleSpacing: 22.5,
			angleStart: 0
		}
	}
];
