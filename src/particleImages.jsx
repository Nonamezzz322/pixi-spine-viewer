import React, { useEffect, useRef } from "react";
import { Texture, utils } from "pixi.js";
import { readSheet } from "./bitmapFonts";
import { CONFETTI_IMAGES } from "./particlePresets";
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
	...Object.fromEntries(CONFETTI_IMAGES.map((name, i) => [name, createImage(drawPaper(CONFETTI_COLORS[i]))]))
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
