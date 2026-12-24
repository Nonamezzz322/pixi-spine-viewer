import React, { useEffect, useRef, useState } from "react";
import { Application, Container, Graphics, Texture, utils } from "pixi.js";
import EmitterPanel from "./EmitterPanel";
import { Field, NumberInput } from "./fields";
import { PreviewEmitter } from "./PreviewEmitter";
import { loadFileImage } from "./bitmapFonts";
import { getParticleZip, saveParticleZip } from "./fileSources";
import { TRAIL_NOTE, getEmitterConfig } from "./gameConfig";
import { DEFAULT_MOTION, MOTIONS, getMotionPlace, hasWay } from "./motion";
import { BUILT_IN_IMAGES, getBuiltInFile, getEmitterTexture, readSheetImages, sortByName } from "./particleImages";
import { COIN_FRAMES, PRESET_GROUPS } from "./particlePresets";
import {
	DEFAULT_PARTICLE, addTextures, createEmitterConfig, getDirection, getEndTime, getHandles, getMove, getShape, getShapeData, getTextureNames, moveHandle, multiplySize, parseConfig,
	setConfigTextures, setTextures
} from "./particles";
import { EMITTER_PRESETS, loadCoinFrames } from "./presets";
import { createSceneZip, downloadFile, findAssetFile, readSceneZip } from "./scene";
import { getWheelChange } from "./view";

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
// the landscape design size of the games
const GAME_SCREEN = { width: 1920, height: 1080 };
const GROUPS = [...PRESET_GROUPS, { name: "Coin rain of base-slot", presets: EMITTER_PRESETS.map((preset) => ({ ...preset, images: COIN_FRAMES })) }];
const PRESETS = GROUPS.flatMap((group) => group.presets);
// enough mouse places for the longest trail
const MAX_MOUSE_POINTS = 2000;

const isImage = (file) => file.type.startsWith("image/");
const hasFile = (files, extension) => files.some((file) => file.name.toLowerCase().endsWith(extension));
const getBaseName = (path) => path.split("/").pop().replace(/\.[^.]+$/, "");
const getSeed = () => Math.floor(Math.random() * 2 ** 31);
const usesCoins = (config) => (getTextureNames(config) || []).some((name) => COIN_FRAMES.includes(name));

export default function ParticleEditor({ styles, active, actionsRef, onAddToScene }) {
	// emitters: [{ id, name, visible, config }], the last one is drawn on top; motion moves them all to show their trail
	const [project, setProject] = useState({ emitters: [], selectedId: null, motion: DEFAULT_MOTION });
	const [background, setBackground] = useState("#222222");
	const [paused, setPaused] = useState(false);
	const [speed, setSpeed] = useState(1);
	const [showHandles, setShowHandles] = useState(true);
	const [zoom, setZoom] = useState(1);
	const [errorMsg, setErrorMsg] = useState("");
	const [copied, setCopied] = useState(false);

	const pixiContainerRef = useRef(null);
	const statsRef = useRef(null);
	const fileInputRef = useRef(null);
	const onFilesRef = useRef(null);
	const appRef = useRef(null);
	const rootRef = useRef(null);
	const handlesRef = useRef(null);
	const projectRef = useRef(project);
	const playersRef = useRef(new Map());
	const imagesRef = useRef(new Map());
	const historyRef = useRef({ past: [], future: [], time: 0 });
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

	settingsRef.current = { paused, speed, showHandles };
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

	const getFreeName = (name) => {
		let freeName = name;
		for (let i = 2; projectRef.current.emitters.some((item) => item.name === freeName); i++) freeName = `${name} ${i}`;
		return freeName;
	};

	const createEmitter = (name, config) => ({ id: crypto.randomUUID(), name: getFreeName(name), visible: true, config });

	const addEmitter = (name, config) => {
		const added = createEmitter(name, config);
		changeProject({ ...projectRef.current, emitters: [...projectRef.current.emitters, added], selectedId: added.id }, true);
	};

	const deleteEmitter = (id) => {
		const list = projectRef.current.emitters.filter((item) => item.id !== id);
		changeProject({ ...projectRef.current, emitters: list, selectedId: projectRef.current.selectedId === id ? list.at(-1)?.id ?? null : projectRef.current.selectedId }, true);
	};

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

	const usePreset = async (preset) => {
		try {
			const config = parseConfig(JSON.stringify(preset.config), preset.images);
			if (usesCoins(config)) await loadCoinFrames();
			// a trail needs a motion to be seen, the other effects stand still again; a motion chosen by hand stays
			const { motion: oldMotion } = projectRef.current;
			let newMotion = oldMotion;
			if (preset.motion && (oldMotion.type === "none" || oldMotion.byPreset)) newMotion = { ...oldMotion, type: preset.motion, byPreset: true };
			if (!preset.motion && oldMotion.byPreset) newMotion = { ...oldMotion, type: "none", byPreset: false };
			const target = projectRef.current.emitters.find((item) => item.id === projectRef.current.selectedId);
			if (!target) {
				addEmitter(preset.name, config);
				showProject({ ...projectRef.current, motion: newMotion });
				return;
			}
			// own images stay, so one image can be tried with every effect
			const own = (getTextureNames(target.config) || []).filter((name) => imagesRef.current.has(name));
			if (own.length > 0) {
				keepSize(config, getTextureNames(config)[0], own[0]);
				setTextures(config, own, "random");
			}
			// a name typed by hand stays too
			const isPresetName = PRESETS.some(({ name }) => target.name.replace(/ \d+$/, "") === name) || /^Emitter( \d+)?$/.test(target.name);
			changeEmitter(target.id, { config, ...(isPresetName && target.name !== preset.name ? { name: getFreeName(preset.name) } : {}) }, true);
			showProject({ ...projectRef.current, motion: newMotion });
			restart();
			setErrorMsg("");
		} catch (err) {
			setErrorMsg("Preset failed to load: " + err.message);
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
		particleTextures: Object.fromEntries([...images].map(([name, file]) => [name, file.name]))
	}, new Map([...images.values()].map((file) => [file.name, file])));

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
		const list = found.map(({ id, name, visible = true, config }) => ({ id: typeof id === "string" ? id : crypto.randomUUID(), name, visible, config: checkConfig(config) }));
		for (const player of playersRef.current.values()) player.config = null;
		const next = { emitters: list, selectedId: list[0]?.id ?? null, motion: { ...DEFAULT_MOTION, ...(scene.motion?.type in MOTIONS ? scene.motion : {}) } };
		if (isNewStep) changeProject(next, true);
		else showProject(next);
		if (scene.background) setBackground(scene.background);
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
			for (const jsonFile of files.filter((file) => file.name.toLowerCase().endsWith(".json"))) {
				const text = await jsonFile.text();
				const json = JSON.parse(text);
				if (!json.frames) {
					addEmitter(getBaseName(jsonFile.name), checkConfig(parseConfig(text, [DEFAULT_PARTICLE])));
					continue;
				}
				const sheetImage = images.find((file) => file.name === json.meta?.image) || images[0];
				if (!sheetImage) throw new Error(`add ${jsonFile.name} together with its image`);
				images = images.filter((file) => file !== sheetImage);
				sheetImages.push(...await readSheetImages([jsonFile, sheetImage]));
			}
			const all = [...sheetImages, ...sortByName(images).map((file) => ({ name: file.name.split("/").pop(), file }))];
			if (all.length > 0) await addImages(all);
			else if (!hasFile(files, ".json")) throw new Error("drop images, a sheet, an emitter .json or a project .zip");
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
			const texts = projectRef.current.emitters.map((item) => getEmitterConfig(item.name, item.config));
			if (projectRef.current.motion.type !== "none") texts.unshift(TRAIL_NOTE);
			await navigator.clipboard.writeText(texts.join("\n\n"));
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		} catch (err) {
			setErrorMsg("Copy failed: " + err.message);
		}
	};

	// ---- playing

	const restart = () => {
		timeRef.current = 0;
		mousePointsRef.current = [];
		seedRef.current = getSeed();
		for (const player of playersRef.current.values()) player.config = null;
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
	const syncPlayers = () => {
		const players = playersRef.current;
		const { emitters: list, motion: way } = projectRef.current;
		const getPlace = way.type === "none" ? null : (time) => getMotionPlace(way, time, mousePointsRef.current);
		for (const [id, player] of players) {
			if (list.some((item) => item.id === id)) continue;
			player.emitter?.destroy();
			player.layer.destroy();
			players.delete(id);
		}
		list.forEach((item, i) => {
			if (!players.has(item.id)) players.set(item.id, { layer: rootRef.current.addChild(new Container()), emitter: null, config: null, motion: null });
			const player = players.get(item.id);
			if (rootRef.current.getChildIndex(player.layer) !== i) rootRef.current.setChildIndex(player.layer, i);
			player.layer.visible = item.visible;
			if (player.config === item.config && player.motion === way) return;
			player.config = item.config;
			player.motion = way;
			player.emitter?.destroy();
			player.emitter = null;
			runSafe(player, () => {
				player.emitter = new PreviewEmitter(player.layer, prepareConfig(item.config), timeRef.current, seedRef.current + i, getPlace);
			});
		});
	};

	const play = (dt) => {
		const visible = projectRef.current.emitters.filter((item) => item.visible);
		const end = Math.max(...visible.map((item) => getEndTime(item.config)));
		if (dt > 0 && visible.length > 0 && timeRef.current > end + REPEAT_PAUSE) restart();
		syncPlayers();
		if (dt === 0) return;
		timeRef.current += dt;
		if (projectRef.current.motion.type === "mouse") {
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
	const getScreenHandles = () => projectRef.current.emitters.filter((item) => item.visible).flatMap((item) => (
		getHandles(item.config, 1 / viewRef.current.zoom)
			.filter((handle) => handle.name === "move" || item.id === projectRef.current.selectedId)
			.map((handle) => ({ ...handle, ...toScreen(handle), id: item.id }))
	));

	const drawHandles = () => {
		const g = handlesRef.current;
		g.clear();
		if (!settingsRef.current.showHandles) return;
		const { zoom: scale } = viewRef.current;
		const corner = toScreen({ x: -GAME_SCREEN.width / 2, y: -GAME_SCREEN.height / 2 });
		g.lineStyle(1, 0x888888, 0.6).drawRect(corner.x, corner.y, GAME_SCREEN.width * scale, GAME_SCREEN.height * scale);
		const item = projectRef.current.emitters.find(({ id }) => id === projectRef.current.selectedId);
		if (item?.visible) {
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
			if (getMove(config) !== "none") {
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
			const color = { move: 0xffffff, direction: 0xffaa00, spread: 0xffaa00 }[handle.name] || 0x00aaff;
			g.beginFill(color, handle.id === projectRef.current.selectedId ? 1 : 0.5);
			if (handle.name === "move") g.drawRect(handle.x - 6, handle.y - 6, 12, 12);
			else g.drawCircle(handle.x, handle.y, handle.name === "spread" ? 5 : 7);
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
		setView({ x: 0, y: 0, zoom: Math.min(width / GAME_SCREEN.width, height / GAME_SCREEN.height) * 0.95 });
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
		handlesRef.current = new Graphics();
		app.stage.addChild(rootRef.current, handlesRef.current);
		appRef.current = app;
		app.ticker.add(() => {
			const { paused: isPaused, speed: rate } = settingsRef.current;
			play(isPaused ? 0 : (app.ticker.deltaMS / 1000) * rate);
			drawHandles();
			const count = [...playersRef.current.values()].reduce((sum, { layer, emitter }) => sum + (layer.visible && emitter ? emitter.particleCount : 0), 0);
			statsRef.current.textContent = `${count} particles · ${Math.round(app.ticker.FPS)} fps`;
		});
	}, []);

	useEffect(() => {
		const { ticker } = appRef.current;
		if (active) ticker.start();
		else ticker.stop();
	}, [active]);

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
			if (!settingsRef.current.showHandles) return null;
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
			moveHandle(config, drag.name, toScene(e));
			changeEmitter(item.id, { config });
		};
		const stopDrag = () => {
			dragRef.current = null;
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
		view.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			view.removeEventListener("pointerdown", onPointerDown);
			view.removeEventListener("pointermove", onPointerMove);
			view.removeEventListener("pointerup", stopDrag);
			view.removeEventListener("pointercancel", stopDrag);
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
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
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
				if (projectRef.current.emitters.length === 0) showProject({ ...projectRef.current, emitters: [createEmitter(PRESETS[0].name, parseConfig(JSON.stringify(PRESETS[0].config), PRESETS[0].images))] });
				if (!projectRef.current.selectedId) selectEmitter(projectRef.current.emitters[0].id);
			});
	}, []);

	useEffect(() => {
		if (loadingRef.current) return undefined;
		const timer = setTimeout(() => {
			createZip(getUsedImages()).then(saveParticleZip).catch((err) => setErrorMsg("Autosave failed: " + err.message));
		}, 500);
		return () => clearTimeout(timer);
	}, [emitters, motion, background]);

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
					<button style={styles.addButton} onClick={() => pickFiles(".zip,.json,image/*", openFiles)} title="A project .zip, an emitter .json (also from the old editor), images or a sheet (.json + image)">Open files…</button>
				</div>
				<div style={{ ...styles.fieldRow, opacity: 0.7 }}>Autosaved in this browser. Files can be dropped anywhere here</div>
				<div style={styles.queueHeader}>
					<h3 style={{ ...styles.sectionHeader, marginBottom: 0 }}>Emitters</h3>
					<button style={styles.queueClearButton} onClick={() => addEmitter("Emitter", createEmitterConfig())}>+ Add</button>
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
							<span style={{ ...styles.layerName, opacity: item.visible ? 1 : 0.4 }}>{item.name}</span>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); changeEmitter(item.id, { visible: !item.visible }, true); }}>{item.visible ? "Hide" : "Show"}</button>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); addEmitter(item.name.replace(/ \d+$/, ""), structuredClone(item.config)); }} title="Copy this emitter" aria-label={`Copy ${item.name}`}>⧉</button>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); moveEmitter(item.id, 1); }} title="Move forward">▲</button>
							<button style={styles.queueClearButton} onClick={(e) => { e.stopPropagation(); moveEmitter(item.id, -1); }} title="Move back">▼</button>
							<button style={styles.queueRemoveButton} onClick={(e) => { e.stopPropagation(); deleteEmitter(item.id); }} title="Delete" aria-label={`Delete ${item.name}`}>×</button>
						</div>
					))}
				</div>
				<h3 style={styles.sectionHeader}>Presets</h3>
				<div style={{ ...styles.fieldRow, opacity: 0.7 }}>{selected ? "Changes the selected emitter; own images stay" : "Adds an emitter"}</div>
				<div style={styles.bonesList}>
					{GROUPS.map((group) => (
						<React.Fragment key={group.name}>
							<div style={{ ...styles.trackLabel, margin: "4px 0" }}>{group.name}</div>
							<div style={styles.addButtons}>
								{group.presets.map((preset) => <button key={preset.name} style={styles.addButton} onClick={() => usePreset(preset)}>{preset.name}</button>)}
							</div>
						</React.Fragment>
					))}
				</div>
			</div>
			<div style={styles.leftColumn}>
				<div style={{ ...styles.dropZone, backgroundColor: background }}>
					<div ref={pixiContainerRef} style={styles.pixiContainer} />
					<div style={{ ...styles.sceneBar, left: 8 }}>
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
					</div>
					<div ref={statsRef} style={{ ...styles.fpsCounter, left: "auto", right: 8 }} />
					<div style={{ ...styles.canvasControls, flexWrap: "wrap" }}>
						<button style={styles.canvasPauseButton} onClick={() => setPaused(!paused)} title={paused ? "Play (Space)" : "Pause (Space); changes are shown on the paused picture too"} aria-label={paused ? "Play" : "Pause"}>{paused ? "▶" : "❚❚"}</button>
						<button style={styles.canvasPauseButton} onClick={restart} title="Start from the beginning" aria-label="Restart">⟲</button>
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
						<button style={{ ...styles.openFileButton, marginTop: 0 }} onClick={showGameScreen} title="Shows the whole game screen, 1920 × 1080 (the grey frame)">Game screen</button>
						<label style={styles.bonesCheckboxLabel}>
							<input type="checkbox" checked={showHandles} onChange={(e) => setShowHandles(e.target.checked)} />
							Handles
						</label>
						<label style={styles.bonesCheckboxLabel}>
							Background
							<input type="color" value={background} onChange={(e) => setBackground(e.target.value)} />
						</label>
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
								<EmitterPanel
									name={selected.name}
									config={selected.config}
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
