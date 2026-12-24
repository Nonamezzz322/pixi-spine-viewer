import React, { useState, useEffect, useRef } from "react";

// keeps the typed text, so "-" or "0." can be typed before the value is a number
export function NumberInput({ value, onChange, step = 1, min, style, label }) {
	const getText = () => String(Math.round(value * 1000) / 1000);
	const [text, setText] = useState(String(value));
	useEffect(() => {
		if (parseFloat(text) !== value) setText(getText());
	}, [value]);
	return (
		<input
			type="number"
			step={step}
			min={min}
			value={text}
			style={style}
			aria-label={label}
			onChange={(e) => {
				setText(e.target.value);
				const v = parseFloat(e.target.value);
				if (!Number.isNaN(v)) onChange(v);
			}}
			// a text that is not the value (empty, or out of the limits) does not stay
			onBlur={() => parseFloat(text) !== value && setText(getText())}
		/>
	);
}

const DRAG_PIXELS = 4;

// one number or a pair [a, b]; its name can be dragged left or right to change the value, like in design tools
export function NumberField({ label, value, onChange, step = 1, min = -Infinity, title, styles }) {
	const dragRef = useRef(null);
	const values = [value].flat();
	const setValues = (next) => onChange(Array.isArray(value) ? next : next[0]);
	const onPointerMove = (e) => {
		const drag = dragRef.current;
		if (!drag) return;
		const change = Math.round((e.clientX - drag.x) / DRAG_PIXELS) * step * (e.shiftKey ? 10 : 1);
		if (change === drag.change) return;
		drag.change = change;
		setValues(drag.values.map((item) => Math.max(min, Math.round((item + change) * 1000) / 1000)));
	};
	const stopDrag = () => {
		dragRef.current = null;
	};
	return (
		<div style={styles.fieldRow} title={title}>
			<span
				style={styles.dragLabel}
				onPointerDown={(e) => {
					e.currentTarget.setPointerCapture(e.pointerId);
					dragRef.current = { x: e.clientX, values, change: 0 };
				}}
				onPointerMove={onPointerMove}
				onPointerUp={stopDrag}
				onPointerCancel={stopDrag}
			>
				{label}
			</span>
			{values.map((item, i) => (
				<NumberInput
					key={i}
					value={item}
					step={step}
					min={min === -Infinity ? undefined : min}
					style={styles.fieldInput}
					label={values.length > 1 ? `${label}, ${i + 1}` : label}
					// a value below the minimum is only the start of a longer number
					onChange={(v) => v >= min && setValues(values.map((old, j) => (j === i ? v : old)))}
				/>
			))}
		</div>
	);
}

export function Field({ label, styles, children }) {
	return (
		<label style={styles.fieldRow}>
			<span style={styles.fieldLabel}>{label}</span>
			{children}
		</label>
	);
}

// a JSON box with Apply and Copy; the draft resets whenever the value from outside changes
export function JsonBox({ value, onApply, styles, rows = 10 }) {
	const [draft, setDraft] = useState(value);
	useEffect(() => setDraft(value), [value]);
	return (
		<>
			<textarea style={styles.jsonInput} rows={rows} spellCheck={false} value={draft} onChange={(e) => setDraft(e.target.value)} />
			<div style={{ display: "flex", gap: "4px", marginTop: "4px" }}>
				<button style={styles.queueClearButton} onClick={() => onApply(draft)}>Apply JSON</button>
				<button style={styles.queueClearButton} onClick={() => navigator.clipboard.writeText(draft)}>Copy</button>
			</div>
		</>
	);
}
