// mp4 opens everywhere; the browsers that can not make it give webm
const TYPES = ["video/mp4;codecs=avc1.640033", "video/mp4;codecs=avc1.42E01F", "video/webm;codecs=vp9", "video/webm"];
const BITS_PER_SECOND = 16_000_000;

// Records what a canvas shows. addFrame must be called right after the canvas is drawn, later WebGL has already cleared it.
export const startVideo = (source, background) => {
	const type = window.MediaRecorder && TYPES.find((item) => MediaRecorder.isTypeSupported(item));
	if (!type) throw new Error("this browser can not record a video");
	const canvas = document.createElement("canvas");
	// the video format takes only even sizes
	canvas.width = source.width - (source.width % 2);
	canvas.height = source.height - (source.height % 2);
	const ctx = canvas.getContext("2d");
	const recorder = new MediaRecorder(canvas.captureStream(60), { mimeType: type, videoBitsPerSecond: BITS_PER_SECOND });
	const chunks = [];
	recorder.ondataavailable = (e) => chunks.push(e.data);
	recorder.start();
	return {
		extension: type.includes("mp4") ? "mp4" : "webm",
		addFrame: () => {
			ctx.fillStyle = background;
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.drawImage(source, 0, 0);
		},
		stop: () => new Promise((resolve, reject) => {
			recorder.onstop = () => resolve(new Blob(chunks, { type: type.split(";")[0] }));
			recorder.onerror = (e) => reject(e.error);
			recorder.stop();
		})
	};
};
