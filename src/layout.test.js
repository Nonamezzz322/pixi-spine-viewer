import { test } from "node:test";
import assert from "node:assert/strict";
import { dropPlaces, getInLayout, getOwnParts, toLayoutChanges } from "./layout.js";

const el = { id: 1, name: "Logo", x: 10, y: 20, scale: 1, visible: true };
const change = (item, layout, changes) => ({ ...item, ...toLayoutChanges(item, layout, changes) });

test("landscape, portrait and desktop keep their own places", () => {
	const next = change(change(change(el, "portrait", { y: -300 }), "landscape", { x: -700 }), "desktop", { x: 5, scale: 2 });
	assert.deepEqual([next.x, next.y, next.scale], [5, 20, 2]);
	assert.deepEqual(next.portrait, { x: 10, y: -300, scale: 1 });
	assert.deepEqual(next.landscape, { x: -700, y: 20, scale: 1 });
});

test("a layout without its own values looks like desktop", () => {
	assert.equal(getInLayout(change(el, "desktop", { x: 7 }), "landscape").x, 7);
	assert.equal(getInLayout({ ...el, portrait: null }, "portrait").x, 10);
});

test("hiding in one layout leaves the others and the place alone", () => {
	const next = change(el, "portrait", { visible: false });
	assert.deepEqual(next.portrait, { visible: false });
	assert.equal(getInLayout(next, "portrait").visible, false);
	assert.equal(getInLayout(next, "landscape").visible, true);
	assert.deepEqual(getOwnParts(change(next, "portrait", { x: 1 }), "portrait"), ["visibility", "place"]);
});

test("what a layout can not have is common, also together with a place", () => {
	const next = change(el, "portrait", { name: "Logo 2", y: 5 });
	assert.equal(next.name, "Logo 2");
	assert.deepEqual(next.portrait, { x: 10, y: 5, scale: 1 });
	assert.deepEqual(toLayoutChanges(el, "portrait", { rotation: 5 }), { rotation: 5 });
});

test("an element in a slot has one place, but its own visibility", () => {
	const inSlot = { ...el, attach: { spineId: 2, slot: "win" } };
	assert.deepEqual(toLayoutChanges(inSlot, "portrait", { x: 3 }), { x: 3 });
	assert.deepEqual(toLayoutChanges(inSlot, "portrait", { visible: false }), { portrait: { visible: false } });
	assert.deepEqual(dropPlaces({ ...el, portrait: { x: 1, y: 2, scale: 3, visible: false } }), { landscape: {}, portrait: { visible: false } });
});
