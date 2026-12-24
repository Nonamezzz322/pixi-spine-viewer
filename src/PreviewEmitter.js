import { Emitter } from "@pixi/particle-emitter";

const MIN_STEP = 1 / 60;
// a very long life is played in bigger steps, so one change never takes too long
const MAX_STEPS = 600;

// mulberry32: a short random generator that repeats itself for the same seed
const createRandom = (seed) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// An emitter that gives every wave of particles the same random numbers each time it is played.
// After a change in the config a new one is played up to the same moment, so the particles on the screen
// change in their places instead of starting over.
export class PreviewEmitter extends Emitter {
	// getPlace gives the place of a moving emitter at a moment
	constructor(parent, config, time = 0, seed = 0, getPlace = null) {
		super(parent, config);
		this.seed = seed;
		this.getPlace = getPlace;
		// particles born earlier are already gone
		this.time = Math.max(0, time - Math.max(this.minLifetime, this.maxLifetime));
		const oldWaves = Math.ceil(this.time / this.frequency - 1e-6);
		this._spawnTimer = oldWaves * this.frequency - this.time;
		if (this.emitterLifetime > 0) this._emitterLife = Math.max(0, this.emitterLifetime - oldWaves * this.frequency);
		const step = Math.max(MIN_STEP, (time - this.time) / MAX_STEPS);
		while (time - this.time > 1e-6) this.update(Math.min(step, time - this.time));
	}

	// the library reads this once at the start of every wave
	get particlesPerWave() {
		const wave = Math.round((this.time + this._spawnTimer) / this.frequency);
		this.random = createRandom(this.seed + Math.imul(wave, 0x9e3779b9));
		return this.waveSize;
	}

	set particlesPerWave(value) {
		this.waveSize = value;
	}

	update(delta) {
		this.time += delta;
		if (this.getPlace) {
			const { x, y } = this.getPlace(this.time);
			this.updateOwnerPos(x, y);
		}
		// the library has no setting for its random numbers
		const { random } = Math;
		Math.random = () => this.random();
		try {
			super.update(delta);
		} finally {
			Math.random = random;
		}
	}
}
