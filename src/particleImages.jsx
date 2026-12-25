import React, { useEffect, useRef } from "react";
import { Texture, utils } from "pixi.js";
import { readSheet } from "./bitmapFonts";
import { CONFETTI_IMAGES, GEM_IMAGES, LEAF_IMAGES } from "./particlePresets";
import { DEFAULT_PARTICLE } from "./particles";

const SIZE = 32;

const drawStar = (ctx) => {
	const middle = SIZE / 2;
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const angle = (i / 8) * Math.PI * 2;
		const radius = i % 2 ? middle * 0.28 : middle;
		ctx.lineTo(middle + Math.cos(angle) * radius, middle + Math.sin(angle) * radius);
	}
	ctx.fill();
};

const drawDot = (ctx) => {
	const middle = SIZE / 2;
	const gradient = ctx.createRadialGradient(middle, middle, 0, middle, middle, middle);
	gradient.addColorStop(0, "rgba(255,255,255,1)");
	gradient.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, SIZE, SIZE);
};

const drawCircle = (ctx) => {
	ctx.beginPath();
	ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, Math.PI * 2);
	ctx.fill();
};

// a soft streak along the way of the particle, for rain, rays and sparks
const drawStreak = (ctx, width, height) => {
	const along = ctx.createLinearGradient(0, 0, width, 0);
	along.addColorStop(0, "rgba(255,255,255,0)");
	along.addColorStop(0.7, "rgba(255,255,255,1)");
	along.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = along;
	ctx.fillRect(0, 0, width, height);
	// soft edges
	const across = ctx.createLinearGradient(0, 0, 0, height);
	across.addColorStop(0, "rgba(0,0,0,0)");
	across.addColorStop(0.5, "rgba(0,0,0,1)");
	across.addColorStop(1, "rgba(0,0,0,0)");
	ctx.globalCompositeOperation = "destination-in";
	ctx.fillStyle = across;
	ctx.fillRect(0, 0, width, height);
};

const drawRing = (ctx, size) => {
	const middle = size / 2;
	const gradient = ctx.createRadialGradient(middle, middle, middle * 0.65, middle, middle, middle);
	gradient.addColorStop(0, "rgba(255,255,255,0)");
	gradient.addColorStop(0.75, "rgba(255,255,255,1)");
	gradient.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, size, size);
};

const drawBubble = (ctx, size) => {
	const middle = size / 2;
	const gradient = ctx.createRadialGradient(middle, middle, 0, middle, middle, middle - 1);
	gradient.addColorStop(0, "rgba(255,255,255,0.05)");
	gradient.addColorStop(0.75, "rgba(255,255,255,0.15)");
	gradient.addColorStop(1, "rgba(255,255,255,0.9)");
	ctx.fillStyle = gradient;
	ctx.beginPath();
	ctx.arc(middle, middle, middle - 1, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = "rgba(255,255,255,0.9)";
	ctx.beginPath();
	ctx.ellipse(size * 0.33, size * 0.3, size * 0.1, size * 0.06, -0.8, 0, Math.PI * 2);
	ctx.fill();
};

const drawPetal = (ctx) => {
	ctx.beginPath();
	ctx.moveTo(1, SIZE / 2);
	ctx.quadraticCurveTo(SIZE * 0.45, -4, SIZE - 1, SIZE / 2);
	ctx.quadraticCurveTo(SIZE * 0.45, SIZE + 4, 1, SIZE / 2);
	ctx.fill();
};

const drawHeart = (ctx) => {
	const middle = SIZE / 2;
	ctx.beginPath();
	ctx.moveTo(middle, SIZE - 2);
	ctx.bezierCurveTo(-10, middle, 4, -6, middle, 9);
	ctx.bezierCurveTo(SIZE - 4, -6, SIZE + 10, middle, middle, SIZE - 2);
	ctx.fill();
};

const drawPaper = (color) => (ctx) => {
	ctx.fillStyle = color;
	ctx.fillRect(4, 8, 24, 16);
};

const drawPlus = (ctx) => {
	ctx.fillRect(12, 4, 8, 24);
	ctx.fillRect(4, 12, 24, 8);
};

const drawLeaf = (color) => (ctx, size) => {
	const middle = size / 2;
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(size * 0.2, middle);
	ctx.quadraticCurveTo(size * 0.5, -size * 0.12, size - 1, middle);
	ctx.quadraticCurveTo(size * 0.5, size * 1.12, size * 0.2, middle);
	ctx.fill();
	ctx.fillRect(1, middle - 1, size * 0.25, 2);
	// the line in the middle
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = "rgba(0,0,0,0.35)";
	ctx.fillRect(size * 0.25, middle - 0.75, size * 0.6, 1.5);
};

const drawSnowflake = (ctx, size) => {
	const middle = size / 2;
	ctx.strokeStyle = "#ffffff";
	ctx.lineWidth = size * 0.06;
	ctx.lineCap = "round";
	ctx.translate(middle, middle);
	ctx.beginPath();
	for (let i = 0; i < 6; i++) {
		ctx.rotate(Math.PI / 3);
		ctx.moveTo(0, 0);
		ctx.lineTo(middle * 0.9, 0);
		for (const side of [-1, 1]) {
			ctx.moveTo(middle * 0.5, 0);
			ctx.lineTo(middle * 0.75, side * middle * 0.25);
		}
	}
	ctx.stroke();
};

// four hearts with their tips in the middle
const drawClover = (ctx, size) => {
	ctx.translate(size / 2, size / 2);
	for (let i = 0; i < 4; i++) {
		ctx.save();
		ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
		ctx.scale(0.72, 0.9);
		ctx.translate(-SIZE / 2, -SIZE + 1);
		drawHeart(ctx);
		ctx.restore();
	}
	ctx.fillRect(-1.5, 0, 3, size / 2 - 1);
	// a line in the middle of every leaf
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = "rgba(0,0,0,0.35)";
	ctx.rotate(Math.PI / 4);
	ctx.fillRect(-1, -20, 2, 40);
	ctx.fillRect(-20, -1, 40, 2);
};

const drawBolt = (ctx, width, height) => {
	const middle = height / 2;
	ctx.strokeStyle = "#ffffff";
	ctx.shadowColor = "#ffffff";
	ctx.shadowBlur = 6;
	ctx.lineWidth = 2.5;
	ctx.lineJoin = "round";
	ctx.beginPath();
	[0, -7, 5, -3, 9, -6, 2, 0].forEach((y, i, all) => ctx.lineTo(6 + (i / (all.length - 1)) * (width - 12), middle + y));
	ctx.stroke();
};

// every side of the stone: how much lighter it is than the color, then its corners
const GEM_SIDES = [
	[5, [45, 34], [12, 66], [50, 66]],
	[18, [45, 34], [80, 34], [50, 66]],
	[28, [80, 34], [50, 66], [110, 66]],
	[12, [80, 34], [115, 34], [110, 66]],
	[-5, [115, 34], [148, 66], [110, 66]],
	[0, [12, 66], [50, 66], [80, 146]],
	[10, [50, 66], [110, 66], [80, 146]],
	[-14, [110, 66], [148, 66], [80, 146]]
];
const drawGem = ([hue, saturation, light]) => (ctx) => {
	ctx.lineJoin = "round";
	for (const [lighter, ...corners] of GEM_SIDES) {
		ctx.fillStyle = ctx.strokeStyle = `hsl(${hue}, ${saturation}%, ${light + lighter}%)`;
		ctx.beginPath();
		for (const [x, y] of corners) ctx.lineTo(x, y);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	}
};

const createImage = (draw, width = SIZE, height = width) => {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	ctx.fillStyle = "#ffffff";
	draw(ctx, width, height);
	return canvas;
};

const CONFETTI_COLORS = ["#ff4d5e", "#ffc53d", "#3ddc84", "#3da5ff", "#b26bff"];
const LEAF_COLORS = ["#e2502a", "#f09a2a", "#f2c83a"];
// hue, saturation and lightness, in the order of GEM_IMAGES
const GEM_COLORS = [[205, 35, 70], [215, 90, 50], [140, 75, 38], [352, 85, 46]];

// images every emitter can use, registered by name so configs stay short and readable; white ones take any color
const IMAGES = {
	[DEFAULT_PARTICLE]: createImage(drawDot),
	circle: createImage(drawCircle),
	star: createImage(drawStar),
	square: createImage((ctx) => ctx.fillRect(4, 4, SIZE - 8, SIZE - 8)),
	streak: createImage(drawStreak, 64, 8),
	ring: createImage(drawRing, 128),
	bubble: createImage(drawBubble, 64),
	petal: createImage(drawPetal),
	heart: createImage(drawHeart),
	plus: createImage(drawPlus),
	leaf: createImage(drawLeaf("#ffffff"), 48),
	snowflake: createImage(drawSnowflake, 64),
	clover: createImage(drawClover, 64),
	bolt: createImage(drawBolt, 128, 32),
	...Object.fromEntries(CONFETTI_IMAGES.map((name, i) => [name, createImage(drawPaper(CONFETTI_COLORS[i]))])),
	...Object.fromEntries(LEAF_IMAGES.map((name, i) => [name, createImage(drawLeaf(LEAF_COLORS[i]), 48)])),
	// the size of the gems in the games
	...Object.fromEntries(GEM_IMAGES.map((name, i) => [name, createImage(drawGem(GEM_COLORS[i]), 160)]))
};
for (const [name, canvas] of Object.entries(IMAGES)) Texture.addToCache(Texture.from(canvas), name);

export const BUILT_IN_IMAGES = Object.keys(IMAGES);

// the dot stands in for an image that is not loaded: pixi would try to download its name as a URL
export const getEmitterTexture = (name) => utils.TextureCache[name] || Texture.from(/^(https?|data|blob):/.test(name) ? name : DEFAULT_PARTICLE);

const toImageFile = async (canvas, name) => new File([await new Promise((resolve) => canvas.toBlob(resolve, "image/png"))], /\.\w+$/.test(name) ? name : `${name}.png`, { type: "image/png" });

export const getBuiltInFile = (name) => toImageFile(IMAGES[name], name);

const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true });

// every frame of a sheet as its own image file, named by the frame, so it is kept and exported like a picked image
export async function readSheetImages(files) {
	const { image, frames, scale } = await readSheet(files);
	return Promise.all(frames.sort((a, b) => byName(a[0], b[0])).map(async ([name, { frame, sourceSize, spriteSourceSize }]) => {
		const canvas = document.createElement("canvas");
		// a 720p or soft sheet is packed smaller; the game shows its frames in the full size
		canvas.width = Math.round((sourceSize?.w || frame.w) / scale);
		canvas.height = Math.round((sourceSize?.h || frame.h) / scale);
		const ctx = canvas.getContext("2d");
		ctx.scale(1 / scale, 1 / scale);
		ctx.drawImage(image, frame.x, frame.y, frame.w, frame.h, spriteSourceSize?.x || 0, spriteSourceSize?.y || 0, frame.w, frame.h);
		return { name, file: await toImageFile(canvas, name) };
	}));
}

export const sortByName = (files) => [...files].sort((a, b) => byName(a.name, b.name));

export function TextureImage({ texture, style }) {
	const canvasRef = useRef(null);
	useEffect(() => {
		const draw = () => {
			const { frame, baseTexture } = texture;
			const k = baseTexture.resolution;
			const canvas = canvasRef.current;
			canvas.width = Math.max(1, frame.width * k);
			canvas.height = Math.max(1, frame.height * k);
			canvas.getContext("2d").drawImage(baseTexture.resource.source, frame.x * k, frame.y * k, frame.width * k, frame.height * k, 0, 0, canvas.width, canvas.height);
		};
		if (texture.valid) {
			draw();
			return undefined;
		}
		texture.once("update", draw);
		return () => texture.off("update", draw);
	}, [texture]);
	return <canvas ref={canvasRef} style={style} />;
}
