import React, { useState, useCallback, useRef, useEffect } from "react";
import { Application, Container, Graphics, Matrix, Sprite, Text, filters } from "pixi.js";
import { MAX_UI_SCALE, MIN_UI_SCALE, getStyles } from "./styles";
import { createSkeletonData, createSpine, readSpineFiles } from "./spine";
import Constructor from "./Constructor";
import ParticleEditor from "./ParticleEditor";

const markerMatrix = new Matrix();
const UI_SCALE_KEY = "pixi-spine-viewer.ui-scale";

// the values a Spine event carries, only the ones set in Spine
const getEventValues = (event) => [
	event.intValue && `int ${event.intValue}`,
	event.floatValue && `float ${event.floatValue}`,
	event.stringValue && `"${event.stringValue}"`,
	event.data.audioPath && `audio ${event.data.audioPath}`
].filter(Boolean).join(", ");

const ThemeToggle = ({ theme, styles, toggleTheme }) => (
	<label style={styles.toggleSwitch}>
		<input type="checkbox" checked={theme === "light"} onChange={toggleTheme} style={{ display: "none" }} />
		<span style={styles.toggleSlider(theme)}>
			<span style={styles.toggleKnob(theme)}></span>
		</span>
	</label>
);

function App() {
	const [spineLoaded, setSpineLoaded] = useState(false);
	const [animationPlaying, setAnimationPlaying] = useState(false);
	const [errorMsg, setErrorMsg] = useState("");
	const [scaleValue, setScaleValue] = useState(0.5);
	const [speedValue, setSpeedValue] = useState(1.0);
	const [slotFilter, setSlotFilter] = useState("");
	const [availableAnimations, setAvailableAnimations] = useState([]);
	const [selectedAnimation, setSelectedAnimation] = useState("");
	const [availableSkins, setAvailableSkins] = useState([]);
	const [selectedSkin, setSelectedSkin] = useState("");
	const [attachedSlots, setAttachedSlots] = useState([]);
	const [circleScaleValue, setCircleScaleValue] = useState(1.0);
	const [theme, setTheme] = useState("dark");
	const [uiScale, setUiScale] = useState(() => {
		try {
			const saved = Number(localStorage.getItem(UI_SCALE_KEY)) || 1;
			return Math.min(MAX_UI_SCALE, Math.max(MIN_UI_SCALE, saved));
		} catch {
			return 1;
		}
	});
	const [tab, setTab] = useState("viewer");
	const sceneActionsRef = useRef({});
	const particleActionsRef = useRef({});
	const [debugMode, setDebugMode] = useState(false);
	const [animationQueue, setAnimationQueue] = useState([]);
	const [queueLoop, setQueueLoop] = useState(false);
	const [boneNames, setBoneNames] = useState([]);
	const [selectedBones, setSelectedBones] = useState(new Set());
	const [boneFilter, setBoneFilter] = useState("");
	const [showBones, setShowBones] = useState(false);
	const [debugEntityType, setDebugEntityType] = useState("slots");
	const [debugEntities, setDebugEntities] = useState({
		regionAttachments: [], meshes: [], paths: [], boundingBoxes: [], clipping: []
	});
	const [selectedDebugEntities, setSelectedDebugEntities] = useState({
		regionAttachments: new Set(), meshes: new Set(), paths: new Set(), boundingBoxes: new Set(), clipping: new Set()
	});
	const [debugFilter, setDebugFilter] = useState("");
	const [queueIndex, setQueueIndex] = useState(-1);
	const [animDuration, setAnimDuration] = useState(0);
	const [trimStart, setTrimStart] = useState(0);
	const [trimEnd, setTrimEnd] = useState(0);
	const [trimEnabled, setTrimEnabled] = useState(false);
	const [animEvents, setAnimEvents] = useState([]);
	const [eventLog, setEventLog] = useState([]);
	const [additionalTracks, setAdditionalTracks] = useState([]);
	const [slotAssets, setSlotAssets] = useState([]);
	const [slotMode, setSlotMode] = useState("add");
	const [hiddenSlots, setHiddenSlots] = useState(new Set());
	const [debugPanelWidth, setDebugPanelWidth] = useState(220);
	const [sidebarWidth, setSidebarWidth] = useState(225);

	const pixiContainerRef = useRef(null);
	const pixiAppRef = useRef(null);
	const spineInstanceRef = useRef(null);
	const attachedCirclesRef = useRef({});
	const attachedSlotsRef = useRef([]);
	const hiddenSlotsRef = useRef(new Set());
	const filesDataRef = useRef({});
	const fileInputRef = useRef(null);
	const assetInputRef = useRef(null);
	const loadIntoSlotRef = useRef(null);
	const fpsRef = useRef(null);
	const playheadRef = useRef(null);
	const timeLabelRef = useRef(null);
	const pageTexturesRef = useRef([]);
	const bonesGraphicsRef = useRef(null);
	const animationQueueRef = useRef([]);
	const queueLoopRef = useRef(false);
	const queueIndexRef = useRef(-1);
	const selectedBonesRef = useRef(new Set());
	const debugGraphicsRef = useRef(null);
	const regionFiltersRef = useRef(new Set());
	const dragOffsetRef = useRef({ x: 0, y: 0 });
	const draggingRef = useRef(null);
	const trimStartRef = useRef(0);
	const trimEndRef = useRef(0);
	const trimEnabledRef = useRef(false);
	const eventIdRef = useRef(0);
	const selectedDebugEntitiesRef = useRef({
		regionAttachments: new Set(), meshes: new Set(), paths: new Set(), boundingBoxes: new Set(), clipping: new Set()
	});

	const styles = getStyles(theme, uiScale);

	const changeUiScale = (value) => {
		setUiScale(value);
		try {
			localStorage.setItem(UI_SCALE_KEY, String(value));
		} catch {
			// only a convenience, the app works without it
		}
	};

	const updateSpinePosition = useCallback(() => {
		if (pixiAppRef.current && spineInstanceRef.current) {
			const spine = spineInstanceRef.current;
			const { width, height } = pixiAppRef.current.screen;
			spine.scale.set(scaleValue);
			spine.x = width / 2 + dragOffsetRef.current.x;
			spine.y = height / 2 + dragOffsetRef.current.y;
		}
	}, [scaleValue]);

	// not called on drag/scale/resize: bounds change every frame, so the spine would jump
	const centerSpine = () => {
		const spine = spineInstanceRef.current;
		if (!spine) return;
		spine.updateTransform();
		const bounds = spine.getLocalBounds();
		spine.pivot.set(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	};

	useEffect(() => {
		if (!pixiAppRef.current && pixiContainerRef.current) {
			const app = new Application({
				width: pixiContainerRef.current.clientWidth,
				height: pixiContainerRef.current.clientHeight,
				backgroundAlpha: 1,
				backgroundColor: 0x888888,
				resolution: window.devicePixelRatio || 1,
				autoDensity: true
			});
			pixiContainerRef.current.appendChild(app.view);
			pixiAppRef.current = app;
		}
	}, []);

	useEffect(() => {
		const ticker = pixiAppRef.current?.ticker;
		if (!ticker) return;
		if (tab === "viewer") ticker.start();
		else ticker.stop();
	}, [tab]);

	useEffect(() => {
		if (!pixiAppRef.current) return;
		const ticker = pixiAppRef.current.ticker;
		const updateFps = () => {
			if (fpsRef.current) fpsRef.current.textContent = `${Math.round(ticker.FPS)} FPS`;
		};
		ticker.add(updateFps);
		return () => ticker.remove(updateFps);
	}, []);

	useEffect(() => {
		if (!pixiAppRef.current) return;
		const ticker = pixiAppRef.current.ticker;
		const updateTimeline = () => {
			if (!spineInstanceRef.current) return;
			const track = spineInstanceRef.current.state.getCurrent(0);
			if (!track) return;
			let t = track.getAnimationTime();
			const dur = track.animation ? track.animation.duration : 0;
			// trim first, so the label never shows the frame before the jump
			if (dur > 0 && trimEnabledRef.current) {
				const ts = trimStartRef.current;
				const te = trimEndRef.current;
				// a looping track wraps to 0 before it reaches te, so check both ends
				if (t < ts || t >= te) {
					track.trackTime += ts - t;
					t = ts;
				}
			}
			// written to the DOM directly: React state here would re-render the whole app every frame
			if (playheadRef.current && dur > 0) playheadRef.current.style.left = `${(t / dur) * 100}%`;
			if (timeLabelRef.current) timeLabelRef.current.textContent = `${t.toFixed(2)}s / ${dur.toFixed(2)}s`;
		};
		ticker.add(updateTimeline);
		return () => ticker.remove(updateTimeline);
	}, []);

	useEffect(() => {
		if (!pixiContainerRef.current) return;
		const observer = new ResizeObserver((entries) => {
			for (let entry of entries) {
				const { width, height } = entry.contentRect;
				if (pixiAppRef.current) {
					pixiAppRef.current.renderer.resize(width, height);
					updateSpinePosition();
				}
			}
		});
		observer.observe(pixiContainerRef.current);
		return () => observer.disconnect();
	}, [updateSpinePosition]);

	// Called right after spine.update(): pixi-spine sets slot visibility there every frame, so these overrides must come after it
	const updateSlots = () => {
		const spine = spineInstanceRef.current;
		if (!spine) return;
		for (const { slotName, mode } of attachedSlotsRef.current) {
			const slot = spine.skeleton.findSlot(slotName);
			const marker = attachedCirclesRef.current[slotName];
			if (!slot || !marker) continue;
			const container = spine.slotContainers[slot.data.index];
			// pixi-spine adds new attachment sprites on top, so keep the marker last
			if (container.children[container.children.length - 1] !== marker) container.addChild(marker);
			// pixi-spine hides empty slots, but the marker should still show there
			const showArt = container.visible && (mode === "add" || !marker.visible);
			container.visible = true;
			if (!showArt) {
				for (const child of container.children) if (child !== marker) child.renderable = false;
			}
			// pixi-spine gives the bone transform only to region slots, so put the marker on the bone here
			container.transform.updateLocalTransform();
			markerMatrix.copyFrom(container.transform.localTransform).invert().append(slot.bone.matrix);
			marker.transform.setFromMatrix(markerMatrix);
		}
		for (const slotName of hiddenSlotsRef.current) {
			const slot = spine.skeleton.findSlot(slotName);
			if (slot) spine.slotContainers[slot.data.index].visible = false;
		}
	};

	const handleScaleChange = (e) => {
		const newScale = parseFloat(e.target.value);
		setScaleValue(newScale);
		updateSpinePosition();
	};

	const handleSpeedChange = (e) => {
		const newSpeed = parseFloat(e.target.value);
		setSpeedValue(newSpeed);
		if (spineInstanceRef.current && animationPlaying) {
			spineInstanceRef.current.state.timeScale = newSpeed;
		}
	};

	const handleCircleScaleChange = (e) => {
		const newScale = parseFloat(e.target.value);
		setCircleScaleValue(newScale);
		Object.values(attachedCirclesRef.current).forEach((circle) => {
			circle.children[0].scale.set(newScale);
		});
	};

	const loadFiles = useCallback(
		async (files) => {
			setErrorMsg("");
			setSpineLoaded(false);
			setAnimationPlaying(false);
			setAvailableAnimations([]);
			setSelectedAnimation("");
			setAttachedSlots([]);
			attachedSlotsRef.current = [];
			setHiddenSlots(new Set());
			hiddenSlotsRef.current = new Set();
			setDebugMode(false);
			setDebugEntityType("slots");
			dragOffsetRef.current = { x: 0, y: 0 };
			setDebugEntities({ regionAttachments: [], meshes: [], paths: [], boundingBoxes: [], clipping: [] });
			setSelectedDebugEntities({ regionAttachments: new Set(), meshes: new Set(), paths: new Set(), boundingBoxes: new Set(), clipping: new Set() });
			selectedDebugEntitiesRef.current = { regionAttachments: new Set(), meshes: new Set(), paths: new Set(), boundingBoxes: new Set(), clipping: new Set() };
			setDebugFilter("");
			setAnimationQueue([]);
			animationQueueRef.current = [];
			setQueueIndex(-1);
			queueIndexRef.current = -1;
			setAdditionalTracks([]);
			setAnimDuration(0);
			setAnimEvents([]);
			setEventLog([]);
			setBoneNames([]);
			setSelectedBones(new Set());
			selectedBonesRef.current = new Set();
			setBoneFilter("");
			for (const key in attachedCirclesRef.current) {
				attachedCirclesRef.current[key].destroy({ children: true });
			}
			attachedCirclesRef.current = {};
			if (bonesGraphicsRef.current) {
				bonesGraphicsRef.current.destroy();
				bonesGraphicsRef.current = null;
			}
			if (debugGraphicsRef.current) {
				debugGraphicsRef.current.destroy();
				debugGraphicsRef.current = null;
			}
			for (const container of regionFiltersRef.current) container.filters = [];
			regionFiltersRef.current.clear();
			if (spineInstanceRef.current && pixiAppRef.current) {
				pixiAppRef.current.stage.removeChild(spineInstanceRef.current);
				spineInstanceRef.current.destroy();
				spineInstanceRef.current = null;
			}
			// pixi keeps textures in its cache until they are destroyed
			for (const texture of new Set(pageTexturesRef.current)) texture.destroy();
			pageTexturesRef.current = [];
			for (const url of Object.values(filesDataRef.current)) URL.revokeObjectURL(url);
			filesDataRef.current = {};
			if (!files || files.length === 0) {
				setErrorMsg("Files not found");
				return;
			}
			try {
				const { jsonData, atlasText, fileURLs } = await readSpineFiles(files);
				filesDataRef.current = fileURLs;
				const { skeletonData, pageTextures } = await createSkeletonData(jsonData, atlasText, fileURLs);
				pageTexturesRef.current = pageTextures;
				createSpineAnimation(skeletonData);
			} catch (err) {
				console.error("Error loading spine files:", err);
				setErrorMsg("Error loading spine files: " + err.message);
			}
		},
		[updateSpinePosition, speedValue]
	);

	useEffect(() => {
		if (!pixiAppRef.current) return;
		const view = pixiAppRef.current.view;
		const onPointerDown = (e) => {
			if (e.button !== 0 || !spineInstanceRef.current) return;
			draggingRef.current = { startX: e.clientX, startY: e.clientY, origX: dragOffsetRef.current.x, origY: dragOffsetRef.current.y };
		};
		const onPointerMove = (e) => {
			if (!draggingRef.current) return;
			const dx = e.clientX - draggingRef.current.startX;
			const dy = e.clientY - draggingRef.current.startY;
			dragOffsetRef.current.x = draggingRef.current.origX + dx;
			dragOffsetRef.current.y = draggingRef.current.origY + dy;
			updateSpinePosition();
		};
		const onPointerUp = () => { draggingRef.current = null; };
		view.addEventListener("pointerdown", onPointerDown);
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", onPointerUp);
		return () => {
			view.removeEventListener("pointerdown", onPointerDown);
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", onPointerUp);
		};
	}, [updateSpinePosition]);

	const readEntryRecursive = (entry) => {
		return new Promise((resolve) => {
			if (entry.isFile) {
				entry.file((file) => {
					const path = entry.fullPath.replace(/^\//, "");
					const namedFile = new File([file], path, { type: file.type });
					resolve([namedFile]);
				}, () => resolve([]));
			} else if (entry.isDirectory) {
				const reader = entry.createReader();
				const allEntries = [];
				const readBatch = () => {
					reader.readEntries((entries) => {
						if (entries.length === 0) {
							Promise.all(allEntries.map(readEntryRecursive)).then((results) => resolve(results.flat()));
						} else {
							allEntries.push(...entries);
							readBatch();
						}
					}, () => resolve([]));
				};
				readBatch();
			} else {
				resolve([]);
			}
		});
	};

	const onDrop = useCallback(
		async (event) => {
			event.preventDefault();
			const items = event.dataTransfer.items;
			if (items && items.length > 0) {
				const entries = [];
				for (let i = 0; i < items.length; i++) {
					const entry = items[i].webkitGetAsEntry?.() || items[i].getAsEntry?.();
					if (entry) entries.push(entry);
				}
				if (entries.length > 0) {
					const allFiles = await Promise.all(entries.map(readEntryRecursive));
					const files = allFiles.flat();
					if (files.length > 0) {
						loadFiles(files);
						return;
					}
				}
			}
			loadFiles(event.dataTransfer.files);
		},
		[loadFiles]
	);

	const onFileInputChange = useCallback(
		(event) => {
			loadFiles(event.target.files);
			event.target.value = "";
		},
		[loadFiles]
	);

	const folderInputRef = useRef(null);

	const onFolderInputChange = useCallback(
		(event) => {
			const rawFiles = Array.from(event.target.files);
			const files = rawFiles.map((f) => {
				if (f.webkitRelativePath) {
					return new File([f], f.webkitRelativePath, { type: f.type });
				}
				return f;
			});
			if (files.length > 0) loadFiles(files);
			event.target.value = "";
		},
		[loadFiles]
	);

	const onAssetInputChange = (event) => {
		const assets = Array.from(event.target.files).map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
		if (assets.length > 0) {
			setSlotAssets((prev) => [...prev, ...assets]);
			changeSlotAsset(loadIntoSlotRef.current, assets[assets.length - 1].url);
		}
		event.target.value = "";
	};

	const startPanelResize = (e, startWidth, setWidth, direction) => {
		e.preventDefault();
		const startX = e.clientX;
		// the panel may grow only while the canvas keeps at least 200px
		// widths are kept at the normal UI size and drawn times uiScale
		const maxWidth = startWidth + (pixiContainerRef.current.clientWidth - 200) / uiScale;
		const onMove = (evt) => {
			const width = startWidth + ((evt.clientX - startX) * direction) / uiScale;
			setWidth(Math.max(150, Math.min(width, maxWidth)));
		};
		const onUp = () => {
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onUp);
		};
		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onUp);
	};

	const onDragOver = useCallback((event) => {
		event.preventDefault();
	}, []);

	const drawBones = useCallback(() => {
		if (!spineInstanceRef.current || !pixiAppRef.current) return;
		if (!bonesGraphicsRef.current) {
			bonesGraphicsRef.current = new Graphics();
			pixiAppRef.current.stage.addChild(bonesGraphicsRef.current);
		}
		const g = bonesGraphicsRef.current;
		g.clear();
		const spine = spineInstanceRef.current;
		const bones = spine.skeleton.bones;
		const selected = selectedBonesRef.current;
		for (const bone of bones) {
			if (!bone.parent) continue;
			const startX = bone.parent.worldX;
			const startY = bone.parent.worldY;
			const endX = bone.worldX;
			const endY = bone.worldY;
			const wt = spine.worldTransform;
			const sx = wt.a * startX + wt.c * startY + wt.tx;
			const sy = wt.b * startX + wt.d * startY + wt.ty;
			const ex = wt.a * endX + wt.c * endY + wt.tx;
			const ey = wt.b * endX + wt.d * endY + wt.ty;
			const isSelected = selected.has(bone.data.name);
			const lineColor = isSelected ? 0xffff00 : 0x00ff00;
			const dotColor = isSelected ? 0xff6600 : 0xff0000;
			const thickness = isSelected ? 3 : 2;
			g.lineStyle(thickness, lineColor, 0.8);
			g.moveTo(sx, sy);
			g.lineTo(ex, ey);
			g.lineStyle(0);
			g.beginFill(dotColor, 0.9);
			g.drawCircle(ex, ey, isSelected ? 4 : 3);
			g.endFill();
		}
	}, []);

	useEffect(() => {
		if (!pixiAppRef.current) return;
		if (debugMode && showBones && spineInstanceRef.current) {
			const ticker = pixiAppRef.current.ticker;
			ticker.add(drawBones);
			return () => {
				ticker.remove(drawBones);
				if (bonesGraphicsRef.current) bonesGraphicsRef.current.clear();
			};
		} else {
			if (bonesGraphicsRef.current) bonesGraphicsRef.current.clear();
		}
	}, [debugMode, showBones, drawBones]);

	const drawDebugEntities = useCallback(() => {
		if (!spineInstanceRef.current || !pixiAppRef.current) return;
		if (!debugGraphicsRef.current) {
			debugGraphicsRef.current = new Graphics();
			pixiAppRef.current.stage.addChild(debugGraphicsRef.current);
		}
		const g = debugGraphicsRef.current;
		g.clear();
		const spine = spineInstanceRef.current;
		const wt = spine.worldTransform;
		const sel = selectedDebugEntitiesRef.current;
		const px = (x, y) => wt.a * x + wt.c * y + wt.tx;
		const py = (x, y) => wt.b * x + wt.d * y + wt.ty;

		for (const slot of spine.skeleton.slots) {
			const att = slot.bone.active ? slot.getAttachment() : null;
			const key = att ? `${slot.data.name}/${att.name}` : "";

			// highlight is kept per slot, so it goes away when the slot shows another attachment
			const container = spine.slotContainers[slot.data.index];
			const highlight = att?.type === 0 && sel.regionAttachments.has(key);
			if (highlight && !regionFiltersRef.current.has(container)) {
				const cm = new filters.ColorMatrixFilter();
				// = desaturate + brightness 2 in one matrix; pixi's multiply mode corrupts the matrix
				cm.greyscale(2 / 3);
				container.filters = [cm];
				regionFiltersRef.current.add(container);
			} else if (!highlight && regionFiltersRef.current.has(container)) {
				container.filters = [];
				regionFiltersRef.current.delete(container);
			}
			if (!att) continue;

			if (att.type === 1 && sel.boundingBoxes.has(key)) {
				const v = new Float32Array(att.worldVerticesLength);
				att.computeWorldVertices(slot, 0, att.worldVerticesLength, v, 0, 2);
				g.lineStyle(2, 0xffff00, 0.8);
				g.moveTo(px(v[0], v[1]), py(v[0], v[1]));
				for (let i = 2; i < v.length; i += 2) g.lineTo(px(v[i], v[i + 1]), py(v[i], v[i + 1]));
				g.lineTo(px(v[0], v[1]), py(v[0], v[1]));
			}

			if (att.type === 2 && sel.meshes.has(key)) {
				const v = new Float32Array(att.worldVerticesLength);
				att.computeWorldVertices(slot, 0, att.worldVerticesLength, v, 0, 2);
				const tris = att.triangles;
				if (tris) {
					g.lineStyle(1, 0xffaa00, 0.4);
					for (let i = 0; i < tris.length; i += 3) {
						const a = tris[i] * 2, b = tris[i + 1] * 2, c = tris[i + 2] * 2;
						g.moveTo(px(v[a], v[a + 1]), py(v[a], v[a + 1]));
						g.lineTo(px(v[b], v[b + 1]), py(v[b], v[b + 1]));
						g.lineTo(px(v[c], v[c + 1]), py(v[c], v[c + 1]));
						g.lineTo(px(v[a], v[a + 1]), py(v[a], v[a + 1]));
					}
				}
				let hull = att.hullLength;
				if (hull > 0) {
					hull = (hull >> 1) * 2;
					g.lineStyle(2, 0x00ffff, 0.8);
					g.moveTo(px(v[hull - 2], v[hull - 1]), py(v[hull - 2], v[hull - 1]));
					for (let i = 0; i < hull; i += 2) g.lineTo(px(v[i], v[i + 1]), py(v[i], v[i + 1]));
				}
			}

			if (att.type === 4 && sel.paths.has(key)) {
				const v = new Float32Array(att.worldVerticesLength);
				att.computeWorldVertices(slot, 0, att.worldVerticesLength, v, 0, 2);
				g.lineStyle(2, 0xff0000, 0.8);
				let cx = v[2], cy = v[3];
				if (att.closed) {
					g.moveTo(px(cx, cy), py(cx, cy));
					g.bezierCurveTo(px(v[0], v[1]), py(v[0], v[1]),
						px(v[v.length - 2], v[v.length - 1]), py(v[v.length - 2], v[v.length - 1]),
						px(v[v.length - 4], v[v.length - 3]), py(v[v.length - 4], v[v.length - 3]));
				}
				for (let i = 4; i < v.length - 4; i += 6) {
					g.moveTo(px(cx, cy), py(cx, cy));
					g.bezierCurveTo(px(v[i], v[i + 1]), py(v[i], v[i + 1]),
						px(v[i + 2], v[i + 3]), py(v[i + 2], v[i + 3]),
						px(v[i + 4], v[i + 5]), py(v[i + 4], v[i + 5]));
					cx = v[i + 4]; cy = v[i + 5];
				}
			}

			if (att.type === 6 && sel.clipping.has(key)) {
				const v = new Float32Array(att.worldVerticesLength);
				att.computeWorldVertices(slot, 0, att.worldVerticesLength, v, 0, 2);
				g.lineStyle(2, 0xff00ff, 0.8);
				g.moveTo(px(v[0], v[1]), py(v[0], v[1]));
				for (let i = 2; i < v.length; i += 2) g.lineTo(px(v[i], v[i + 1]), py(v[i], v[i + 1]));
				g.lineTo(px(v[0], v[1]), py(v[0], v[1]));
			}
		}
	}, []);

	const clearRegionFilters = useCallback(() => {
		for (const container of regionFiltersRef.current) container.filters = [];
		regionFiltersRef.current.clear();
	}, []);

	useEffect(() => {
		if (!pixiAppRef.current || !debugMode) {
			if (debugGraphicsRef.current) debugGraphicsRef.current.clear();
			clearRegionFilters();
			return;
		}
		const sel = selectedDebugEntitiesRef.current;
		const hasAny = sel.regionAttachments.size > 0 || sel.meshes.size > 0 ||
			sel.paths.size > 0 || sel.boundingBoxes.size > 0 || sel.clipping.size > 0;
		if (hasAny && spineInstanceRef.current) {
			const ticker = pixiAppRef.current.ticker;
			ticker.add(drawDebugEntities);
			return () => {
				ticker.remove(drawDebugEntities);
				if (debugGraphicsRef.current) debugGraphicsRef.current.clear();
				clearRegionFilters();
			};
		} else {
			if (debugGraphicsRef.current) debugGraphicsRef.current.clear();
			clearRegionFilters();
		}
	}, [debugMode, selectedDebugEntities, drawDebugEntities, clearRegionFilters]);

	const toggleDebugEntity = (type, name) => {
		setSelectedDebugEntities((prev) => {
			const next = { ...prev, [type]: new Set(prev[type]) };
			if (next[type].has(name)) next[type].delete(name);
			else next[type].add(name);
			selectedDebugEntitiesRef.current = next;
			return next;
		});
	};

	const resetTimeline = (animName) => {
		const animation = spineInstanceRef.current?.skeleton.data.findAnimation(animName);
		const dur = animation?.duration || 0;
		setAnimDuration(dur);
		// only event timelines have "events"
		setAnimEvents(animation ? animation.timelines.flatMap((timeline) => timeline.events || []) : []);
		setTrimStart(0);
		setTrimEnd(dur);
		trimStartRef.current = 0;
		trimEndRef.current = dur;
		setTrimEnabled(false);
		trimEnabledRef.current = false;
	};

	const createSpineAnimation = (skeletonData) => {
		if (!pixiAppRef.current) return;
		try {
			const skins = skeletonData.skins.map((skin) => skin.name);
			setAvailableSkins(skins);
			setSelectedSkin(skins[0] || "");
			const spineAnimation = createSpine(skeletonData);

			// pixi-spine updates slots inside update() during render, so slot overrides run right after it
			const origUpdate = spineAnimation.update.bind(spineAnimation);
			spineAnimation.update = (dt) => {
				origUpdate(dt);
				updateSlots();
			};

			spineAnimation.autoUpdate = false;
			spineAnimation.x = pixiAppRef.current.screen.width / 2;
			spineAnimation.y = pixiAppRef.current.screen.height / 2;
			spineAnimation.scale.set(scaleValue);
			spineInstanceRef.current = spineAnimation;
			pixiAppRef.current.stage.addChild(spineAnimation);
			if (skeletonData.animations.length > 0) {
				const animName = skeletonData.animations[0].name;
				spineAnimation.state.setAnimation(0, animName, true);
				setAnimationPlaying(true);
				setAvailableAnimations(skeletonData.animations.map((anim) => anim.name));
				setSelectedAnimation(animName);
				spineAnimation.state.timeScale = speedValue;
				resetTimeline(animName);
			}
			spineAnimation.autoUpdate = true;
			requestAnimationFrame(() => {
				try {
					spineAnimation.skeleton.updateWorldTransform();
					const bounds = spineAnimation.getLocalBounds();
					spineAnimation.pivot.set(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
				} catch (e) {
					console.warn("Deferred bounds calculation failed, using fallback positioning:", e);
				}
				updateSpinePosition();
			});
			const names = skeletonData.bones.map((b) => b.name);
			setBoneNames(names);
			const entities = { regionAttachments: [], meshes: [], paths: [], boundingBoxes: [], clipping: [] };
			const seen = new Set();
			for (const skin of skeletonData.skins) {
				if (skin.attachments) {
					for (let si = 0; si < skin.attachments.length; si++) {
						const slotAtts = skin.attachments[si];
						if (!slotAtts) continue;
						const slotName = skeletonData.slots[si] ? skeletonData.slots[si].name : `slot_${si}`;
						for (const attName in slotAtts) {
							const att = slotAtts[attName];
							const key = `${slotName}/${attName}`;
							if (seen.has(key)) continue;
							seen.add(key);
							if (att.type === 0) entities.regionAttachments.push(key);
							else if (att.type === 1) entities.boundingBoxes.push(key);
							else if (att.type === 2) entities.meshes.push(key);
							else if (att.type === 4) entities.paths.push(key);
							else if (att.type === 6) entities.clipping.push(key);
						}
					}
				}
			}
			setDebugEntities(entities);
			spineAnimation.state.addListener({
				event: (entry, event) => {
					const item = { id: eventIdRef.current++, track: entry.trackIndex, animation: entry.animation.name, name: event.data.name, time: event.time, values: getEventValues(event) };
					setEventLog((prev) => [item, ...prev].slice(0, 20));
				},
				complete: (entry) => {
					// the listener gets every track, and a looping entry fires on every loop
					if (entry.trackIndex !== 0) return;
					const queue = animationQueueRef.current;
					if (queue.length === 0) return;
					const nextIdx = queueIndexRef.current + 1;
					if (nextIdx < queue.length) {
						queueIndexRef.current = nextIdx;
						setQueueIndex(nextIdx);
						setSelectedAnimation(queue[nextIdx]);
						const isLast = nextIdx === queue.length - 1;
						spineAnimation.state.setAnimation(0, queue[nextIdx], isLast && !queueLoopRef.current);
						resetTimeline(queue[nextIdx]);
					} else if (queueLoopRef.current) {
						queueIndexRef.current = 0;
						setQueueIndex(0);
						setSelectedAnimation(queue[0]);
						spineAnimation.state.setAnimation(0, queue[0], false);
						resetTimeline(queue[0]);
					}
					// else: the last item keeps looping
				}
			});
			setSpineLoaded(true);
		} catch (err) {
			console.error("Error creating Spine animation:", err);
			setErrorMsg("Error creating Spine animation: " + err.message);
		}
	};

	const handleSkinSelect = (e) => {
		const skinName = e.target.value;
		setSelectedSkin(skinName);
		if (spineInstanceRef.current) {
			const skeleton = spineInstanceRef.current.skeleton;
			const skin = skeleton.data.skins.find((s) => s.name === skinName);
			if (skin) {
				skeleton.setSkin(skin);
				skeleton.setSlotsToSetupPose();
				centerSpine();
			} else {
				console.warn(`Skin "${skinName}" not found.`);
			}
		}
	};

	const toggleAnimation = () => {
		if (!spineInstanceRef.current) return;
		const state = spineInstanceRef.current.state;
		if (animationPlaying) {
			state.timeScale = 0;
			setAnimationPlaying(false);
		} else {
			state.timeScale = speedValue;
			setAnimationPlaying(true);
		}
	};

	const handleAnimationSelect = (e) => {
		const animName = e.target.value;
		setSelectedAnimation(animName);
		queueIndexRef.current = -1;
		setQueueIndex(-1);
		if (spineInstanceRef.current) {
			const loop = animationQueueRef.current.length === 0;
			spineInstanceRef.current.state.setAnimation(0, animName, loop);
			spineInstanceRef.current.state.timeScale = speedValue;
			centerSpine();
			setAnimationPlaying(true);
			resetTimeline(animName);
		}
	};

	const addToQueue = (animName) => {
		const newQueue = [...animationQueueRef.current, animName];
		animationQueueRef.current = newQueue;
		setAnimationQueue(newQueue);
		if (spineInstanceRef.current) {
			const current = spineInstanceRef.current.state.getCurrent(0);
			if (current) current.loop = false;
		}
	};

	const removeFromQueue = (index) => {
		const newQueue = animationQueueRef.current.filter((_, i) => i !== index);
		animationQueueRef.current = newQueue;
		setAnimationQueue(newQueue);
		let newIdx = queueIndexRef.current;
		if (index < newIdx) newIdx--;
		else if (index === newIdx && newIdx >= newQueue.length) newIdx = newQueue.length - 1;
		if (newQueue.length === 0) {
			queueIndexRef.current = -1;
			setQueueIndex(-1);
			if (spineInstanceRef.current) {
				spineInstanceRef.current.state.setAnimation(0, selectedAnimation, true);
			}
		} else {
			queueIndexRef.current = newIdx;
			setQueueIndex(newIdx);
		}
	};

	const clearQueue = () => {
		animationQueueRef.current = [];
		setAnimationQueue([]);
		queueIndexRef.current = -1;
		setQueueIndex(-1);
		if (spineInstanceRef.current) {
			spineInstanceRef.current.state.setAnimation(0, selectedAnimation, true);
		}
	};

	const toggleQueueLoop = () => {
		const next = !queueLoopRef.current;
		queueLoopRef.current = next;
		setQueueLoop(next);
	};

	const handleScrub = (time) => {
		if (!spineInstanceRef.current) return;
		const track = spineInstanceRef.current.state.getCurrent(0);
		if (!track) return;
		const clamped = Math.max(0, Math.min(time, animDuration));
		track.trackTime = clamped;
	};

	const handleTrimStartChange = (val) => {
		const v = Math.max(0, Math.min(val, trimEnd));
		setTrimStart(v);
		trimStartRef.current = v;
	};

	const handleTrimEndChange = (val) => {
		const v = Math.max(trimStart, Math.min(val, animDuration));
		setTrimEnd(v);
		trimEndRef.current = v;
	};

	const handleTrimToggle = () => {
		const next = !trimEnabledRef.current;
		trimEnabledRef.current = next;
		setTrimEnabled(next);
	};

	const addTrack = () => {
		if (!spineInstanceRef.current || availableAnimations.length === 0) return;
		const usedIndices = additionalTracks.map((t) => t.trackIndex);
		let nextIndex = 1;
		while (usedIndices.includes(nextIndex)) nextIndex++;
		const animName = availableAnimations[0];
		spineInstanceRef.current.state.setAnimation(nextIndex, animName, true);
		setAdditionalTracks((prev) => [...prev, { trackIndex: nextIndex, animation: animName, loop: true, alpha: 1.0, mixDuration: 0 }]);
	};

	const removeTrack = (trackIndex) => {
		if (spineInstanceRef.current) {
			spineInstanceRef.current.state.clearTrack(trackIndex);
		}
		setAdditionalTracks((prev) => prev.filter((t) => t.trackIndex !== trackIndex));
	};

	const updateTrackAnimation = (trackIndex, animName) => {
		if (!spineInstanceRef.current) return;
		const track = additionalTracks.find((t) => t.trackIndex === trackIndex);
		const loop = track ? track.loop : true;
		const entry = spineInstanceRef.current.state.setAnimation(trackIndex, animName, loop);
		const alpha = track ? track.alpha : 1.0;
		const mixDur = track ? track.mixDuration : 0;
		if (entry) {
			entry.alpha = alpha;
			entry.mixDuration = mixDur;
		}
		setAdditionalTracks((prev) => prev.map((t) => t.trackIndex === trackIndex ? { ...t, animation: animName } : t));
	};

	const toggleTrackLoop = (trackIndex) => {
		setAdditionalTracks((prev) => prev.map((t) => {
			if (t.trackIndex !== trackIndex) return t;
			const newLoop = !t.loop;
			if (spineInstanceRef.current) {
				const current = spineInstanceRef.current.state.getCurrent(trackIndex);
				if (current) current.loop = newLoop;
			}
			return { ...t, loop: newLoop };
		}));
	};

	const updateTrackAlpha = (trackIndex, alpha) => {
		if (spineInstanceRef.current) {
			const current = spineInstanceRef.current.state.getCurrent(trackIndex);
			if (current) current.alpha = alpha;
		}
		setAdditionalTracks((prev) => prev.map((t) => t.trackIndex === trackIndex ? { ...t, alpha } : t));
	};

	const updateTrackMixDuration = (trackIndex, mixDuration) => {
		if (spineInstanceRef.current) {
			const current = spineInstanceRef.current.state.getCurrent(trackIndex);
			if (current) current.mixDuration = mixDuration;
		}
		setAdditionalTracks((prev) => prev.map((t) => t.trackIndex === trackIndex ? { ...t, mixDuration } : t));
	};

	const handleSlotVisibilityChange = (slotName, visible) => {
		if (attachedCirclesRef.current[slotName]) {
			attachedCirclesRef.current[slotName].visible = visible;
		}
	};

	const createMarkerContent = (slotName, assetUrl) => {
		// bone space is y-up (pixi-spine yDown), so content is flipped like region sprites
		let content;
		if (assetUrl) {
			content = new Container();
			const sprite = Sprite.from(assetUrl);
			sprite.anchor.set(0.5);
			sprite.scale.y = -1;
			content.addChild(sprite);
		} else {
			content = new Graphics();
			const circleRadius = 200;
			content.beginFill(0xFBF8FF);
			content.drawCircle(0, 0, circleRadius);
			content.endFill();
			const fontSize = circleRadius * 2 * 0.2;
			const text = new Text(slotName, {
				fontFamily: "Arial",
				fontSize: fontSize,
				fill: "#ea8510",
				align: "center",
				wordWrap: true,
				wordWrapWidth: circleRadius * 2
			});
			text.anchor.set(0.5);
			text.scale.y = -1;
			content.addChild(text);
		}
		content.scale.set(circleScaleValue);
		return content;
	};

	const changeAttachedSlot = (slotName, changes) => {
		const next = attachedSlotsRef.current.map((item) => (item.slotName === slotName ? { ...item, ...changes } : item));
		attachedSlotsRef.current = next;
		setAttachedSlots(next);
	};

	const changeSlotAsset = (slotName, assetUrl) => {
		const marker = attachedCirclesRef.current[slotName];
		for (const child of marker.removeChildren()) child.destroy({ children: true });
		marker.addChild(createMarkerContent(slotName, assetUrl));
		changeAttachedSlot(slotName, { assetUrl });
	};

	const addCircleToSlot = (slotName) => {
		if (!spineInstanceRef.current) return;
		if (attachedCirclesRef.current[slotName]) return;
		// the outer container follows the bone (see updateSlots), the content inside keeps the user scale
		const marker = new Container();
		marker.addChild(createMarkerContent(slotName, ""));
		attachedCirclesRef.current[slotName] = marker;
		const next = [...attachedSlotsRef.current, { slotName, assetUrl: "", mode: slotMode }];
		attachedSlotsRef.current = next;
		setAttachedSlots(next);
	};

	const removeCircleFromSlot = (slotName) => {
		if (!spineInstanceRef.current) return;
		const circle = attachedCirclesRef.current[slotName];
		if (circle) {
			circle.destroy({ children: true });
			delete attachedCirclesRef.current[slotName];
			const next = attachedSlotsRef.current.filter((item) => item.slotName !== slotName);
			attachedSlotsRef.current = next;
			setAttachedSlots(next);
		}
	};

	const toggleSlotHidden = (slotName) => {
		setHiddenSlots((prev) => {
			const next = new Set(prev);
			if (next.has(slotName)) next.delete(slotName);
			else next.add(slotName);
			hiddenSlotsRef.current = next;
			return next;
		});
	};

	const toggleBoneSelection = (boneName) => {
		setSelectedBones((prev) => {
			const next = new Set(prev);
			if (next.has(boneName)) next.delete(boneName);
			else next.add(boneName);
			selectedBonesRef.current = next;
			return next;
		});
	};

	const allSlots = spineInstanceRef.current
		? spineInstanceRef.current.skeleton.slots.map((slot) => slot.data.name)
		: [];
	const filteredSlots = allSlots.filter((slot) =>
		slot.toLowerCase().includes(slotFilter.toLowerCase())
	);
	const unAttachedSlots = filteredSlots.filter((slot) => !attachedSlots.some((item) => item.slotName === slot));
	const assetOptions = [
		<option key="" value="">Circle</option>,
		...slotAssets.map((asset) => <option key={asset.url} value={asset.url}>{asset.name}</option>)
	];
	const slotHideButton = (slotName) => (
		<button style={styles.queueClearButton} onClick={() => toggleSlotHidden(slotName)} title="Hide the whole slot">
			{hiddenSlots.has(slotName) ? "Show" : "Hide"}
		</button>
	);

	const filteredBones = boneNames.filter((name) =>
		name.toLowerCase().includes(boneFilter.toLowerCase())
	);

	const entityHighlightColors = {
		regionAttachments: { color: "#00ff00", bg: "rgba(0,255,0,0.15)" },
		meshes: { color: "#00ffff", bg: "rgba(0,255,255,0.15)" },
		paths: { color: "#ff0000", bg: "rgba(255,0,0,0.15)" },
		boundingBoxes: { color: "#ffff00", bg: "rgba(255,255,0,0.15)" },
		clipping: { color: "#ff00ff", bg: "rgba(255,0,255,0.15)" }
	};
	const entityHighlight = entityHighlightColors[debugEntityType] || { color: "#ffffff", bg: "rgba(255,255,255,0.15)" };
	const filteredDebugList = (debugEntities[debugEntityType] || []).filter((name) =>
		name.toLowerCase().includes(debugFilter.toLowerCase())
	);

	const playPauseButtonStyle = {
		...styles.fullWidthButton,
		backgroundColor: animationPlaying ? styles.pauseButtonColor : styles.playButtonColor
	};

	return (
		<div style={styles.wrapper}>
			<input
				ref={fileInputRef}
				type="file"
				multiple
				accept=".json,.atlas,.png,.jpg,.jpeg,.webp"
				style={{ display: "none" }}
				onChange={onFileInputChange}
			/>
			<input
				ref={folderInputRef}
				type="file"
				webkitdirectory=""
				directory=""
				style={{ display: "none" }}
				onChange={onFolderInputChange}
			/>
			<input
				ref={assetInputRef}
				type="file"
				multiple
				accept="image/*"
				style={{ display: "none" }}
				onChange={onAssetInputChange}
			/>
			<header style={styles.header}>
				<div style={styles.headerTabs}>
					<button style={styles.headerTab(tab === "viewer")} onClick={() => setTab("viewer")}>Spine Viewer</button>
					<button style={styles.headerTab(tab === "constructor")} onClick={() => setTab("constructor")}>Scene Constructor</button>
					<button style={styles.headerTab(tab === "particles")} onClick={() => setTab("particles")}>Particle Editor</button>
				</div>
				<div style={styles.headerRight}>
					<label style={styles.uiScaleLabel} title="Interface size; double-click for 100%">
						UI {Math.round(uiScale * 100)}%
						<input
							type="range"
							min={MIN_UI_SCALE}
							max={MAX_UI_SCALE}
							step={0.05}
							value={uiScale}
							onChange={(e) => changeUiScale(parseFloat(e.target.value))}
							onDoubleClick={() => changeUiScale(1)}
							style={styles.uiScaleSlider}
							aria-label="Interface size"
						/>
					</label>
					<span style={styles.currentThemeText}>{theme === "dark" ? "Dark" : "Light"}</span>
					<ThemeToggle theme={theme} styles={styles} toggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))} />
				</div>
			</header>
			<div style={{ ...styles.mainContent, display: tab === "viewer" ? "flex" : "none" }}>
				{debugMode && spineLoaded && (
					<div style={{ ...styles.debugPanel, width: debugPanelWidth * uiScale }}>
						<div style={{ ...styles.resizeHandle, right: 0 }} onMouseDown={(e) => startPanelResize(e, debugPanelWidth, setDebugPanelWidth, 1)} />
						<select style={styles.animationsSelect} value={debugEntityType} onChange={(e) => { setDebugEntityType(e.target.value); setDebugFilter(""); }}>
							<option value="slots">Slots ({allSlots.length})</option>
							<option value="bones">Bones ({boneNames.length})</option>
							<option value="regionAttachments">Regions ({debugEntities.regionAttachments.length})</option>
							<option value="meshes">Meshes ({debugEntities.meshes.length})</option>
							<option value="paths">Paths ({debugEntities.paths.length})</option>
							<option value="boundingBoxes">Bounding Boxes ({debugEntities.boundingBoxes.length})</option>
							<option value="clipping">Clipping ({debugEntities.clipping.length})</option>
						</select>
						{debugEntityType === "bones" && (
							<>
								<label style={{ ...styles.bonesCheckboxLabel, marginBottom: "4px" }}>
									<input type="checkbox" checked={showBones} onChange={(e) => setShowBones(e.target.checked)} />
									Show bones
								</label>
								<input type="text" placeholder="Filter bones..." value={boneFilter} onChange={(e) => setBoneFilter(e.target.value)} style={styles.animationsSelect} />
								<div style={styles.bonesList}>
									{filteredBones.map((name) => (
										<div
											key={name}
											style={{
												...styles.boneItem,
												backgroundColor: selectedBones.has(name) ? "rgba(255,255,0,0.15)" : "transparent",
												borderLeft: selectedBones.has(name) ? "3px solid #ffff00" : "3px solid #00ff00"
											}}
											onClick={() => toggleBoneSelection(name)}
										>
											{name}
										</div>
									))}
								</div>
							</>
						)}
						{debugEntityType === "slots" && (
							<>
								<input type="text" placeholder="Filter slots..." value={slotFilter} onChange={(e) => setSlotFilter(e.target.value)} style={styles.animationsSelect} />
								<div style={styles.debugSlotScaleRow}>
									<select style={styles.animationsSelect} value={slotMode} onChange={(e) => setSlotMode(e.target.value)} title="How + puts the asset into a slot">
										<option value="add">Add on top of slot</option>
										<option value="replace">Replace slot art</option>
									</select>
									<label style={styles.sliderLabel}>Asset Scale: {circleScaleValue.toFixed(2)}</label>
									<input type="range" min="0.01" max="2" step="0.01" value={circleScaleValue} onChange={handleCircleScaleChange} style={styles.input} />
								</div>
								{attachedSlots.length > 0 && (
									<div style={styles.debugAttachedSlots}>
										{attachedSlots.map((item) => (
											<div key={item.slotName} style={styles.trackItem}>
												<div style={styles.trackItemHeader}>
													<span style={{ ...styles.trackLabel, opacity: hiddenSlots.has(item.slotName) ? 0.4 : 1 }}>{item.slotName}</span>
													<div style={styles.attachedSlotControls}>
														{slotHideButton(item.slotName)}
														<input type="checkbox" title="Show asset" defaultChecked={attachedCirclesRef.current[item.slotName]?.visible !== false} onChange={(e) => handleSlotVisibilityChange(item.slotName, e.target.checked)} />
														<button style={styles.queueRemoveButton} onClick={() => removeCircleFromSlot(item.slotName)} title="Remove asset">×</button>
													</div>
												</div>
												<div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
													<select style={{ ...styles.animationsSelect, margin: 0, minWidth: 0 }} value={item.assetUrl} onChange={(e) => changeSlotAsset(item.slotName, e.target.value)}>
														{assetOptions}
													</select>
													<button
														style={styles.queueClearButton}
														onClick={() => {
															loadIntoSlotRef.current = item.slotName;
															assetInputRef.current?.click();
														}}
														title="Load an image into this slot"
													>Load…</button>
													<select style={{ ...styles.animationsSelect, margin: 0, minWidth: 0 }} value={item.mode} onChange={(e) => changeAttachedSlot(item.slotName, { mode: e.target.value })}>
														<option value="add">Add</option>
														<option value="replace">Replace</option>
													</select>
												</div>
											</div>
										))}
									</div>
								)}
								<div style={styles.bonesList}>
									{unAttachedSlots.map((slotName) => (
										<div key={slotName} style={styles.slotItem}>
											<span style={{ opacity: hiddenSlots.has(slotName) ? 0.4 : 1 }}>{slotName}</span>
											<div style={styles.attachedSlotControls}>
												{slotHideButton(slotName)}
												<button style={styles.unattachedButton} onClick={() => addCircleToSlot(slotName)} title="Add a circle to this slot">+</button>
											</div>
										</div>
									))}
								</div>
							</>
						)}
						{["regionAttachments", "meshes", "paths", "boundingBoxes", "clipping"].includes(debugEntityType) && (
							<>
								<div style={{ display: "flex", gap: "4px", marginBottom: "4px" }}>
									<button style={styles.queueClearButton} onClick={() => {
										const all = debugEntities[debugEntityType] || [];
										const allSet = new Set(all);
										setSelectedDebugEntities((prev) => {
											const next = { ...prev, [debugEntityType]: allSet };
											selectedDebugEntitiesRef.current = next;
											return next;
										});
									}}>All</button>
									<button style={styles.queueClearButton} onClick={() => {
										setSelectedDebugEntities((prev) => {
											const next = { ...prev, [debugEntityType]: new Set() };
											selectedDebugEntitiesRef.current = next;
											return next;
										});
									}}>None</button>
								</div>
								<input type="text" placeholder="Filter..." value={debugFilter} onChange={(e) => setDebugFilter(e.target.value)} style={styles.animationsSelect} />
								<div style={styles.bonesList}>
									{filteredDebugList.map((name) => {
										const isSelected = selectedDebugEntities[debugEntityType]?.has(name);
										return (
											<div key={name} style={{
												...styles.boneItem,
												backgroundColor: isSelected ? entityHighlight.bg : "transparent",
												borderLeft: `3px solid ${isSelected ? entityHighlight.color : "transparent"}`
											}} onClick={() => toggleDebugEntity(debugEntityType, name)}>
												{name}
											</div>
										);
									})}
								</div>
							</>
						)}
					</div>
				)}
				<div style={styles.leftColumn}>
					<div style={styles.dropZone} onDrop={onDrop} onDragOver={onDragOver}>
						{!spineLoaded && (
							<div style={styles.dropOverlay}>
								<p style={styles.dropText}>
									Drag and drop Spine files or folder here
								</p>
								<p style={{ ...styles.dropText, fontSize: "10px", marginTop: "4px", opacity: 0.7 }}>
									JSON + Atlas + Images or JSON + Images
								</p>
								<p style={{ ...styles.dropText, fontSize: "11px", marginTop: "4px" }}>or</p>
								<div style={{ display: "flex", gap: "8px" }}>
									<button style={styles.openFileButton} onClick={() => fileInputRef.current?.click()}>
										Open Files
									</button>
									<button style={styles.openFileButton} onClick={() => folderInputRef.current?.click()}>
										Open Folder
									</button>
								</div>
							</div>
						)}
						<div ref={pixiContainerRef} style={styles.pixiContainer} />
						{spineLoaded && (						<div ref={fpsRef} style={styles.fpsCounter} />
					)}
					{spineLoaded && (							<div style={styles.canvasControls}>
							<button style={styles.canvasPauseButton} onClick={toggleAnimation} title={animationPlaying ? "Pause" : "Play"}>
								{animationPlaying ? "⏸" : "▶"}
							</button>
							<button style={styles.openFileButton} onClick={() => fileInputRef.current?.click()} title="Open Files">
								📂
							</button>
							<button style={styles.openFileButton} onClick={() => folderInputRef.current?.click()} title="Open Folder">
								📁
							</button>

								<label style={styles.bonesCheckboxLabel}>
									<input
										type="checkbox"
										checked={debugMode}
										onChange={(e) => setDebugMode(e.target.checked)}
									/>
									Debug
								</label>
							</div>
						)}
						{errorMsg && <p style={{ zIndex: 3, position: "relative" }}>{errorMsg}</p>}
					</div>
				</div>
				<div style={{ ...styles.sidebar, width: sidebarWidth * uiScale }}>
					<div style={{ ...styles.resizeHandle, left: 0 }} onMouseDown={(e) => startPanelResize(e, sidebarWidth, setSidebarWidth, -1)} />
					<div style={styles.fixedArea}>
						<h3 style={styles.sectionHeader}>Animation</h3>
						<select style={styles.animationsSelect} value={selectedAnimation} onChange={handleAnimationSelect}>
							{availableAnimations.map((animName, idx) => (
								<option key={idx} value={animName}>
									{animName}
								</option>
							))}
						</select>
						{availableAnimations.length > 0 && (
							<div style={styles.queueSection}>
								<div style={styles.queueHeader}>
									<span style={styles.sliderLabel}>Queue</span>
								<div style={{ display: 'flex', gap: `${4}px` }}>
									<button style={{ ...styles.queueClearButton, color: queueLoop ? '#4caf50' : styles.queueClearButton.color }} onClick={toggleQueueLoop} title="Loop queue">⟳</button>
									{animationQueue.length > 0 && (
										<button style={styles.queueClearButton} onClick={clearQueue}>Clear</button>
									)}
								</div>
								</div>
								{animationQueue.length > 0 && (
									<div style={styles.queueList}>
										{animationQueue.map((animName, idx) => (
											<div key={idx} style={{
												...styles.queueItem,
												backgroundColor: idx === queueIndex ? "rgba(76,175,80,0.2)" : "transparent",
												borderLeft: idx === queueIndex ? "3px solid #4caf50" : "3px solid transparent",
												paddingLeft: "4px"
											}}>
												<span style={styles.queueItemIndex}>{idx + 1}.</span>
												<span style={styles.queueItemName}>{animName}</span>
												<button style={styles.queueRemoveButton} onClick={() => removeFromQueue(idx)}>×</button>
											</div>
										))}
									</div>
								)}
								<select style={styles.animationsSelect} defaultValue="" onChange={(e) => { if (e.target.value) { addToQueue(e.target.value); e.target.value = ""; } }}>
									<option value="" disabled>+ Add to queue...</option>
									{availableAnimations.map((animName, idx) => (
										<option key={idx} value={animName}>{animName}</option>
									))}
								</select>
							</div>
						)}
						{availableAnimations.length > 0 && (
							<div style={styles.queueSection}>
								<div style={styles.queueHeader}>
									<span style={styles.sliderLabel}>Tracks</span>
									<button style={styles.queueClearButton} onClick={addTrack}>+ Add</button>
								</div>
								{additionalTracks.map((track) => (
									<div key={track.trackIndex} style={styles.trackItem}>
										<div style={styles.trackItemHeader}>
											<span style={styles.trackLabel}>Track {track.trackIndex}</span>
											<div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
												<button
													style={{ ...styles.queueClearButton, color: track.loop ? "#4caf50" : styles.queueClearButton.color }}
													onClick={() => toggleTrackLoop(track.trackIndex)}
													title="Toggle loop"
												>⟳</button>
												<button style={styles.queueRemoveButton} onClick={() => removeTrack(track.trackIndex)}>×</button>
											</div>
										</div>
										<select
											style={{ ...styles.animationsSelect, marginTop: "2px", marginBottom: "2px" }}
											value={track.animation}
											onChange={(e) => updateTrackAnimation(track.trackIndex, e.target.value)}
										>
											{availableAnimations.map((animName, idx) => (
												<option key={idx} value={animName}>{animName}</option>
											))}
										</select>
										<div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
											<span style={styles.trackAlphaLabel}>Alpha</span>
											<input
												type="range"
												min="0"
												max="1"
												step="0.01"
												value={track.alpha}
												onChange={(e) => updateTrackAlpha(track.trackIndex, parseFloat(e.target.value))}
												style={{ flex: 1 }}
											/>
											<span style={styles.trackAlphaValue}>{track.alpha.toFixed(2)}</span>
										</div>
										<div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
											<span style={styles.trackAlphaLabel}>Mix</span>
											<input
												type="range"
												min="0"
												max="2"
												step="0.01"
												value={track.mixDuration}
												onChange={(e) => updateTrackMixDuration(track.trackIndex, parseFloat(e.target.value))}
												style={{ flex: 1 }}
											/>
											<span style={styles.trackAlphaValue}>{track.mixDuration.toFixed(2)}s</span>
										</div>
									</div>
								))}
							</div>
						)}
						{availableSkins.length > 1 && (
							<>
								<h3 style={{ ...styles.sectionHeader, marginTop: `${8}px` }}>Skin</h3>
								<select style={styles.animationsSelect} value={selectedSkin} onChange={handleSkinSelect}>
									{availableSkins.map((skinName, idx) => (
										<option key={idx} value={skinName}>
											{skinName}
										</option>
									))}
								</select>
							</>
						)}
						<div style={styles.scaleControl}>
							<label style={styles.sliderLabel}>Spine Scale: {scaleValue.toFixed(2)}</label>
							<input type="range" min="0.1" max="2" step="0.01" value={scaleValue} onChange={handleScaleChange} style={styles.input} />
						</div>
						<div style={styles.scaleControl}>
							<label style={styles.sliderLabel}>Speed: {speedValue.toFixed(2)}</label>
							<input type="range" min="0.1" max="2" step="0.01" value={speedValue} onChange={handleSpeedChange} style={styles.input} />
						</div>
						{animDuration > 0 && (
							<div style={styles.timelineSection}>
								<div style={styles.timelineHeader}>
									<span style={styles.sliderLabel}>Timeline</span>
									<span ref={timeLabelRef} style={styles.timelineTimeLabel} />
								</div>
								<div
									style={styles.timelineTrack}
									onMouseDown={(e) => {
										const rect = e.currentTarget.getBoundingClientRect();
										const scrub = (evt) => {
											const x = Math.max(0, Math.min(evt.clientX - rect.left, rect.width));
											handleScrub((x / rect.width) * animDuration);
										};
										scrub(e);
										const onMove = (evt) => scrub(evt);
										const onUp = () => {
											window.removeEventListener("mousemove", onMove);
											window.removeEventListener("mouseup", onUp);
										};
										window.addEventListener("mousemove", onMove);
										window.addEventListener("mouseup", onUp);
									}}
								>
									{trimEnabled && (
										<div style={{
											...styles.timelineTrimRegion,
											left: `${(trimStart / animDuration) * 100}%`,
											width: `${((trimEnd - trimStart) / animDuration) * 100}%`
										}} />
									)}
									{animEvents.map((event, i) => (
										<div key={i} style={{ ...styles.timelineEvent, left: `${(event.time / animDuration) * 100}%` }} title={`${event.data.name} · ${event.time.toFixed(2)}s`} />
									))}
									<div ref={playheadRef} style={styles.timelinePlayhead} />
								</div>
								<div style={styles.trimControls}>
									<label style={styles.trimCheckboxLabel}>
										<input
											type="checkbox"
											checked={trimEnabled}
											onChange={handleTrimToggle}
										/>
										Trim
									</label>
									{trimEnabled && (
										<div style={styles.trimInputs}>
											<div style={styles.trimInputGroup}>
												<span style={styles.trimLabel}>Start</span>
												<input
													type="range"
													min={0}
													max={animDuration}
													step={0.01}
													value={trimStart}
													onChange={(e) => handleTrimStartChange(parseFloat(e.target.value))}
													style={styles.trimSlider}
												/>
												<span style={styles.trimValue}>{trimStart.toFixed(2)}s</span>
											</div>
											<div style={styles.trimInputGroup}>
												<span style={styles.trimLabel}>End</span>
												<input
													type="range"
													min={0}
													max={animDuration}
													step={0.01}
													value={trimEnd}
													onChange={(e) => handleTrimEndChange(parseFloat(e.target.value))}
													style={styles.trimSlider}
												/>
												<span style={styles.trimValue}>{trimEnd.toFixed(2)}s</span>
											</div>
										</div>
									)}
								</div>
								{animEvents.length > 0 && (
									<div style={styles.queueSection}>
										<span style={styles.sliderLabel}>Events</span>
										<div style={styles.queueList}>
											{animEvents.map((event, i) => (
												<div key={i} style={{ ...styles.queueItem, cursor: "pointer" }} onClick={() => handleScrub(event.time)} title="Go to this time">
													<span style={styles.queueItemIndex}>{event.time.toFixed(2)}s</span>
													<span style={styles.queueItemName}>{event.data.name}{getEventValues(event) && ` · ${getEventValues(event)}`}</span>
												</div>
											))}
										</div>
									</div>
								)}
							</div>
						)}
						{eventLog.length > 0 && (
							<div style={styles.queueSection}>
								<div style={styles.queueHeader}>
									<span style={styles.sliderLabel}>Event log</span>
									<button style={styles.queueClearButton} onClick={() => setEventLog([])}>Clear</button>
								</div>
								<div style={styles.queueList}>
									{eventLog.map((item) => (
										<div key={item.id} style={styles.queueItem} title={`${item.animation}, track ${item.track}`}>
											<span style={styles.queueItemIndex}>{item.time.toFixed(2)}s</span>
											<span style={styles.queueItemName}>{item.name}{item.values && ` · ${item.values}`}</span>
											<span style={styles.queueItemIndex}>t{item.track}</span>
										</div>
									))}
								</div>
							</div>
						)}
						<button style={playPauseButtonStyle} onClick={toggleAnimation}>
							{animationPlaying ? "Pause" : "Play"}
						</button>
					</div>
				</div>
			</div>
			<Constructor styles={styles} active={tab === "constructor"} actionsRef={sceneActionsRef} onAddAllParticles={() => particleActionsRef.current.addAllToScene()} />
			<ParticleEditor
				styles={styles}
				active={tab === "particles"}
				actionsRef={particleActionsRef}
				onAddToScene={(emitters, images) => {
					sceneActionsRef.current.addParticles(emitters, images);
					setTab("constructor");
				}}
			/>
		</div>
	);
}

export default App;