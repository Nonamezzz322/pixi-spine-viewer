import React, { useEffect, useRef } from "react";
import { Texture, utils } from "pixi.js";
import { readSheet } from "./bitmapFonts";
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

const createImage = (draw) => {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = SIZE;
	const ctx = canvas.getContext("2d");
	ctx.fillStyle = "#ffffff";
	draw(ctx);
	return canvas;
};

// white images every emitter can use, registered by name so configs stay short and readable
const IMAGES = {
	[DEFAULT_PARTICLE]: createImage(drawDot),
	star: createImage(drawStar),
	square: createImage((ctx) => ctx.fillRect(4, 4, SIZE - 8, SIZE - 8))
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
	const { image, frames } = await readSheet(files);
	return Promise.all(frames.sort((a, b) => byName(a[0], b[0])).map(async ([name, { frame, sourceSize, spriteSourceSize }]) => {
		const canvas = document.createElement("canvas");
		canvas.width = sourceSize?.w || frame.w;
		canvas.height = sourceSize?.h || frame.h;
		canvas.getContext("2d").drawImage(image, frame.x, frame.y, frame.w, frame.h, spriteSourceSize?.x || 0, spriteSourceSize?.y || 0, frame.w, frame.h);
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
