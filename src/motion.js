// How an emitter moves to show the trail it leaves. It is only a preview: a game moves its emitters itself.
export const MOTIONS = { none: "Stands still", circle: "Circle", line: "There and back", eight: "Figure 8", mouse: "Follows the mouse" };

// size: the width of the way in scene units, time: seconds for one lap
export const DEFAULT_MOTION = { type: "none", size: 500, time: 2 };

// a way has a size and a lap time
export const hasWay = ({ type }) => type !== "none" && type !== "mouse";

// The place at a moment, so an emitter played again leaves the same trail.
// points: where the mouse was, [{ time, x, y }] from old to new
export const getMotionPlace = ({ type, size, time: lap }, time, points = []) => {
	const angle = (time / lap) * Math.PI * 2;
	const radius = size / 2;
	if (type === "circle") return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
	if (type === "line") return { x: -Math.cos(angle) * radius, y: 0 };
	if (type === "eight") return { x: Math.sin(angle) * radius, y: (Math.sin(angle * 2) * radius) / 2 };
	if (type !== "mouse" || points.length === 0) return { x: 0, y: 0 };
	const i = points.findLastIndex((point) => point.time <= time);
	const [from, to] = [points[Math.max(i, 0)], points[i + 1]];
	if (i === -1 || !to) return { x: from.x, y: from.y };
	const part = (time - from.time) / (to.time - from.time);
	return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
};
