import React, { useEffect, useRef, useState } from "react";
import { Application, Container, Graphics, Sprite, Texture, UPDATE_PRIORITY, utils } from "pixi.js";
import EmitterPanel from "./EmitterPanel";
import PresetPanel, { Fold, useOpenGroups } from "./PresetPanel";
import { Field, NumberField, NumberInput } from "./fields";
import { PreviewEmitter } from "./PreviewEmitter";
import { loadFileImage } from "./bitmapFonts";
import { PRESET_LIST } from "./effectPresets";
import { deleteEffect, getEffects, getParticleZip, saveEffect, saveParticleZip } from "./fileSources";
import { TRAIL_NOTE, getEmitterConfig } from "./gameConfig";
import { DEFAULT_MOTION, MOTIONS, getMotionPlace, hasWay } from "./motion";
import { BUILT_IN_IMAGES, getBuiltInFile, getEmitterTexture, readSheetImages, sortByName } from "./particleImages";
import { COIN_FRAMES } from "./particlePresets";
import {
	DEFAULT_PARTICLE, addTextures, createEmitterConfig, deleteLinePoint, getDirection, getEndTime, getFly, getFlyPlace, getHandles, getLine, getMove, getNeededCount, getShape, getShapeData, getTextureNames,
	moveHandle, multiplySize, parseConfig, renameTextures, setConfigTextures, setTextures
} from "./particles";
import { createPicture } from "./pictures";
import { loadCoinFrames } from "./presets";
import { readEmitters } from "./readConfig";
import { getEdgeMiddle } from "./polygon";
import { createSceneZip, downloadFile, findAssetFile, readSceneZip } from "./scene";
import { startVideo } from "./video";
import { DESIGN_SIZES, getWheelChange } from "./view";
import { NO_CHANGE, changeWhole } from "./wholeEffect";

const MIN_ZOOM = 0.05;
const MAX_ZOOM = 10;
const SPEEDS = [0.1, 0.25, 0.5, 1, 2];
// screen pixels around a handle that grab it
const HANDLE_RADIUS = 11;
// changes closer than this belong together, like one drag of a slider, and are undone at once
const UNDO_PAUSE = 500;
const MAX_UNDO = 100;
// an effect with an end plays again after this pause
const REPEAT_PAUSE = 0.4;
const FRAMES = { landscape: "1920 × 1080", portrait: "1080 × 1820" };
const FIRST_PRESET = PRESET_LIST[1].presets[0];
const PRESET_NAMES = PRESET_LIST.flatMap((group) => group.presets).flatMap(({ name, parts = [] }) => [name, ...parts.map((part) => part.name)]);
const FRAME_TIME = 1 / 60;
// an endless effect is recorded for this many seconds, and the timeline has room for this many at most
const VIDEO_TIME = 5;
const MAX_TIMELINE = 20;
// the most particles and the most covered screens among the coin rains of our games ("Coins highest" of base-slot)
const HEAVIEST = { count: 1042, cover: 3.3 };
// sliders of the whole effect; their steps are powers of two, so the middle is "as it is"
const WHOLE_SLIDERS = {
	count: { text: "Particles", title: "How many particles come out" },
	size: { text: "Size", title: "The whole effect: images, distances, speed and gravity together" },
	speed: { text: "Speed", title: "The same picture, only the time goes faster or slower" },
	life: { text: "Life", title: "How long every particle lives" }
};
// enough mouse places for the longest trail
const MAX_MOUSE_POINTS = 2000;

// keeps the backdrop apart from the images of the particles
const BACKDROP_FOLDER = "backdrop/";

const isImage = (file) => file.type.startsWith("image/");
const getBaseName = (path) => path.split("/").pop().replace(/\.[^.]+$/, "");
// an effect with an end has the whole of it on the timeline, an endless one two lives of its particles
const getTimelineLength = (emitters) => {
	const times = emitters.map(({ delay = 0, config }) => delay + Math.min(getEndTime(config), Math.min(MAX_TIMELINE, Math.max(config.lifetime.min, config.lifetime.max) * 2)));
	return Math.max(1, ...times);
};
const isField = ({ tagName, type }) => ["TEXTAREA", "SELECT"].includes(tagName) || (tagName === "INPUT" && !["checkbox", "range", "color"].includes(type));
const getSeed = () => Math.floor(Math.random() * 2 ** 31);
const usesCoins = (config) => (getTextureNames(config) || []).some((name) => COIN_FRAMES.includes(name));

export default function ParticleEditor({ styles, active, actionsRef, onAddToScene }) {
	// emitters: [{ id, name, visible, config }], the last one is drawn on top; motion moves them all to show their trail
	const [project, setProject] = useState({ emitters: [], selectedId: null, motion: DEFAULT_MOTION });
	const [background, setBackground] = useState("#222222");
	const [paused, setPaused] = useState(false);
	const [speed, setSpeed] = useState(1);
	const [showHandles, setShowHandles] = useState(true);
	// the same random numbers every time the effect starts
	const [isSame, setIsSame] = useState(false);
	const [soloId, setSoloId] = useState(null);
	// the effect to compare with: { emitters, motion }
	const [before, setBefore] = useState(null);
	const [showBefore, setShowBefore] = useState(false);
	// the game's screen on the canvas, and a picture (a screenshot of the game) on it
	const [frame, setFrame] = useState("landscape");
	const [backdrop, setBackdrop] = useState(null);
	const [isRecording, setIsRecording] = useState(false);
	const [effects, setEffects] = useState([]);
	const [effectName, setEffectName] = useState("");
	const [openGroups, toggleGroup] = useOpenGroups(["Whole effect", PRESET_LIST[0].name]);
	const [zoom, setZoom] = useState(1);
	const [errorMsg, setErrorMsg] = useState("");
	const [copied, setCopied] = useState(false);

	const pixiContainerRef = useRef(null);
	const statsRef = useRef(null);
	const timeSliderRef = useRef(null);
	const timeTextRef = useRef(null);
	const fileInputRef = useRef(null);
	const onFilesRef = useRef(null);
	const appRef = useRef(null);
	// root moves with the view, it has the backdrop and the layers of the emitters
	const rootRef = useRef(null);
	const backdropRef = useRef(null);
	const layersRef = useRef(null);
	const handlesRef = useRef(null);
	const projectRef = useRef(project);
	const playersRef = useRef(new Map());
	const imagesRef = useRef(new Map());
	const historyRef = useRef({ past: [], future: [], time: 0 });
	// what the last click on a preset has put, until it is changed
	const putRef = useRef([]);
	// the sliders of the whole effect: what they started from, their values and what came out
	const wholeRef = useRef({});
	const videoRef = useRef(null);
	const timeRef = useRef(0);
	const seedRef = useRef(getSeed());
	const settingsRef = useRef({});
	const viewRef = useRef({ x: 0, y: 0, zoom: 1 });
	const dragRef = useRef(null);
	const mouseRef = useRef({ x: 0, y: 0 });
	const mousePointsRef = useRef([]);
	const loadStartedRef = useRef(false);
	// nothing is saved until the saved project is back, or an empty one would replace it
	const loadingRef = useRef(true);

	settingsRef.current = { paused, speed, showHandles, isSame, soloId, before, showBefore, frame, isRecording };
	const { emitters, selectedId, motion } = project;
	const selected = emitters.find((item) => item.id === selectedId);

	// ---- project and undo

	const showProject = (next) => {
		projectRef.current = next;
		setProject(next);
	};

	const changeProject = (next, isNewStep) => {
		const history = historyRef.current;
		const now = Date.now();
		if (isNewStep || now - history.time > UNDO_PAUSE) history.past = [...history.past, projectRef.current].slice(-MAX_UNDO);
		history.future = [];
		history.time = isNewStep ? 0 : now;
		setShowBefore(false);
		showProject(next);
	};

	const goBack = (from, to) => {
		const history = historyRef.current;
		if (history[from].length === 0) return;
		history[to] = [...history[to], projectRef.current];
		showProject(history[from].at(-1));
		history[from] = history[from].slice(0, -1);
		history.time = 0;
	};
	const undo = () => goBack("past", "future");
	const redo = () => goBack("future", "past");

	const selectEmitter = (id) => showProject({ ...projectRef.current, selectedId: id });

	const changeEmitter = (id, changes, isNewStep) => {
		const { emitters: list, ...rest } = projectRef.current;
		changeProject({ ...rest, emitters: list.map((item) => (item.id === id ? { ...item, ...changes } : item)) }, isNewStep);
	};

	const getFreeName = (name, others = projectRef.current.emitters) => {
		let freeName = name;
		for (let i = 2; others.some((item) => item.name === freeName); i++) freeName = `${name} ${i}`;
		return freeName;
	};

	// parts: [{ name, config, delay, visible }], others: the emitters that stay next to the new ones
	const createEmitters = (parts, others) => {
		const list = [];
		for (const { name, config, delay = 0, visible = true } of parts) list.push({ id: crypto.randomUUID(), name: getFreeName(name, [...others, ...list]), visible, delay, config });
		return list;
	};

	const addEmitters = (parts, others = projectRef.current.emitters, changes = {}) => {
		const added = createEmitters(parts, others);
		changeProject({ ...projectRef.current, ...changes, emitters: [...others, ...added], selectedId: added.at(-1).id }, true);
		return added;
	};
	const addEmitter = (name, config) => addEmitters([{ name, config }]);

	const markBefore = () => {
		const { emitters: list, motion: way } = projectRef.current;
		setBefore({ emitters: list, motion: way });
		setShowBefore(false);
	};

	const isWholeSame = wholeRef.current.result === emitters;
	const wholeValues = isWholeSame ? wholeRef.current.values : NO_CHANGE;
	// the sliders always count from the effect they started with, so moving one back gives it back
	const changeWholeEffect = (changes) => {
		const { emitters: list } = projectRef.current;
		const { result, start, values } = wholeRef.current;
		const isGoingOn = result === list;
		const next = { start: isGoingOn ? start : list, values: { ...(isGoingOn ? values : NO_CHANGE), ...changes } };
		next.result = changeWhole(next.start, next.values);
		wholeRef.current = next;
		changeProject({ ...projectRef.current, emitters: next.result });
	};

	const deleteEmitter = (id) => {
		const list = projectRef.current.emitters.filter((item) => item.id !== id);
		changeProject({ ...projectRef.current, emitters: list, selectedId: projectRef.current.selectedId === id ? list.at(-1)?.id ?? null : projectRef.current.selectedId }, true);
	};

	const copyEmitter = (item) => addEmitters([{ ...structuredClone(item), name: item.name.replace(/ \d+$/, "") }]);

	const setMotion = (changes) => changeProject({ ...projectRef.current, motion: { ...projectRef.current.motion, ...changes } });

	const moveEmitter = (id, step) => {
		const list = [...projectRef.current.emitters];
		const i = list.findIndex((item) => item.id === id);
		if (!list[i + step]) return;
		[list[i], list[i + step]] = [list[i + step], list[i]];
		changeProject({ ...projectRef.current, emitters: list }, true);
	};

	// ---- images

	// own images first, then the built-in ones and the coins
	const getTexture = (name) => imagesRef.current.get(name)?.texture || utils.TextureCache[name];

	// a broken config must not get into the project: the panel and the canvas could not show it
	const checkConfig = (config) => {
		new PreviewEmitter(new Container(), prepareConfig(config), 0.1).destroy();
		return config;
	};

	const prepareConfig = (config) => setConfigTextures(config, (name) => imagesRef.current.get(name)?.texture || getEmitterTexture(name));

	const setCheckedConfig = (id, config) => {
		try {
			changeEmitter(id, { config: checkConfig(config) });
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("Emitter config error: " + err.message);
		}
	};

	const loadImage = async (name, file) => {
		imagesRef.current.set(name, { file, texture: Texture.from(await loadFileImage(file)) });
	};

	// another image with a used name gets its own name, so it does not change the emitters that have the old one
	const getImageName = (name, file) => {
		let freeName = name;
		for (let i = 2; imagesRef.current.has(freeName) && imagesRef.current.get(freeName).file.size !== file.size; i++) freeName = name.replace(/(\.\w+)?$/, `-${i}$1`);
		return freeName;
	};

	const getImageSize = (name) => {
		const texture = getTexture(name);
		return texture ? Math.max(texture.width, texture.height) : 0;
	};

	// the particles keep their size on the screen when the image changes
	const keepSize = (config, oldName, newName) => {
		const factor = getImageSize(oldName) / getImageSize(newName);
		if (factor > 0 && Number.isFinite(factor)) multiplySize(config, factor);
	};

	// images: [{ name, file }]; the ones a loaded config waits for take their places, the others go to the selected emitter
	const addImages = async (images) => {
		const wanted = projectRef.current.emitters.flatMap((item) => getTextureNames(item.config) || []).filter((name) => !getTexture(name));
		const added = [];
		for (const { name, file } of images) {
			const places = wanted.filter((item) => getBaseName(item) === getBaseName(name));
			for (const place of places) await loadImage(place, file);
			if (places.length > 0) continue;
			const newName = getImageName(name, file);
			await loadImage(newName, new File([file], newName.includes(".") ? newName : `${newName}.png`, { type: file.type }));
			added.push(newName);
		}
		if (added.length === 0) {
			// the same configs are drawn again with the new images; the new list starts the autosave
			for (const player of playersRef.current.values()) player.config = null;
			showProject({ ...projectRef.current, emitters: [...projectRef.current.emitters] });
			return;
		}
		const target = projectRef.current.emitters.find((item) => item.id === projectRef.current.selectedId);
		const config = target ? structuredClone(target.config) : createEmitterConfig();
		const [oldName] = getTextureNames(config) || [];
		const isBuiltIn = BUILT_IN_IMAGES.includes(oldName);
		addTextures(config, added, BUILT_IN_IMAGES);
		if (isBuiltIn) keepSize(config, oldName, added[0]);
		if (target) changeEmitter(target.id, { config }, true);
		else addEmitter("Emitter", config);
	};

	// the images of a saved effect by name; another image with a used name gets a new one
	const readEffect = async (zip) => {
		const { scene, files } = await readSceneZip(zip);
		const names = {};
		for (const [name, path] of Object.entries(scene.particleTextures || {})) {
			const file = findAssetFile(files, path);
			if (!file) continue;
			names[name] = getImageName(name, file);
			if (!imagesRef.current.has(names[name])) await loadImage(names[name], file);
		}
		return scene.elements.filter((item) => item.type === "emitter").map(({ name, visible, delay, config }) => ({
			name,
			visible,
			delay,
			motion: scene.motion?.type,
			config: renameTextures(config, names)
		}));
	};

	// a preset has one emitter, several "parts" or is a saved zip
	const getParts = async (preset) => {
		const parts = preset.zip
			? await readEffect(preset.zip)
			: (preset.parts || [preset]).map(({ name, images, config, delay, motion: way }) => ({ name, delay, motion: way, config: parseConfig(config, images) }));
		if (parts.some(({ config }) => usesCoins(config))) await loadCoinFrames();
		return parts;
	};

	const getPicture = async (preset) => createPicture(appRef.current.renderer, await getParts(preset), (name) => getTexture(name) || getEmitterTexture(name));

	const usePreset = async (preset, isAdded = false) => {
		try {
			const parts = await getParts(preset);
			const presetMotion = parts.find((part) => part.motion && part.motion !== "none")?.motion;
			// a trail needs a motion to be seen, the other effects stand still again; a motion chosen by hand stays
			const { motion: oldMotion, emitters: list, selectedId: id } = projectRef.current;
			let newMotion = oldMotion;
			if (presetMotion && (oldMotion.type === "none" || oldMotion.byPreset)) newMotion = { ...oldMotion, type: presetMotion, byPreset: true };
			if (!presetMotion && oldMotion.byPreset && !isAdded) newMotion = { ...oldMotion, type: "none", byPreset: false };
			const target = list.find((item) => item.id === id);
			// what the last click has put gives its place to the next one, until it is changed
			const isPut = putRef.current.length > 0 && putRef.current.every((item) => list.includes(item));
			if (isAdded || !target || parts.length > 1 || (isPut && putRef.current.length > 1)) {
				const others = isPut && !isAdded ? list.filter((item) => !putRef.current.includes(item)) : list;
				const added = addEmitters(parts, others, { motion: newMotion });
				putRef.current = isAdded ? [] : added;
			} else {
				const [{ config }] = parts;
				// own images stay, so one image can be tried with every effect
				const own = preset.zip ? [] : (getTextureNames(target.config) || []).filter((name) => imagesRef.current.has(name));
				if (own.length > 0) {
					keepSize(config, getTextureNames(config)[0], own[0]);
					setTextures(config, own, "random");
				}
				// a name typed by hand stays too
				const isPresetName = PRESET_NAMES.includes(target.name.replace(/ \d+$/, "")) || /^Emitter( \d+)?$/.test(target.name);
				const changed = { ...target, config, ...(isPresetName && target.name !== preset.name ? { name: getFreeName(preset.name) } : {}) };
				changeProject({ ...projectRef.current, motion: newMotion, emitters: list.map((item) => (item.id === id ? changed : item)) }, true);
				putRef.current = [changed];
			}
			markBefore();
			restart();
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("Preset failed to load: " + err.message);
		}
	};

	const saveOwnEffect = async (name) => {
		try {
			if (effects.some((effect) => effect.name === name) && !window.confirm(`Replace the saved effect "${name}"?`)) return;
			await saveEffect(name, await createZip(getUsedImages()));
			setEffects(await getEffects());
			setEffectName(name);
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("The effect is not saved: " + err.message);
		}
	};

	const openOwnEffect = async ({ name, zip }) => {
		try {
			await openZip(zip, true);
			setEffectName(name);
			restart();
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("The effect failed to open: " + err.message);
		}
	};

	const deleteOwnEffect = async ({ name }) => {
		if (!window.confirm(`Delete the saved effect "${name}"? It can not be brought back`)) return;
		try {
			await deleteEffect(name);
			setEffects(await getEffects());
		} catch (err) {
			setErrorMsg("The effect is not deleted: " + err.message);
		}
	};

	// ---- files

	const pickFiles = (accept, onFiles) => {
		onFilesRef.current = onFiles;
		fileInputRef.current.accept = accept;
		fileInputRef.current.click();
	};

	const onFileInputChange = (e) => {
		const files = Array.from(e.target.files);
		e.target.value = "";
		if (files.length > 0) onFilesRef.current(files);
	};

	// the project in the scene's own format, so the Scene Constructor can import the zip too
	// in the scene every emitter has its own motion
	const getMovingEmitters = () => {
		const { byPreset, ...motion } = projectRef.current.motion;
		return projectRef.current.emitters.map((item) => ({ ...item, motion }));
	};

	const createZip = async (images) => createSceneZip({
		version: 1,
		background,
		motion: projectRef.current.motion,
		elements: getMovingEmitters().map((item) => ({ type: "emitter", ...item })),
		fonts: [],
		particleTextures: Object.fromEntries([...images].map(([name, file]) => [name, file.name])),
		frame,
		...(backdrop && { backdrop: BACKDROP_FOLDER + backdrop.name })
	}, new Map([...[...images.values()].map((file) => [file.name, file]), ...(backdrop ? [[BACKDROP_FOLDER + backdrop.name, backdrop]] : [])]));

	const getUsedNames = () => {
		const names = new Set();
		for (const { config } of projectRef.current.emitters) setConfigTextures(config, (name) => names.add(name) && name);
		return [...names];
	};

	// own images of the project by name
	const getUsedImages = () => new Map(getUsedNames().filter((name) => imagesRef.current.has(name)).map((name) => [name, imagesRef.current.get(name).file]));

	const addAllToScene = () => onAddToScene(getMovingEmitters(), getUsedImages());
	actionsRef.current = { addAllToScene };

	const openZip = async (zipFile, isNewStep) => {
		const { scene, files } = await readSceneZip(zipFile);
		const found = scene.elements.filter((item) => item.type === "emitter");
		if (found.length === 0 && isNewStep) throw new Error("this zip has no emitters");
		for (const [name, path] of Object.entries(scene.particleTextures || {})) {
			const file = findAssetFile(files, path);
			if (file) await loadImage(name, file);
		}
		if (found.some((item) => usesCoins(item.config))) await loadCoinFrames();
		// the scene finds its emitters by the id; a scene zip has only its own numbers
		const list = found.map(({ id, name, visible = true, delay = 0, config }) => ({ id: typeof id === "string" ? id : crypto.randomUUID(), name, visible, delay, config: checkConfig(config) }));
		for (const player of playersRef.current.values()) player.config = null;
		const next = { emitters: list, selectedId: list[0]?.id ?? null, motion: { ...DEFAULT_MOTION, ...(scene.motion?.type in MOTIONS ? scene.motion : {}) } };
		if (isNewStep) changeProject(next, true);
		else showProject(next);
		if (scene.background) setBackground(scene.background);
		setFrame(scene.frame in FRAMES ? scene.frame : "landscape");
		setBackdrop((scene.backdrop && files.get(scene.backdrop)) || null);
		setSoloId(null);
		putRef.current = [];
		markBefore();
	};

	// emitters from the text of a game's file or from JSON
	const addFromText = (text, name) => {
		const parts = readEmitters(text).map((item) => ({
			name: name && item.name === "Emitter" ? name : item.name,
			delay: item.delay,
			config: checkConfig(parseConfig(item.config, item.images || [DEFAULT_PARTICLE]))
		}));
		addEmitters(parts);
		if (parts.some(({ config }) => usesCoins(config))) loadCoinFrames().then(redraw).catch((err) => setErrorMsg("Coin frames failed to load: " + err.message));
		markBefore();
		restart();
		setErrorMsg("");
	};

	const pasteFromGame = async () => {
		try {
			addFromText(await navigator.clipboard.readText());
		} catch (err) {
			setErrorMsg("Paste failed: " + err.message);
		}
	};

	// a project zip, emitter configs, sheets and images, in any mix
	const openFiles = async (files) => {
		try {
			const zipFile = files.find((file) => file.name.toLowerCase().endsWith(".zip"));
			if (zipFile) {
				await openZip(zipFile, true);
				restart();
				setErrorMsg("");
				return;
			}
			let images = files.filter(isImage);
			const sheetImages = [];
			for (const codeFile of files.filter((file) => /\.[jt]s$/i.test(file.name))) addFromText(await codeFile.text(), getBaseName(codeFile.name));
			for (const jsonFile of files.filter((file) => file.name.toLowerCase().endsWith(".json"))) {
				const text = await jsonFile.text();
				const json = JSON.parse(text);
				if (!json.frames) {
					addFromText(text, getBaseName(jsonFile.name));
					continue;
				}
				const sheetImage = images.find((file) => file.name === json.meta?.image) || images[0];
				if (!sheetImage) throw new Error(`add ${jsonFile.name} together with its image`);
				images = images.filter((file) => file !== sheetImage);
				sheetImages.push(...await readSheetImages([jsonFile, sheetImage]));
			}
			const all = [...sheetImages, ...sortByName(images).map((file) => ({ name: file.name.split("/").pop(), file }))];
			if (all.length > 0) await addImages(all);
			else if (!files.some((file) => /\.(json|[jt]s)$/i.test(file.name))) throw new Error("drop images, a sheet, an emitter .json, a game's .ts file or a project .zip");
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("Files error: " + err.message);
		}
	};

	const exportZip = async () => {
		try {
			const images = getUsedImages();
			for (const name of getUsedNames()) if (BUILT_IN_IMAGES.includes(name) && !images.has(name)) images.set(name, await getBuiltInFile(name));
			downloadFile("particles.zip", await createZip(images));
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("Export error: " + err.message);
		}
	};

	const copyGameConfig = async () => {
		try {
			const texts = projectRef.current.emitters.map((item) => getEmitterConfig(item.name, item.config, item.delay));
			if (projectRef.current.motion.type !== "none") texts.unshift(TRAIL_NOTE);
			await navigator.clipboard.writeText(texts.join("\n\n"));
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		} catch (err) {
			setErrorMsg("Copy failed: " + err.message);
		}
	};

	// ---- playing

	// every emitter is played again up to the same moment
	const redraw = () => {
		for (const player of playersRef.current.values()) player.config = null;
	};

	const restart = () => {
		timeRef.current = 0;
		mousePointsRef.current = [];
		if (!settingsRef.current.isSame) seedRef.current = getSeed();
		redraw();
	};

	const goToTime = (time) => {
		timeRef.current = Math.max(0, time);
		setPaused(true);
		redraw();
	};

	// an error here would stop the pixi ticker and freeze the canvas, so only the broken emitter stops
	const runSafe = (player, action) => {
		try {
			action();
		} catch (err) {
			player.emitter = null;
			setErrorMsg("Emitter stopped: " + err.message);
		}
	};

	// every emitter of the project has a player: its layer on the canvas, the running emitter, the config and motion it was made from
	const getShown = () => (settingsRef.current.showBefore && settingsRef.current.before) || projectRef.current;

	const syncPlayers = () => {
		const players = playersRef.current;
		const { emitters: list, motion: way } = getShown();
		const { soloId: solo } = settingsRef.current;
		const hasSolo = list.some((item) => item.id === solo);
		for (const [id, player] of players) {
			if (list.some((item) => item.id === id)) continue;
			player.emitter?.destroy();
			player.layer.destroy();
			players.delete(id);
		}
		list.forEach((item, i) => {
			const { delay = 0 } = item;
			if (!players.has(item.id)) players.set(item.id, { layer: layersRef.current.addChild(new Container()), emitter: null, config: null, motion: null, delay, isWaiting: false });
			const player = players.get(item.id);
			if (layersRef.current.getChildIndex(player.layer) !== i) layersRef.current.setChildIndex(player.layer, i);
			player.layer.visible = hasSolo ? item.id === solo : item.visible;
			const isWaiting = timeRef.current < delay;
			if (player.config === item.config && player.motion === way && player.delay === delay && player.isWaiting === isWaiting) return;
			Object.assign(player, { config: item.config, motion: way, delay, isWaiting });
			player.emitter?.destroy();
			player.emitter = null;
			if (isWaiting) return;
			const getPlace = way.type === "none" ? null : (time) => getMotionPlace(way, time + delay, mousePointsRef.current);
			runSafe(player, () => {
				player.emitter = new PreviewEmitter(player.layer, prepareConfig(item.config), timeRef.current - delay, seedRef.current + i, getPlace);
			});
		});
	};

	const play = (dt) => {
		const end = getEnd(getShown().emitters);
		if (dt > 0 && timeRef.current > end + REPEAT_PAUSE) restart();
		syncPlayers();
		if (dt === 0) return;
		timeRef.current += dt;
		if (getShown().motion.type === "mouse") {
			mousePointsRef.current.push({ time: timeRef.current, ...mouseRef.current });
			if (mousePointsRef.current.length > MAX_MOUSE_POINTS * 2) mousePointsRef.current.splice(0, MAX_MOUSE_POINTS);
		}
		for (const player of playersRef.current.values()) runSafe(player, () => player.emitter?.update(dt));
	};

	const toScreen = ({ x, y }) => ({ x: rootRef.current.x + x * viewRef.current.zoom, y: rootRef.current.y + y * viewRef.current.zoom });

	const toScene = (e) => {
		const rect = appRef.current.view.getBoundingClientRect();
		return { x: (e.clientX - rect.left - rootRef.current.x) / viewRef.current.zoom, y: (e.clientY - rect.top - rootRef.current.y) / viewRef.current.zoom };
	};

	// the handles of the selected emitter and a "move" point for each other one, on the screen
	const isShown = (item) => (projectRef.current.emitters.some(({ id }) => id === settingsRef.current.soloId) ? item.id === settingsRef.current.soloId : item.visible);
	const getScreenHandles = () => projectRef.current.emitters.filter(isShown).flatMap((item) => (
		getHandles(item.config, 1 / viewRef.current.zoom)
			.filter((handle) => handle.name === "move" || item.id === projectRef.current.selectedId)
			.map((handle) => ({ ...handle, ...toScreen(handle), id: item.id }))
	));

	// the moment the last particle of the shown emitters is gone
	const getEnd = (list) => {
		const shown = list.filter(isShown);
		return shown.length > 0 ? Math.max(...shown.map((item) => (item.delay || 0) + getEndTime(item.config))) : Infinity;
	};

	const drawHandles = () => {
		const g = handlesRef.current;
		g.clear();
		if (!settingsRef.current.showHandles || settingsRef.current.isRecording) return;
		const { zoom: scale } = viewRef.current;
		const screen = DESIGN_SIZES[settingsRef.current.frame];
		const corner = toScreen({ x: -screen.x / 2, y: -screen.y / 2 });
		g.lineStyle(1, 0x888888, 0.6).drawRect(corner.x, corner.y, screen.x * scale, screen.y * scale);
		if (settingsRef.current.showBefore) return;
		const item = projectRef.current.emitters.find(({ id }) => id === projectRef.current.selectedId);
		if (item && isShown(item)) {
			const { config } = item;
			const { x, y } = toScreen(config.pos);
			const { motion: way } = projectRef.current;
			if (hasWay(way)) {
				const points = Array.from({ length: 65 }, (_, i) => getMotionPlace(way, (i / 64) * way.time)).flatMap((place) => [x + place.x * scale, y + place.y * scale]);
				g.lineStyle(1, 0xffffff, 0.25).drawPolygon(points);
			}
			const data = getShapeData(config);
			g.lineStyle(1, 0x00aaff, 1);
			if (getShape(config) === "torus") {
				g.drawCircle(x + data.x * scale, y + data.y * scale, data.radius * scale);
				if (data.innerRadius) g.drawCircle(x + data.x * scale, y + data.y * scale, data.innerRadius * scale);
			}
			if (getShape(config) === "rect") g.drawRect(x + data.x * scale, y + data.y * scale, data.w * scale, data.h * scale);
			const line = getLine(config);
			if (line) line.forEach((point, i) => g[i ? "lineTo" : "moveTo"](x + point.x * scale, y + point.y * scale));
			const fly = getFly(config);
			if (fly) {
				g.lineStyle(2, 0x33dd77, 0.8).moveTo(x, y);
				for (let i = 1; i <= 24; i++) {
					const place = getFlyPlace(fly, i / 24);
					g.lineTo(x + place.x * scale, y + place.y * scale);
				}
			} else if (getMove(config) !== "none") {
				const { angle, spread } = getDirection(config);
				const [from, to] = [angle - spread / 2, angle + spread / 2].map((degrees) => (degrees * Math.PI) / 180);
				g.lineStyle(1, 0xffaa00, 0.8).beginFill(0xffaa00, 0.12);
				if (spread >= 360) g.drawCircle(x, y, 60);
				else g.moveTo(x, y).arc(x, y, 60, from, to).lineTo(x, y);
				g.endFill();
				const arrow = getScreenHandles().find((handle) => handle.id === item.id && handle.name === "direction");
				g.lineStyle(2, 0xffaa00, 1).moveTo(x, y).lineTo(arrow.x, arrow.y);
			}
		}
		g.lineStyle(1, 0x000000, 0.8);
		for (const handle of getScreenHandles()) {
			const color = { move: 0xffffff, direction: 0xffaa00, spread: 0xffaa00, target: 0x33dd77, bend: 0x33dd77 }[handle.name] || 0x00aaff;
			g.beginFill(color, handle.id === projectRef.current.selectedId ? 1 : 0.5);
			if (handle.name === "move") g.drawRect(handle.x - 6, handle.y - 6, 12, 12);
			else g.drawCircle(handle.x, handle.y, { spread: 5, bend: 5, edge: 3 }[handle.name] || 7);
			g.endFill();
		}
	};

	// ---- view

	const setView = ({ x, y, zoom: value }) => {
		viewRef.current = { x, y, zoom: value };
		const { width, height } = appRef.current.screen;
		rootRef.current.position.set(width / 2 + x, height / 2 + y);
		rootRef.current.scale.set(value);
		setZoom(value);
	};

	// the point x, y (from the middle of the canvas) stays in its place
	const setZoomValue = (value, x = 0, y = 0) => {
		const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
		const change = next / viewRef.current.zoom;
		setView({ x: x - (x - viewRef.current.x) * change, y: y - (y - viewRef.current.y) * change, zoom: next });
	};

	const showGameScreen = () => {
		const { width, height } = appRef.current.screen;
		const screen = DESIGN_SIZES[settingsRef.current.frame];
		setView({ x: 0, y: 0, zoom: Math.min(width / screen.x, height / screen.y) * 0.95 });
	};

	// ---- how heavy the effect is

	// how many times the particles cover the game's screen: what is outside of it costs almost nothing
	const getCover = () => {
		const { x: width, y: height } = DESIGN_SIZES[settingsRef.current.frame];
		let area = 0;
		for (const { layer } of playersRef.current.values()) {
			if (!layer.visible) continue;
			for (const { x, y, alpha, width: w, height: h } of layer.children) if (alpha > 0 && Math.abs(x) < width / 2 && Math.abs(y) < height / 2) area += w * h;
		}
		return area / (width * height);
	};

	const showStats = (fps) => {
		const shown = getShown().emitters.filter(isShown);
		const count = [...playersRef.current.values()].reduce((sum, { layer, emitter }) => sum + (layer.visible && emitter ? emitter.particleCount : 0), 0);
		const most = shown.reduce((sum, { config }) => sum + Math.min(config.maxParticles, getNeededCount(config)), 0);
		const cover = getCover();
		const isHeavy = most > HEAVIEST.count || cover > HEAVIEST.cover;
		statsRef.current.textContent = `${count} particles, most ${most}\ncovers the screen ${cover.toFixed(1)}×\n${Math.round(fps)} fps${isHeavy ? "\nheavier than any rain in our games" : ""}`;
		statsRef.current.style.color = isHeavy ? "#ff8a50" : "#ffffff";
	};

	// ---- video

	const stopVideo = async () => {
		const recorded = videoRef.current;
		if (!recorded) return;
		videoRef.current = null;
		setIsRecording(false);
		try {
			downloadFile(`${(projectRef.current.emitters[0]?.name || "effect").replace(/[^\w-]+/g, "-").toLowerCase()}.${recorded.video.extension}`, await recorded.video.stop());
		} catch (err) {
			setErrorMsg("Video failed: " + err.message);
		}
	};

	const recordVideo = () => {
		if (videoRef.current) {
			stopVideo();
			return;
		}
		try {
			const end = getEnd(projectRef.current.emitters);
			videoRef.current = { video: startVideo(appRef.current.view, background), end: Number.isFinite(end) ? end + REPEAT_PAUSE / 2 : VIDEO_TIME };
			setIsRecording(true);
			setPaused(false);
			restart();
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("Video failed: " + err.message);
		}
	};

	useEffect(() => {
		if (appRef.current) return;
		const app = new Application({
			width: Math.max(1, pixiContainerRef.current.clientWidth),
			height: Math.max(1, pixiContainerRef.current.clientHeight),
			backgroundAlpha: 0,
			resolution: window.devicePixelRatio || 1,
			autoDensity: true
		});
		pixiContainerRef.current.appendChild(app.view);
		rootRef.current = new Container();
		backdropRef.current = rootRef.current.addChild(new Sprite(Texture.EMPTY));
		backdropRef.current.anchor.set(0.5);
		layersRef.current = rootRef.current.addChild(new Container());
		handlesRef.current = new Graphics();
		app.stage.addChild(rootRef.current, handlesRef.current);
		appRef.current = app;
		app.ticker.add(() => {
			const { paused: isPaused, speed: rate } = settingsRef.current;
			play(isPaused ? 0 : (app.ticker.deltaMS / 1000) * rate);
			drawHandles();
			showStats(app.ticker.FPS);
			// the browser keeps the value inside the slider's limits
			timeSliderRef.current.value = timeRef.current;
			timeTextRef.current.textContent = `${timeRef.current.toFixed(2)} s`;
		});
		// after pixi has drawn the canvas
		app.ticker.add(() => {
			const recorded = videoRef.current;
			if (!recorded) return;
			recorded.video.addFrame();
			if (timeRef.current >= recorded.end) stopVideo();
		}, undefined, UPDATE_PRIORITY.UTILITY);
	}, []);

	useEffect(() => {
		const { ticker } = appRef.current;
		if (active) ticker.start();
		else {
			ticker.stop();
			stopVideo();
		}
	}, [active]);

	useEffect(() => {
		let isOld = false;
		const setTexture = (texture) => {
			const { x: width, y: height } = DESIGN_SIZES[frame];
			backdropRef.current.texture = texture;
			backdropRef.current.scale.set(texture === Texture.EMPTY ? 1 : Math.min(width / texture.width, height / texture.height));
		};
		if (!backdrop) setTexture(Texture.EMPTY);
		else loadFileImage(backdrop).then((image) => isOld || setTexture(Texture.from(image))).catch((err) => setErrorMsg("The picture failed to load: " + err.message));
		return () => {
			isOld = true;
		};
	}, [backdrop, frame]);

	useEffect(() => {
		const observer = new ResizeObserver(([entry]) => {
			const { width, height } = entry.contentRect;
			// the hidden tab has no size
			if (width === 0 || height === 0) return;
			appRef.current.renderer.resize(width, height);
			setView(viewRef.current);
		});
		observer.observe(pixiContainerRef.current);
		return () => observer.disconnect();
	}, []);

	// registered once, so everything used here must read refs, not state
	useEffect(() => {
		const { view } = appRef.current;
		const findHandle = (e) => {
			if (!settingsRef.current.showHandles || settingsRef.current.showBefore) return null;
			const rect = view.getBoundingClientRect();
			// the handles drawn last are on top
			return getScreenHandles().findLast(({ x, y }) => Math.hypot(e.clientX - rect.left - x, e.clientY - rect.top - y) <= HANDLE_RADIUS);
		};
		const onPointerDown = (e) => {
			if (e.button !== 0) return;
			view.setPointerCapture(e.pointerId);
			// a text field left here takes its last value and lets the keys go to the editor
			document.activeElement?.blur();
			const handle = findHandle(e);
			if (handle) {
				if (handle.id !== projectRef.current.selectedId) selectEmitter(handle.id);
				dragRef.current = handle;
				// a click between two points of a line adds a point there, and the drag goes on with it
				if (handle.name === "edge") {
					const config = structuredClone(projectRef.current.emitters.find(({ id }) => id === handle.id).config);
					const line = getLine(config);
					const { x, y } = getEdgeMiddle(line, handle.index);
					line.splice(handle.index + 1, 0, { x: Math.round(x), y: Math.round(y) });
					changeEmitter(handle.id, { config }, true);
					dragRef.current = { ...handle, name: "point", index: handle.index + 1 };
				}
			} else {
				dragRef.current = { x: e.clientX - viewRef.current.x, y: e.clientY - viewRef.current.y };
			}
		};
		const onPointerMove = (e) => {
			mouseRef.current = toScene(e);
			const drag = dragRef.current;
			if (!drag) {
				view.style.cursor = findHandle(e) ? "move" : "grab";
				return;
			}
			if (!drag.name) {
				setView({ x: e.clientX - drag.x, y: e.clientY - drag.y, zoom: viewRef.current.zoom });
				return;
			}
			const item = projectRef.current.emitters.find(({ id }) => id === drag.id);
			if (!item) return;
			const config = structuredClone(item.config);
			moveHandle(config, drag.name, toScene(e), drag.index);
			changeEmitter(item.id, { config });
		};
		const stopDrag = () => {
			dragRef.current = null;
		};
		const onDoubleClick = (e) => {
			const handle = findHandle(e);
			if (handle?.name !== "point") return;
			const config = structuredClone(projectRef.current.emitters.find(({ id }) => id === handle.id).config);
			deleteLinePoint(getLine(config), handle.index);
			changeEmitter(handle.id, { config }, true);
		};
		const onWheel = (e) => {
			e.preventDefault();
			const rect = view.getBoundingClientRect();
			setZoomValue(viewRef.current.zoom * getWheelChange(e), e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2);
		};
		view.addEventListener("pointerdown", onPointerDown);
		view.addEventListener("pointermove", onPointerMove);
		view.addEventListener("pointerup", stopDrag);
		view.addEventListener("pointercancel", stopDrag);
		view.addEventListener("dblclick", onDoubleClick);
		view.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			view.removeEventListener("pointerdown", onPointerDown);
			view.removeEventListener("pointermove", onPointerMove);
			view.removeEventListener("pointerup", stopDrag);
			view.removeEventListener("pointercancel", stopDrag);
			view.removeEventListener("dblclick", onDoubleClick);
			view.removeEventListener("wheel", onWheel);
		};
	}, []);

	useEffect(() => {
		if (!active) return undefined;
		const onKeyDown = (e) => {
			// texts have their own undo; number fields do not, React sets their values
			const isText = e.target.tagName === "TEXTAREA" || (e.target.tagName === "INPUT" && e.target.type === "text");
			if ((e.metaKey || e.ctrlKey) && e.code === "KeyZ" && !isText) {
				e.preventDefault();
				if (e.shiftKey) redo();
				else undo();
			}
			if (e.code === "Space" && e.target === document.body) {
				e.preventDefault();
				setPaused((prev) => !prev);
			}
			// a point of a curve has its own Delete and arrows
			if (e.defaultPrevented || isField(e.target)) return;
			const item = projectRef.current.emitters.find(({ id }) => id === projectRef.current.selectedId);
			if ((e.metaKey || e.ctrlKey) && e.code === "KeyD") {
				e.preventDefault();
				if (item) copyEmitter(item);
			}
			if ((e.key === "Delete" || e.key === "Backspace") && item) deleteEmitter(item.id);
			// a slider has its own arrows
			if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && e.target.tagName !== "INPUT") goToTime(timeRef.current + FRAME_TIME * (e.shiftKey ? 10 : 1) * (e.key === "ArrowLeft" ? -1 : 1));
		};
		const onPaste = (e) => {
			if (isField(e.target)) return;
			const files = Array.from(e.clipboardData.files);
			const text = e.clipboardData.getData("text");
			if (files.length > 0) openFiles(files);
			else if (text) {
				try {
					addFromText(text);
				} catch (err) {
					setErrorMsg("Paste failed: " + err.message);
				}
			}
		};
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("paste", onPaste);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("paste", onPaste);
		};
	}, [active]);

	useEffect(() => {
		if (loadStartedRef.current) return;
		loadStartedRef.current = true;
		getParticleZip()
			.then((zip) => zip && openZip(zip, false))
			.catch((err) => setErrorMsg("The saved project failed to load: " + err.message))
			.then(() => {
				loadingRef.current = false;
				// something to look at on the first visit
				if (projectRef.current.emitters.length === 0) {
					const { name, images, config } = FIRST_PRESET;
					const first = createEmitters([{ name, config: parseConfig(config, images) }], []);
					showProject({ ...projectRef.current, emitters: first });
					putRef.current = first;
				}
				if (!projectRef.current.selectedId) selectEmitter(projectRef.current.emitters[0].id);
				markBefore();
			});
		getEffects().then(setEffects).catch((err) => setErrorMsg("The saved effects failed to load: " + err.message));
	}, []);

	useEffect(() => {
		if (loadingRef.current) return undefined;
		const timer = setTimeout(() => {
			createZip(getUsedImages()).then(saveParticleZip).catch((err) => setErrorMsg("Autosave failed: " + err.message));
		}, 500);
		return () => clearTimeout(timer);
	}, [emitters, motion, background, backdrop, frame]);

	return (
		<div
			style={{ ...styles.mainContent, display: active ? "flex" : "none" }}
			onDragOver={(e) => e.preventDefault()}
			onDrop={(e) => {
				e.preventDefault();
				if (e.dataTransfer.files.length > 0) openFiles(Array.from(e.dataTransfer.files));
			}}
		>
			<input ref={fileInputRef} type="file" multiple style={{ display: "none" }} onChange={onFileInputChange} />
			<div style={{ ...styles.debugPanel, width: 230 * styles.uiScale }}>
				<h3 style={styles.sectionHeader}>Effect</h3>
				<div style={styles.addButtons}>
					<button style={styles.addButton} disabled={emitters.length === 0} onClick={copyGameConfig} title="Every emitter in the format the games keep (EmitterConfigV1 / V2)">{copied ? "Copied ✓" : "Copy for game"}</button>
					<button style={styles.addButton} disabled={emitters.length === 0} onClick={addAllToScene} title="Puts all emitters into the Scene Constructor and updates the ones already there">Add all to scene</button>
					<button style={styles.addButton} onClick={exportZip} title="Configs and images; the Scene Constructor can import this zip too">Export .zip</button>
					<button style={styles.addButton} onClick={() => pickFiles(".zip,.json,.ts,.js,image/*", openFiles)} title="A project .zip, an emitter .json (also from the old editor), a game's .ts file, images or a sheet (.json + image)">Open files…</button>
					<button style={styles.addButton} onClick={pasteFromGame} title="Reads the emitters from the copied text: TypeScript of a game or JSON. Cmd/Ctrl + V works too">Paste from game</button>
					<button style={{ ...styles.addButton, ...(isRecording ? { backgroundColor: "#f44336" } : {}) }} disabled={emitters.length === 0} onClick={recordVideo} title="Records what the canvas shows, without the handles: an effect with an end once, an endless one for 5 seconds">{isRecording ? "Stop video" : "Save video"}</button>
				</div>
				<div style={{ ...styles.fieldRow, opacity: 0.7 }}>Autosaved in this browser. Files can be dropped anywhere here</div>
				<Fold name="Whole effect" isOpen={openGroups.includes("Whole effect")} onToggle={toggleGroup} styles={styles}>
					{Object.entries(WHOLE_SLIDERS).map(([key, { text, title }]) => (
						<label key={key} style={styles.fieldRow} title={`${title}. A double click brings it back`} onDoubleClick={() => changeWholeEffect({ [key]: 1 })}>
							<span style={{ ...styles.fieldLabel, width: 60 * styles.uiScale }}>{text}</span>
							<input type="range" style={{ flex: 1, minWidth: 0 }} min={-2} max={2} step={0.05} value={Math.log2(wholeValues[key])} disabled={emitters.length === 0} onChange={(e) => changeWholeEffect({ [key]: 2 ** Number(e.target.value) })} />
							<span style={{ width: 36 * styles.uiScale, textAlign: "right" }}>{wholeValues[key].toFixed(2)}×</span>
						</label>
					))}
					<label style={styles.fieldRow} title="Turns every color around the color wheel; white and colored images stay. A double click brings it back" onDoubleClick={() => changeWholeEffect({ hue: 0 })}>
						<span style={{ ...styles.fieldLabel, width: 60 * styles.uiScale }}>Color</span>
						<input type="range" style={{ flex: 1, minWidth: 0 }} min={-180} max={180} step={5} value={wholeValues.hue} disabled={emitters.length === 0} onChange={(e) => changeWholeEffect({ hue: Number(e.target.value) })} />
						<span style={{ width: 36 * styles.uiScale, textAlign: "right" }}>{wholeValues.hue}°</span>
					</label>
				</Fold>
				<div style={styles.queueHeader}>
					<h3 style={{ ...styles.sectionHeader, marginBottom: 0 }}>Emitters</h3>
					<span>
						<button style={{ ...styles.queueClearButton, marginRight: "4px" }} disabled={emitters.length === 0} onClick={() => changeProject({ emitters: [], selectedId: null, motion: DEFAULT_MOTION }, true)} title="Starts from an empty canvas; undo brings everything back">Clear</button>
						<button style={styles.queueClearButton} onClick={() => addEmitter("Emitter", createEmitterConfig())}>+ Add</button>
					</span>
				</div>
				<div style={{ ...styles.bonesList, flex: "0 1 auto", minHeight: "60px", marginBottom: "8px" }}>
					{emitters.toReversed().map((item) => (
						<div
							key={item.id}
							style={{
								...styles.layerItem,
								backgroundColor: item.id === selectedId ? "rgba(0,170,255,0.2)" : "transparent",
								borderLeft: `3px solid ${item.id === selectedId ? "#00aaff" : "transparent"}`
							}}
							onClick={() => selectEmitter(item.id)}
						>
							<span style={{ ...styles.layerName, opacity: isShown(item) ? 1 : 0.4 }} title={item.delay ? `${item.name}, starts after ${item.delay} s` : item.name}>{item.name}</span>
							<button style={{ ...styles.queueClearButton, ...(item.id === soloId ? { background: "#6699FF", color: "#ffffff" } : {}) }} onClick={(e) => { e.stopPropagation(); setSoloId(item.id === soloId ? null : item.id); }} title="Show only this emitter, the others are hidden here for a while" aria-label={`Show only ${item.name}`} aria-pressed={item.id === soloId}>◉</button>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); changeEmitter(item.id, { visible: !item.visible }, true); }}>{item.visible ? "Hide" : "Show"}</button>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); copyEmitter(item); }} title="Copy this emitter (Cmd/Ctrl + D copies the selected one)" aria-label={`Copy ${item.name}`}>⧉</button>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); moveEmitter(item.id, 1); }} title="Move forward">▲</button>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); moveEmitter(item.id, -1); }} title="Move back">▼</button>
							<button style={styles.queueRemoveButton} onClick={(e) => { e.stopPropagation(); deleteEmitter(item.id); }} title="Delete" aria-label={`Delete ${item.name}`}>×</button>
						</div>
					))}
				</div>
				<PresetPanel
					groups={PRESET_LIST}
					own={effects}
					effectName={effectName || emitters[0]?.name || ""}
					getPicture={getPicture}
					onUse={usePreset}
					onAdd={(preset) => usePreset(preset, true)}
					onSave={saveOwnEffect}
					onOpen={openOwnEffect}
					onDelete={deleteOwnEffect}
					onError={setErrorMsg}
					openGroups={openGroups}
					onToggle={toggleGroup}
					styles={styles}
				/>
			</div>
			<div style={styles.leftColumn}>
				<div style={{ ...styles.dropZone, backgroundColor: background }}>
					<div ref={pixiContainerRef} style={styles.pixiContainer} />
					<div style={{ ...styles.sceneBar, left: 8, flexWrap: "wrap" }}>
						<button style={styles.iconButton(false)} disabled={historyRef.current.past.length === 0} onClick={undo} title="Undo (Cmd/Ctrl + Z)" aria-label="Undo">↶</button>
						<button style={styles.iconButton(false)} disabled={historyRef.current.future.length === 0} onClick={redo} title="Redo (Cmd/Ctrl + Shift + Z)" aria-label="Redo">↷</button>
						<label style={styles.bonesCheckboxLabel} title="Moves the whole effect to show the trail it leaves. Only a preview: a game moves its emitters itself">
							Motion
							<select style={{ ...styles.zoomValue, width: "auto", textAlign: "left" }} value={motion.type} onChange={(e) => setMotion({ type: e.target.value, byPreset: false })}>
								{Object.entries(MOTIONS).map(([type, text]) => <option key={type} value={type}>{text}</option>)}
							</select>
						</label>
						{hasWay(motion) && (
							<label style={styles.bonesCheckboxLabel}>
								Width
								<NumberInput value={motion.size} step={50} min={1} label="Width of the motion" style={styles.zoomValue} onChange={(size) => size >= 1 && setMotion({ size })} />
								Lap, s
								<NumberInput value={motion.time} step={0.1} min={0.1} label="Time of one lap, s" style={styles.zoomValue} onChange={(time) => time >= 0.1 && setMotion({ time })} />
							</label>
						)}
						<button style={styles.canvasButton(showBefore)} disabled={before?.emitters === emitters} aria-pressed={showBefore} onClick={() => setShowBefore(!showBefore)} title="Shows the effect as it was when it was opened, put from a preset or remembered">Before</button>
						<button style={styles.canvasButton(false)} disabled={before?.emitters === emitters} onClick={markBefore} title="Compare with how the effect looks now">Remember</button>
					</div>
					<div style={styles.canvasBar}>
						<div ref={statsRef} style={{ ...styles.fpsCounter, top: "auto", left: "auto", right: 0, bottom: "100%", marginBottom: 6, whiteSpace: "pre", textAlign: "right" }} />
						<div style={{ ...styles.canvasRow, flexWrap: "nowrap" }}>
							<button style={styles.canvasPauseButton} onClick={() => setPaused(!paused)} title={paused ? "Play (Space)" : "Pause (Space); changes are shown on the paused picture too"} aria-label={paused ? "Play" : "Pause"}>{paused ? "▶" : "❚❚"}</button>
							<button style={styles.canvasPauseButton} onClick={restart} title="Start from the beginning" aria-label="Restart">⟲</button>
							<button style={styles.canvasButton(false)} onClick={() => goToTime(timeRef.current - FRAME_TIME)} title="One frame back (←, with Shift ten)" aria-label="One frame back">◀</button>
							<input ref={timeSliderRef} type="range" style={{ flex: 1, minWidth: 0, margin: 0 }} min={0} max={getTimelineLength(emitters)} step={0.01} defaultValue={0} onInput={(e) => goToTime(Number(e.target.value))} aria-label="Time of the effect" />
							<button style={styles.canvasButton(false)} onClick={() => goToTime(timeRef.current + FRAME_TIME)} title="One frame forward (→, with Shift ten)" aria-label="One frame forward">▶</button>
							<span ref={timeTextRef} style={{ ...styles.bonesCheckboxLabel, minWidth: 48 * styles.uiScale, justifyContent: "flex-end", fontFamily: "monospace", cursor: "default" }} />
							<label style={styles.bonesCheckboxLabel} title="The effect starts with the same random numbers every time, so it is easier to compare changes">
								<input type="checkbox" checked={isSame} onChange={(e) => setIsSame(e.target.checked)} />
								Always the same
							</label>
						</div>
						<div style={styles.canvasRow}>
							<label style={styles.bonesCheckboxLabel}>
								Speed
								<select style={styles.zoomValue} value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
									{SPEEDS.map((value) => <option key={value} value={value}>{value}×</option>)}
								</select>
							</label>
							<label style={styles.bonesCheckboxLabel}>
								Zoom
								{/* a value below the minimum is only the start of a longer number */}
								<NumberInput value={Math.round(zoom * 100)} step={5} min={MIN_ZOOM * 100} label="Zoom, %" style={styles.zoomValue} onChange={(value) => value >= MIN_ZOOM * 100 && setZoomValue(value / 100)} />
								%
							</label>
							<button style={{ ...styles.openFileButton, marginTop: 0 }} onClick={() => setView({ x: 0, y: 0, zoom: 1 })} title="1 scene unit is 1 pixel">100%</button>
							<button style={{ ...styles.openFileButton, marginTop: 0 }} onClick={showGameScreen} title="Shows the whole game screen (the grey frame)">Game screen</button>
							<select style={{ ...styles.zoomValue, width: "auto" }} value={frame} onChange={(e) => setFrame(e.target.value)} aria-label="Size of the game screen">
								{Object.entries(FRAMES).map(([name, text]) => <option key={name} value={name}>{text}</option>)}
							</select>
							<label style={styles.bonesCheckboxLabel}>
								<input type="checkbox" checked={showHandles} onChange={(e) => setShowHandles(e.target.checked)} />
								Handles
							</label>
							<label style={styles.bonesCheckboxLabel}>
								Background
								<input type="color" value={background} onChange={(e) => setBackground(e.target.value)} />
							</label>
							{backdrop
								? <button style={styles.canvasButton(true)} onClick={() => setBackdrop(null)} title={`Removes ${backdrop.name}`}>Picture ×</button>
								: <button style={styles.canvasButton(false)} onClick={() => pickFiles("image/*", ([file]) => setBackdrop(file))} title="A screenshot of the game under the effect, fitted into the game screen">Picture…</button>}
						</div>
					</div>
				</div>
			</div>
			<div style={{ ...styles.sidebar, width: 320 * styles.uiScale }}>
				<div style={styles.fixedArea}>
					{errorMsg && <div style={styles.errorText}>{errorMsg}</div>}
					{selected
						? (
							<>
								<Field label="Name" styles={styles}><input type="text" style={styles.fieldInput} value={selected.name} onChange={(e) => changeEmitter(selected.id, { name: e.target.value })} /></Field>
								<NumberField label="Starts after, s" value={selected.delay || 0} step={0.05} min={0} onChange={(delay) => changeEmitter(selected.id, { delay })} title="For effects of several emitters: this one waits so long after the effect starts. The library has no such setting, so a game starts the emitter later itself" styles={styles} />
								<EmitterPanel
									name={selected.name}
									config={selected.config}
									delay={selected.delay}
									others={emitters.filter((item) => item.id !== selected.id)}
									isMoving={motion.type !== "none"}
									styles={styles}
									onChange={(config) => setCheckedConfig(selected.id, config)}
									onPickImages={() => pickFiles("image/*,.json", openFiles)}
									getTexture={getTexture}
									onError={setErrorMsg}
								/>
							</>
						)
						: <p style={styles.sliderLabel}>Add an emitter or pick a preset on the left</p>}
				</div>
			</div>
		</div>
	);
}
