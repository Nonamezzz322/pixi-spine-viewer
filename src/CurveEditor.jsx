import React, { useRef, useState } from "react";
import { NumberInput } from "./fields";
import { getListValue, toColor } from "./particles";

// a round number a bit above the value, so there is room to drag a point higher
const getScaleTop = (value) => {
	if (value <= 0) return 1;
	const size = 10 ** Math.floor(Math.log10(value * 1.2));
	return Math.ceil((value * 1.2) / size * 2) / 2 * size;
};
const round = (value) => Math.round(value * 1000) / 1000;
const limit = (value, min, max) => Math.min(max, Math.max(min, value));

// A value over the life of a particle: a line of points, or a color bar. A click adds a point and takes it at once,
// a double click or Delete removes it. The first and the last point stay at the ends.
export default function CurveEditor({ list, max, step, label, styles, onChange }) {
	const [selected, setSelected] = useState(0);
	const boxRef = useRef(null);
	const dragRef = useRef(null);
	const pressRef = useRef({});
	const isColor = typeof list[0].value === "string";
	const last = list.length - 1;
	const index = Math.min(selected, last);
	const values = isColor ? [0] : list.map((node) => node.value);
	// the scale stands still while a point is dragged
	const [bottom, top] = dragRef.current?.scale || [Math.min(...values) < 0 ? -getScaleTop(-Math.min(...values)) : 0, max ?? getScaleTop(Math.max(...values))];

	const isEnd = (i) => i === 0 || i === last;
	const setNode = (i, changes) => onChange(list.map((node, j) => (j === i ? { ...node, ...changes } : node)));
	const deleteNode = (i) => {
		if (isEnd(i)) return;
		onChange(list.filter((_, j) => j !== i));
		setSelected(i - 1);
	};
	const limitTime = (i, time) => (isEnd(i) ? list[i].time : round(limit(time, list[i - 1].time + 0.01, list[i + 1].time - 0.01)));
	const limitValue = (value) => round(limit(value, max === undefined ? -Infinity : 0, max ?? Infinity));

	const getPlace = (e) => {
		const rect = boxRef.current.getBoundingClientRect();
		return { time: round(limit((e.clientX - rect.left) / rect.width, 0, 1)), value: limitValue(Math.round((top - limit((e.clientY - rect.top) / rect.height, 0, 1) * (top - bottom)) / step) * step) };
	};

	const onPointerDown = (e) => {
		if (e.button !== 0) return;
		boxRef.current.setPointerCapture(e.pointerId);
		let i = e.target.dataset.index === undefined ? -1 : Number(e.target.dataset.index);
		const addTime = i === -1 ? Date.now() : pressRef.current.addTime;
		pressRef.current = { index: i, addTime };
		if (i === -1) {
			const { time, value } = getPlace(e);
			i = list.findIndex((node) => node.time > time);
			// no room between two points that are almost together
			if (i < 1 || list[i].time - list[i - 1].time < 0.03) return;
			const node = { value: isColor ? getListValue(list, time) : value, time: round(limit(time, list[i - 1].time + 0.01, list[i].time - 0.01)) };
			onChange(list.toSpliced(i, 0, node));
		}
		setSelected(i);
		dragRef.current = { index: i, scale: [bottom, top], x: e.clientX, y: e.clientY };
	};

	const onPointerMove = (e) => {
		const drag = dragRef.current;
		// a click with a trembling hand does not move the point
		if (!drag || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3)) return;
		drag.moved = true;
		const { time, value } = getPlace(e);
		setNode(drag.index, { time: limitTime(drag.index, time), ...(isColor ? {} : { value }) });
	};

	const stopDrag = () => {
		if (!dragRef.current) return;
		setSelected(dragRef.current.index);
		dragRef.current = null;
	};

	// the box gets this event, because it holds the pointer; a double click that has just added a point keeps it
	const onDoubleClick = () => {
		const { index: i, addTime = 0 } = pressRef.current;
		if (i !== -1 && Date.now() - addTime > 600) deleteNode(i);
	};

	const onKeyDown = (e, i) => {
		const move = { ArrowLeft: { time: -0.01 }, ArrowRight: { time: 0.01 }, ArrowUp: { value: step }, ArrowDown: { value: -step } }[e.key];
		if (e.key === "Delete" || e.key === "Backspace") deleteNode(i);
		else if (move?.time) setNode(i, { time: limitTime(i, list[i].time + move.time) });
		else if (move && !isColor) setNode(i, { value: limitValue(list[i].value + move.value) });
		else return;
		e.preventDefault();
	};

	const getTop = (value) => (isColor || top === bottom ? 50 : ((top - value) / (top - bottom)) * 100);
	const node = list[index];
	return (
		<>
			<div
				ref={boxRef}
				style={{
					...styles.curveBox(isColor),
					...(isColor ? { backgroundImage: `linear-gradient(to right, ${list.map((item) => `${toColor(item.value)} ${item.time * 100}%`).join(", ")})` } : {})
				}}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={stopDrag}
				onPointerCancel={stopDrag}
				onDoubleClick={onDoubleClick}
				title="Click to add a point, double-click a point to delete it"
			>
				{!isColor && (
					<>
						<svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", width: "100%", height: "100%", pointerEvents: "none" }} aria-hidden="true">
							{[25, 50, 75].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="currentColor" strokeOpacity="0.15" vectorEffect="non-scaling-stroke" />)}
							<polygon points={[`0,${getTop(0)}`, ...list.map((item) => `${item.time * 100},${getTop(item.value)}`), `100,${getTop(0)}`].join(" ")} fill="#6699FF" fillOpacity="0.2" />
							<polyline points={list.map((item) => `${item.time * 100},${getTop(item.value)}`).join(" ")} fill="none" stroke="#6699FF" strokeWidth="2" vectorEffect="non-scaling-stroke" />
						</svg>
						<span style={{ ...styles.curveScale, top: 0 }}>{round(top)}</span>
						<span style={{ ...styles.curveScale, bottom: 0 }}>{round(bottom)}</span>
					</>
				)}
				{list.map((item, i) => (
					<button
						key={i}
						data-index={i}
						style={{ ...styles.curvePoint(i === index), left: `${item.time * 100}%`, top: `${getTop(item.value)}%`, ...(isColor ? { backgroundColor: toColor(item.value) } : {}) }}
						onFocus={() => !dragRef.current && setSelected(i)}
						onKeyDown={(e) => onKeyDown(e, i)}
						aria-label={`${label}, point ${i + 1}: ${item.value} at ${Math.round(item.time * 100)}%`}
					/>
				))}
			</div>
			<div style={styles.fieldRow}>
				<span>at</span>
				<NumberInput
					value={round(node.time * 100)}
					step={5}
					min={0}
					label={`${label}, place of the point in the life, %`}
					style={{ ...styles.fieldInput, opacity: isEnd(index) ? 0.5 : 1 }}
					// the numbers typed on the way to a longer one are out of the neighbours' limits, they are not used
					onChange={(value) => !isEnd(index) && limitTime(index, value / 100) === round(value / 100) && setNode(index, { time: round(value / 100) })}
				/>
				<span>% of life</span>
				{isColor
					? <input type="color" style={styles.fieldInput} value={toColor(node.value)} onChange={(e) => setNode(index, { value: e.target.value })} aria-label={`${label} of the point`} />
					: <NumberInput value={node.value} step={step} label={`${label} of the point`} style={styles.fieldInput} onChange={(value) => limitValue(value) === round(value) && setNode(index, { value })} />}
				<button style={{ ...styles.queueRemoveButton, visibility: isEnd(index) ? "hidden" : "visible" }} onClick={() => deleteNode(index)} title="Delete the point">×</button>
			</div>
		</>
	);
}
