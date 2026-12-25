// Like in the game, an element has its main values, which desktop uses, and its own ones for a phone in landscape and in portrait.
const PLACE_KEYS = ["x", "y", "scale"];
const PARTS = { x: "place", y: "place", scale: "place", visible: "visibility", skin: "skin", tracks: "animations" };

// the element the way a layout shows it; what the layout does not have is taken from desktop
export const getInLayout = (el, layout) => (layout === "desktop" ? el : { ...el, ...el[layout] });

// changes made while a layout is shown: what a layout can have goes to it, the rest is common
export const toLayoutChanges = (el, layout, changes) => {
	if (layout === "desktop") return changes;
	// a slot moves with its spine, so an element in it has one place for every layout
	const isOwn = (key) => key in PARTS && !(el.attach && PLACE_KEYS.includes(key));
	const own = Object.fromEntries(Object.entries(changes).filter(([key]) => isOwn(key)));
	if (Object.keys(own).length === 0) return changes;
	const common = Object.fromEntries(Object.entries(changes).filter(([key]) => !isOwn(key)));
	const now = getInLayout(el, layout);
	// x, y and scale go together, or a later move on desktop would shift half of the place
	const place = PLACE_KEYS.some((key) => key in own) ? { x: now.x, y: now.y, scale: now.scale } : {};
	return { ...common, [layout]: { ...el[layout], ...place, ...own } };
};

// both phone layouts without their places
export const dropPlaces = (el) => Object.fromEntries(["landscape", "portrait"].map((layout) => {
	const { x, y, scale, ...rest } = el[layout] || {};
	return [layout, rest];
}));

// the names of what a layout has on its own
export const getOwnParts = (el, layout) => [...new Set(Object.keys(el[layout] || {}).map((key) => PARTS[key]))];
