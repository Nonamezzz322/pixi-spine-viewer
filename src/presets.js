import { Assets } from "pixi.js";
import { upgradeConfig } from "@pixi/particle-emitter";
import { COIN_FRAMES } from "./particlePresets";

let coinSheet = null;

// the sheet puts its frames into the texture cache by name, so configs can refer to COIN_FRAMES
export const loadCoinFrames = () => {
	coinSheet ||= Assets.load(`${import.meta.env.BASE_URL}presets/coin/coin_1080p.json`).catch((err) => {
		coinSheet = null;
		throw err;
	});
	return coinSheet;
};

export const createPresetConfig = (preset) => upgradeConfig(preset.config, COIN_FRAMES);
