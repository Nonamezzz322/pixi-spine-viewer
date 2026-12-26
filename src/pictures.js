import { Container, RenderTexture } from "pixi.js";
import { DESIGN_SIZES } from "./view";
import { getEndTime, setConfigTextures } from "./particles";
import { DEFAULT_MOTION, getMotionPlace } from "./motion";
import { PreviewEmitter } from "./PreviewEmitter";

// Small moving pictures of effects, drawn with the renderer of the editor.
export const PICTURE_SIZE = { width: 104, height: 58 };
// the part of the scene a picture shows, in scene units: closer than that the particles are too big, farther they are dots
const MIN_WIDTH = 260;
const MAX_WIDTH = 1000;
const MAX_EFFECT_WIDTH = 1500;
const MAX_TIME = 6;
const SEED = 7;
const BACKGROUND = "#1c1c1c";
const REPEAT_PAUSE = 0.4;

// parts: [{ config, delay, motion }], the config has textures' names
export const createPicture = (renderer, parts, getTexture) => {
	const root = new Container();
	const players = parts.map(({ config, delay = 0, motion }) => ({
		config: setConfigTextures(config, getTexture),
		delay,
		layer: root.addChild(new Container()),
		getPlace: motion && ((time) => getMotionPlace({ ...DEFAULT_MOTION, type: motion }, time + delay)),
		emitter: null
	}));
	const end = Math.max(...parts.map(({ config, delay = 0 }) => delay + getEndTime(config)));
	// the moment with the most to see
	const bestTime = Math.max(...parts.map(({ config, delay = 0 }) => delay + (config.emitterLifetime > 0 ? config.lifetime.min * 0.45 : Math.min(MAX_TIME, config.lifetime.max))));
	let time = 0;

	const show = (moment) => {
		time = moment;
		for (const player of players) {
			player.emitter?.destroy();
			player.emitter = time < player.delay ? null : new PreviewEmitter(player.layer, player.config, time - player.delay, SEED, player.getPlace);
		}
	};

	const play = (dt) => {
		if (time > end + REPEAT_PAUSE) show(0);
		time += dt;
		for (const player of players) {
			if (player.emitter) player.emitter.update(dt);
			else if (time >= player.delay) player.emitter = new PreviewEmitter(player.layer, player.config, time - player.delay, SEED, player.getPlace);
		}
	};

	const setCamera = () => {
		root.scale.set(1);
		root.position.set(0);
		const { x: width, y: height } = DESIGN_SIZES.desktop;
		const { left, right, top, bottom } = root.getBounds();
		const box = { left: Math.max(left, -width / 2), right: Math.min(right, width / 2), top: Math.max(top, -height / 2), bottom: Math.min(bottom, height / 2) };
		const shape = PICTURE_SIZE.width / PICTURE_SIZE.height;
		const shownWidth = Math.min(parts.length > 1 ? MAX_EFFECT_WIDTH : MAX_WIDTH, Math.max(MIN_WIDTH, (box.right - box.left) * 1.1, (box.bottom - box.top) * 1.1 * shape)) || MIN_WIDTH;
		const k = PICTURE_SIZE.width / shownWidth;
		root.scale.set(k);
		root.position.set(PICTURE_SIZE.width / 2 - (k * (box.left + box.right)) / 2 || 0, PICTURE_SIZE.height / 2 - (k * (box.top + box.bottom)) / 2 || 0);
	};

	const draw = (canvas) => {
		const resolution = window.devicePixelRatio || 1;
		const texture = RenderTexture.create({ ...PICTURE_SIZE, resolution });
		// on a transparent picture added light would get wrong colors
		texture.baseTexture.clearColor = BACKGROUND;
		renderer.render(root, { renderTexture: texture });
		const picture = renderer.extract.canvas(texture);
		canvas.width = picture.width;
		canvas.height = picture.height;
		canvas.getContext("2d").drawImage(picture, 0, 0);
		texture.destroy(true);
	};

	// how many of the particles the picture shows, 0..1
	const getShown = () => {
		const particles = players.flatMap(({ layer }) => layer.children);
		const shown = particles.filter(({ x, y }) => Math.abs(x * root.scale.x + root.x - PICTURE_SIZE.width / 2) < PICTURE_SIZE.width / 2 && Math.abs(y * root.scale.y + root.y - PICTURE_SIZE.height / 2) < PICTURE_SIZE.height / 2);
		return shown.length / particles.length || 0;
	};

	// a fast burst has already left the screen at that moment, so its picture is taken earlier
	const isBurst = parts.every(({ config }) => config.emitterLifetime > 0);
	for (const part of isBurst ? [1, 0.6, 0.35, 0.2] : [1]) {
		show(bestTime * part);
		setCamera();
		if (getShown() > 0.3) break;
	}
	return {
		draw,
		play,
		destroy: () => {
			for (const { emitter } of players) emitter?.destroy();
			root.destroy({ children: true });
		}
	};
};
