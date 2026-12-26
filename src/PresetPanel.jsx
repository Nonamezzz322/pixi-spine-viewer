import React, { useEffect, useRef, useState } from "react";
import { PICTURE_SIZE } from "./pictures";

export const OWN_GROUP = "My effects";
const OPEN_KEY = "pixi-spine-viewer.open-groups";

// which folding groups are open, also after a reload; "first" is open until the user changes something
export const useOpenGroups = (first) => {
	const [open, setOpen] = useState(() => {
		try {
			return JSON.parse(localStorage.getItem(OPEN_KEY)) || first;
		} catch {
			return first;
		}
	});
	const toggle = (name) => {
		const next = open.includes(name) ? open.filter((item) => item !== name) : [...open, name];
		setOpen(next);
		try {
			localStorage.setItem(OPEN_KEY, JSON.stringify(next));
		} catch {
			// only a convenience, the groups fold without it
		}
	};
	return [open, toggle];
};

export function Fold({ name, isOpen, onToggle, styles, children }) {
	return (
		<details open={isOpen} style={styles.trackItem}>
			<summary style={{ ...styles.foldHeader, ...(isOpen ? {} : { marginBottom: 0 }) }} onClick={(e) => { e.preventDefault(); onToggle(name); }}>{name}</summary>
			{isOpen && children}
		</details>
	);
}

// one picture is made per frame, so opening a big group does not freeze the page
const queue = [];
const runQueue = () => {
	queue.shift()?.();
	if (queue.length > 0) requestAnimationFrame(runQueue);
};
const addToQueue = (job) => {
	queue.push(job);
	if (queue.length === 1) requestAnimationFrame(runQueue);
};

// getPicture gives a picture made by createPicture; it plays while the mouse or the focus is on the tile
export function PresetTile({ preset, getPicture, onUse, onAdd, onError, styles, children }) {
	const canvasRef = useRef(null);
	// the picture that plays now, a new object for every start
	const playRef = useRef(null);

	useEffect(() => {
		let isGone = false;
		addToQueue(async () => {
			if (isGone) return;
			try {
				const picture = await getPicture(preset);
				if (!isGone) picture.draw(canvasRef.current);
				picture.destroy();
			} catch (err) {
				onError(`The picture of ${preset.name} failed: ${err.message}`);
			}
		});
		return () => {
			isGone = true;
			stop();
		};
	}, [preset]);

	// the running picture sees it on its next frame and cleans itself
	const stop = () => {
		playRef.current = null;
	};

	const start = async () => {
		if (playRef.current) return;
		const playing = {};
		playRef.current = playing;
		try {
			const picture = await getPicture(preset);
			let last = performance.now();
			const step = (now) => {
				if (playRef.current !== playing || !canvasRef.current) {
					picture.destroy();
					return;
				}
				picture.play(Math.min(0.05, Math.max(0, now - last) / 1000));
				last = now;
				picture.draw(canvasRef.current);
				requestAnimationFrame(step);
			};
			step(last);
		} catch (err) {
			onError(`The picture of ${preset.name} failed: ${err.message}`);
		}
	};

	return (
		<div style={styles.presetTile} onPointerEnter={start} onPointerLeave={stop}>
			<button style={styles.presetButton} title={preset.note || preset.name} onClick={() => onUse(preset)} onFocus={start} onBlur={stop}>
				<canvas ref={canvasRef} style={{ ...styles.presetPicture, aspectRatio: `${PICTURE_SIZE.width} / ${PICTURE_SIZE.height}` }} aria-hidden="true" />
				<span style={styles.presetName}>{preset.name}</span>
			</button>
			<button style={styles.presetAdd} onClick={() => onAdd(preset)} title="Add as a new emitter, the others stay" aria-label={`Add ${preset.name}`}>+</button>
			{children}
		</div>
	);
}

// every word of the search must be in the name of the preset, of its group or in the note
export const findPresets = (groups, search) => {
	const words = search.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return groups;
	return groups.map((group) => ({
		...group,
		presets: group.presets.filter((preset) => {
			const text = `${preset.name} ${group.name} ${preset.note || ""}`.toLowerCase();
			return words.every((word) => text.includes(word));
		})
	})).filter((group) => group.presets.length > 0);
};

// own: the saved effects, onSave(name) saves the effect on the canvas as one of them
export default function PresetPanel({ groups, own, effectName, getPicture, onUse, onAdd, onSave, onOpen, onDelete, onError, openGroups, onToggle, styles }) {
	const [search, setSearch] = useState("");
	const [name, setName] = useState("");
	const isSearch = search.trim() !== "";
	const found = findPresets([{ name: OWN_GROUP, presets: own }, ...groups], search);
	const saveName = name.trim() || effectName;
	const renderTiles = (group) => (
		<div style={styles.presetGrid}>
			{group.presets.map((preset) => (
				<PresetTile key={preset.name} preset={preset} getPicture={getPicture} onUse={onUse} onAdd={onAdd} onError={onError} styles={styles}>
					{preset.zip && (
						<div style={styles.presetActions}>
							<button style={styles.queueClearButton} onClick={() => onOpen(preset)} title="Open it in place of everything on the canvas">Open</button>
							<button style={styles.queueRemoveButton} onClick={() => onDelete(preset)} title="Delete" aria-label={`Delete ${preset.name}`}>×</button>
						</div>
					)}
				</PresetTile>
			))}
		</div>
	);
	return (
		<>
			<h3 style={styles.sectionHeader}>Presets</h3>
			<div style={{ ...styles.fieldRow, opacity: 0.7 }}>A click changes the selected emitter, its own images stay; + adds a new one</div>
			<div style={styles.fieldRow}>
				<input type="search" style={styles.fieldInput} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find: coin, trail, blue…" aria-label="Find a preset" />
			</div>
			<div style={styles.bonesList}>
				{found.length === 0 && <div style={styles.fieldRow}>Nothing found</div>}
				{found.map((group) => (
					<Fold key={group.name} name={group.name} isOpen={isSearch || openGroups.includes(group.name)} onToggle={onToggle} styles={styles}>
						{group.name === OWN_GROUP && !isSearch && (
							<form style={styles.fieldRow} onSubmit={(e) => { e.preventDefault(); onSave(saveName); setName(""); }}>
								<input type="text" style={styles.fieldInput} value={name} onChange={(e) => setName(e.target.value)} placeholder={effectName || "Name"} aria-label="Name of the saved effect" />
								<button style={styles.queueClearButton} disabled={!effectName} title="Keeps the whole effect with its images in this browser">Save</button>
							</form>
						)}
						{renderTiles(group)}
					</Fold>
				))}
			</div>
		</>
	);
}
