import React from "react";
import CurveEditor from "./CurveEditor";
import { Field, JsonBox, NumberField } from "./fields";
import { TRAIL_NOTE, getEmitterConfig } from "./gameConfig";
import { BUILT_IN_IMAGES, TextureImage } from "./particleImages";
import { COIN_FRAMES, CONFETTI_IMAGES, GEM_IMAGES, LEAF_IMAGES } from "./particlePresets";
import { loadCoinFrames } from "./presets";
import {
	DEFAULT_PARTICLE, findBehavior, fixLists, getDirection, getEmissionProblem, getEmitMode, getFixedValue, getMove, getRate, getShape, getShapeData, getTextureNames, getTextureUse, getTurn,
	parseConfig, removeBehaviors, setCurveUse, setDirection, setEmitMode, setFixedValue, setMove, setRate, setRectSize, setShape, setTextures, setTurn, toColor
} from "./particles";

const LIFE_VALUES = [
	{ key: "scale", label: "Size", step: 0.05 },
	{ key: "alpha", label: "Alpha", step: 0.05, max: 1 },
	{ key: "color", label: "Color" }
];

// Every setting of one emitter, for the particle editor and for an emitter in the scene.
// onChange gets a new config; getTexture gives a texture by its name, or nothing when it is not loaded.
export default function EmitterPanel({ name, config, isMoving, styles, onChange, onPickImages, getTexture, onError }) {
	const edit = (change) => {
		const next = structuredClone(config);
		change(next);
		onChange(next);
	};
	const get = (...types) => findBehavior(config, types)?.config;

	const number = (label, value, change, options = {}) => (
		<NumberField label={label} value={value} onChange={(v) => edit((c) => change(c, v))} styles={styles} {...options} />
	);
	const select = (label, value, options, change) => (
		<Field label={label} styles={styles}>
			<select style={styles.fieldInput} value={value} onChange={(e) => edit((c) => change(c, e.target.value))}>
				{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
			</select>
		</Field>
	);
	const checkbox = (label, checked, change, title) => (
		<label style={{ ...styles.trimCheckboxLabel, marginBottom: "4px" }} title={title}>
			<input type="checkbox" checked={!!checked} onChange={(e) => edit((c) => change(c, e.target.checked))} />
			{label}
		</label>
	);
	const section = (title, children, open = true) => (
		<details open={open} style={styles.trackItem}>
			<summary style={styles.foldHeader}>{title}</summary>
			{children}
		</details>
	);

	const names = getTextureNames(config);
	const use = getTextureUse(config);
	const animation = get("animatedSingle")?.anim;
	const emitMode = getEmitMode(config);
	const emissionProblem = getEmissionProblem(config);
	const shape = getShape(config);
	const shapeData = getShapeData(config);
	const move = getMove(config);
	const gravity = get("moveAcceleration");
	const direction = getDirection(config);
	const turn = getTurn(config);
	const spin = get("rotation");

	const useCoins = () => loadCoinFrames().then(() => edit((c) => setTextures(c, COIN_FRAMES))).catch((err) => onError("Coin frames failed to load: " + err.message));

	const applyJson = (text) => {
		try {
			onChange(parseConfig(text, names?.length ? names : [DEFAULT_PARTICLE]));
		} catch (err) {
			onError("JSON error: " + err.message);
		}
	};

	const renderImages = () => (
		<>
			{names
				? (
					<div style={{ ...styles.glyphGrid, maxHeight: "190px", overflowY: "auto" }}>
						{names.map((item, i) => {
							const texture = getTexture(item);
							return (
								<div key={item + i} style={{ ...styles.glyphCell, ...(texture ? {} : { border: "1px solid #f44336" }) }} title={texture ? item : `${item} is not loaded: add an image with this name`}>
									{texture ? <TextureImage texture={texture} style={styles.glyphImage} /> : <span style={{ ...styles.layerName, maxWidth: "100%", color: "#ffffff" }}>{item}</span>}
									{names.length > 1 && <button style={styles.glyphDelete} onClick={() => edit((c) => setTextures(c, names.filter((_, j) => j !== i)))} title={`Remove ${item}`} aria-label={`Remove ${item}`}>×</button>}
								</div>
							);
						})}
					</div>
				)
				: <div style={styles.fieldRow}>Several animations or repeated frames: edit them in JSON</div>}
			<div style={{ display: "flex", gap: "4px", flexWrap: "wrap", alignItems: "center", marginBottom: "6px" }}>
				<button style={styles.queueClearButton} onClick={onPickImages} title="Own images; the first ones replace the built-in image">Add images…</button>
				{BUILT_IN_IMAGES.filter((item) => ![...CONFETTI_IMAGES, ...LEAF_IMAGES, ...GEM_IMAGES].includes(item)).map((item) => (
					<button key={item} style={styles.imageButton} onClick={() => edit((c) => setTextures(c, [item], "random"))} title={`Built-in image: ${item}`} aria-label={`Built-in image: ${item}`}>
						<TextureImage texture={getTexture(item)} style={{ width: "16px", height: "16px", objectFit: "contain" }} />
					</button>
				))}
				<button style={styles.queueClearButton} onClick={() => edit((c) => setTextures(c, CONFETTI_IMAGES, "random"))} title="Pieces of paper in five colors">Confetti</button>
				<button style={styles.queueClearButton} onClick={() => edit((c) => setTextures(c, LEAF_IMAGES, "random"))} title="Autumn leaves in three colors">Leaves</button>
				<button style={styles.queueClearButton} onClick={() => edit((c) => setTextures(c, GEM_IMAGES, "random"))} title="Gems in four colors">Gems</button>
				<button style={styles.queueClearButton} onClick={useCoins} title="The coin frames of base-slot">Coins</button>
			</div>
			{names?.length > 1 && select("Use them as", use, { random: "Random image per particle", animation: "Animation frames", order: "One after another" }, (c, value) => setTextures(c, names, value))}
			{use === "animation" && animation && (
				<>
					{checkbox("Play once over the particle's life", animation.framerate === -1, (c, on) => { findBehavior(c, ["animatedSingle"]).config.anim.framerate = on ? -1 : 30; })}
					{animation.framerate !== -1 && (
						<>
							{number("Frames / s", animation.framerate, (c, v) => { findBehavior(c, ["animatedSingle"]).config.anim.framerate = v; }, { min: 1 })}
							{checkbox("Loop", animation.loop, (c, on) => { findBehavior(c, ["animatedSingle"]).config.anim.loop = on; })}
						</>
					)}
				</>
			)}
		</>
	);

	const renderEmission = () => (
		<>
			{select("Emit", emitMode, { endless: "Without end", time: "For a time", once: "One burst" }, setEmitMode)}
			{emitMode === "time" && number("Time, s", config.emitterLifetime, (c, v) => { c.emitterLifetime = v; }, { step: 0.1, min: 0.01 })}
			{emitMode !== "once" && number("Per second", getRate(config), setRate, { min: 0.01, title: "How many particles come out in a second" })}
			{number(emitMode === "once" ? "Particles" : "At once", config.particlesPerWave || 1, (c, v) => {
				const rate = getRate(c);
				c.particlesPerWave = Math.round(v);
				if (emitMode === "once") c.maxParticles = Math.max(c.maxParticles, c.particlesPerWave);
				else setRate(c, rate);
			}, { min: 1, title: emitMode === "once" ? "How many particles the burst has" : "How many particles come out together; the number per second stays" })}
			{number("Life, s", [config.lifetime.min, config.lifetime.max], (c, [min, max]) => { c.lifetime = { min, max }; }, { step: 0.1, min: 0.01, title: "Each particle lives a random time from the first number to the second" })}
			{number("Limit", config.maxParticles, (c, v) => { c.maxParticles = Math.round(v); }, { step: 10, min: 1, title: "The most particles that can live at the same time" })}
			{number("Chance", config.spawnChance ?? 1, (c, v) => { c.spawnChance = Math.min(1, v); }, { step: 0.05, min: 0.01, title: "1: every particle comes out, 0.5: about half of them" })}
			{emissionProblem && <div style={styles.errorText}>{emissionProblem}</div>}
		</>
	);

	const renderShape = () => (
		<>
			{select("Shape", shape, {
				point: "Point",
				torus: "Circle or ring",
				rect: "Rectangle",
				burst: "Even circle (equal angles)",
				...(shape === "polygonalChain" ? { polygonalChain: "Polygon (edit in JSON)" } : {})
			}, (c, value) => value !== "polygonalChain" && setShape(c, value))}
			{shape === "torus" && (
				<>
					{number("Radius", shapeData.radius, (c, v) => { getShapeData(c).radius = v; }, { step: 5, min: 0 })}
					{number("Inner radius", shapeData.innerRadius || 0, (c, v) => { getShapeData(c).innerRadius = v; }, { step: 5, min: 0 })}
					{checkbox("Fly out from the centre", shapeData.affectRotation, (c, on) => {
						getShapeData(c).affectRotation = on;
						// the direction is counted from the way out, so a full turn would hide it
						if (on && getDirection(c).spread >= 360) setDirection(c, { angle: 0, spread: 0 });
					}, "The direction below is then added to the way out")}
				</>
			)}
			{shape === "rect" && number("Width, height", [shapeData.w, shapeData.h], (c, [w, h]) => setRectSize(getShapeData(c), w, h), { step: 10, min: 0 })}
			{shape === "burst" && (
				<>
					{number("Angle step, °", shapeData.spacing, (c, v) => { getShapeData(c).spacing = v; }, { step: 5, title: "The angle between two particles that come out together" })}
					{number("First angle, °", shapeData.start || 0, (c, v) => { getShapeData(c).start = v; }, { step: 5 })}
					{number("Distance", shapeData.distance || 0, (c, v) => { getShapeData(c).distance = v; }, { step: 5, min: 0 })}
				</>
			)}
			{number("Offset X, Y", [config.pos.x, config.pos.y], (c, [x, y]) => { c.pos = { x, y }; }, { step: 5 })}
		</>
	);

	const renderCurve = ({ key, label, step, max }, type = key) => {
		const list = get(type)[key]?.list;
		// a config typed by hand may have another form of the value
		if (!list) return <div style={styles.fieldRow}>Edit in JSON</div>;
		return <CurveEditor list={list} label={label} step={step} max={max} styles={styles} onChange={(next) => edit((c) => { findBehavior(c, [type]).config[key].list = next; })} />;
	};

	const renderMovement = () => (
		<>
			{select("Movement", move, {
				moveSpeed: "Speed changes over life",
				moveSpeedStatic: "Same speed",
				moveAcceleration: "Gravity",
				none: "None",
				...(move === "movePath" ? { movePath: "Path (edit in JSON)" } : {})
			}, (c, value) => value !== "movePath" && setMove(c, value))}
			{move === "moveSpeed" && (
				<>
					{renderCurve({ key: "speed", label: "Speed", step: 10 }, "moveSpeed")}
					{number("Slowest, ×", get("moveSpeed").minMult ?? 1, (c, v) => { findBehavior(c, ["moveSpeed"]).config.minMult = Math.min(1, v); }, { step: 0.05, min: 0, title: "Each particle multiplies the speed by a random number from this one to 1" })}
				</>
			)}
			{move === "moveSpeedStatic" && number("Speed", [get(move).min, get(move).max], (c, [min, max]) => Object.assign(findBehavior(c, [move]).config, { min, max }), { step: 10, title: "A random speed from the first number to the second" })}
			{gravity && (
				<>
					{number("Start speed", [gravity.minStart, gravity.maxStart], (c, [minStart, maxStart]) => Object.assign(findBehavior(c, [move]).config, { minStart, maxStart }), { step: 10, title: "A random speed from the first number to the second" })}
					{number("Gravity X, Y", [gravity.accel.x, gravity.accel.y], (c, [x, y]) => { findBehavior(c, [move]).config.accel = { x, y }; }, { step: 50, title: "Y above 0 pulls down" })}
					{number("Top speed", gravity.maxSpeed || 0, (c, v) => { findBehavior(c, [move]).config.maxSpeed = v; }, { step: 50, min: 0, title: "0: no limit" })}
				</>
			)}
			{number("Direction, °", direction.angle, (c, angle) => setDirection(c, { ...direction, angle }), { step: 5, title: "0 right, 90 down, 180 left, 270 up" })}
			{number("Spread, °", direction.spread, (c, spread) => setDirection(c, { ...direction, spread }), { step: 5, min: 0, title: "0: all fly one way, 360: to every side" })}
			{select("Images", turn, { along: "Turned along the way", spin: "Spin", upright: "Always upright" }, setTurn)}
			{turn === "spin" && (
				<>
					{number("Spin, °/s", [spin.minSpeed || 0, spin.maxSpeed || 0], (c, [minSpeed, maxSpeed]) => Object.assign(findBehavior(c, ["rotation"]).config, { minSpeed, maxSpeed }), { step: 10, title: "A random speed from the first number to the second; below 0 it spins to the left" })}
					{number("Spin change", spin.accel || 0, (c, v) => { findBehavior(c, ["rotation"]).config.accel = v; }, { step: 10, title: "How much the spin speed changes in a second" })}
				</>
			)}
		</>
	);

	const renderLifeValue = (item) => {
		const { key, label } = item;
		const hasCurve = !!get(key);
		const value = getFixedValue(config, key);
		return (
			<React.Fragment key={key}>
				<div style={{ ...styles.trackItemHeader, marginTop: "6px" }}>
					<span style={styles.trackLabel}>{label}</span>
					{checkbox("Changes over life", hasCurve, (c, on) => setCurveUse(c, key, on))}
				</div>
				{hasCurve && renderCurve(item)}
				{hasCurve && key === "scale" && number("Smallest, ×", get("scale").minMult ?? 1, (c, v) => { findBehavior(c, ["scale"]).config.minMult = Math.min(1, v); }, { step: 0.05, min: 0, title: "Each particle multiplies the size by a random number from this one to 1" })}
				{!hasCurve && key === "scale" && number("Size, ×", [value.min, value.max], (c, [min, max]) => setFixedValue(c, key, { min, max }), { step: 0.05, title: "A random size from the first number to the second" })}
				{!hasCurve && key === "alpha" && number("Alpha", value, (c, v) => setFixedValue(c, key, Math.min(1, v)), { step: 0.05, min: 0 })}
				{!hasCurve && key === "color" && (
					<Field label="Color" styles={styles}>
						<input type="color" style={styles.fieldInput} value={toColor(value)} onChange={(e) => edit((c) => setFixedValue(c, key, e.target.value))} />
					</Field>
				)}
			</React.Fragment>
		);
	};

	const gameConfig = (isMoving ? TRAIL_NOTE + "\n" : "") + getEmitterConfig(name, config);
	return (
		<>
			<div style={{ ...styles.fieldRow, opacity: 0.7 }}>Drag a setting's name left or right to change its number (Shift: 10 times faster)</div>
			{section("Images", renderImages())}
			{section("Emission", renderEmission())}
			{section("Start area", renderShape())}
			{section("Movement", renderMovement())}
			{section("Look over life", (
				<>
					{LIFE_VALUES.map(renderLifeValue)}
					{select("Blend", get("blendMode")?.blendMode || "normal", { normal: "Normal", add: "Add (light)", multiply: "Multiply", screen: "Screen" }, (c, blendMode) => {
						removeBehaviors(c, ["blendMode"]);
						if (blendMode !== "normal") c.behaviors.push({ type: "blendMode", config: { blendMode } });
					})}
					{checkbox("New particles behind old", config.addAtBack, (c, on) => { c.addAtBack = on; })}
				</>
			))}
			{section("Game config", (
				<>
					<textarea style={styles.jsonInput} rows={12} readOnly spellCheck={false} value={gameConfig} aria-label="Game config" />
					<button style={{ ...styles.queueClearButton, marginTop: "4px" }} onClick={() => navigator.clipboard.writeText(gameConfig).catch((err) => onError("Copy failed: " + err.message))}>Copy game config</button>
				</>
			), false)}
			{section("JSON (configs of the old editor work too)", <JsonBox value={JSON.stringify(fixLists(config), null, 2)} onApply={applyJson} styles={styles} rows={14} />, false)}
		</>
	);
}
