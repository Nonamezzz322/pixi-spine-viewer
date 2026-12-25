import { test } from "node:test";
import assert from "node:assert/strict";
import { getGameScale, getPhoneFrame, getWheelChange } from "./view.js";

test("the game's page is the part of the phone screen Safari leaves for it", () => {
	const portrait = getPhoneFrame("portrait", { width: 402, height: 874 }, 0);
	assert.deepEqual(portrait.page, { left: 0, top: 62, width: 402, height: 678 });
	const landscape = getPhoneFrame("landscape", { width: 874 * 2, height: 402 * 2 }, 0);
	assert.deepEqual(landscape.page, { left: 124, top: 0, width: 1500, height: 804 });
});

// the numbers are measured in a real game
test("the stage has the same scale as in the game", () => {
	const isNear = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} is not ${b}`);
	isNear(getGameScale("portrait", { width: 402, height: 678 }), 0.3722);
	isNear(getGameScale("landscape", { width: 750, height: 402 }), 0.3722);
	isNear(getGameScale("desktop", { width: 1440, height: 789 }), 0.7306);
});

test("the phone is centred and keeps the margin", () => {
	const { left, top, width, height } = getPhoneFrame("portrait", { width: 1000, height: 970 }, 48);
	assert.equal(top, 48);
	assert.equal(height, 874);
	assert.equal(left * 2 + width, 1000);
});

test("the wheel zooms by the scroll distance, not by the number of events", () => {
	const oneBig = getWheelChange({ deltaY: -40 });
	const manySmall = getWheelChange({ deltaY: -2 }) ** 20;
	assert.ok(Math.abs(oneBig - manySmall) < 1e-9);
	assert.ok(oneBig > 1 && getWheelChange({ deltaY: 60 }) < 1);
	assert.equal(getWheelChange({ deltaY: 0 }), 1);
	assert.ok(getWheelChange({ deltaY: -5000 }) < 1.06);
	assert.ok(getWheelChange({ deltaY: -4, ctrlKey: true }) > getWheelChange({ deltaY: -4 }));
});
