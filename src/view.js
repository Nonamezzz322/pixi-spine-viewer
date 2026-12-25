// design sizes of our games, the same in all of them
export const DESIGN_SIZES = { desktop: { x: 1920, y: 1080 }, landscape: { x: 1920, y: 1080 }, portrait: { x: 1080, y: 1820 } };

// the stage scale of the game's resizer: the whole design size fits into the page
export const getGameScale = (viewport, { width, height }) => Math.min(width / DESIGN_SIZES[viewport].x, height / DESIGN_SIZES[viewport].y);

// which layout a page shows; a phone goes by its shape, like in the game's resizer
export const getLayout = (viewport, page) => (viewport !== "free" ? viewport : page.width > page.height ? "landscape" : "portrait");

// a page of any size in the middle of the scene area, drawn smaller only when it does not fit
export const getPageFrame = (page, area, margin) => {
	const k = Math.max(0.05, Math.min(1, (area.width - margin * 2) / page.width, (area.height - margin * 2) / page.height));
	const width = page.width * k;
	const height = page.height * k;
	return { left: (area.width - width) / 2, top: (area.height - height) / 2, width, height };
};

// iPhone 16 Pro screen in points, corners about 55 pt
const IPHONE = { width: 402, height: 874, radius: 55 };
// The part of the screen Safari gives to the page (window.innerWidth x innerHeight, which the game's resizer fits the stage into).
// Portrait: under the status bar (62), above the address bar and toolbar (134, the same as Safari has on iPhone 15 Pro).
// Landscape: between two black strips, as the games have no viewport-fit=cover; the bars are gone, the games ask to swipe them away.
const PAGE_INSETS = { portrait: { top: 62, bottom: 134, side: 0 }, landscape: { top: 0, bottom: 0, side: 62 } };

// the phone fitted into the scene area and the game's page inside it, in pixels; the margin keeps room for the scene buttons
export const getPhoneFrame = (viewport, area, margin) => {
	const portrait = viewport === "portrait";
	const screenWidth = portrait ? IPHONE.width : IPHONE.height;
	const screenHeight = portrait ? IPHONE.height : IPHONE.width;
	const { top: pageTop, bottom: pageBottom, side: pageSide } = PAGE_INSETS[viewport];
	const pageWidth = screenWidth - pageSide * 2;
	const pageHeight = screenHeight - pageTop - pageBottom;
	const k = Math.max(0.05, Math.min((area.width - margin * 2) / screenWidth, (area.height - margin * 2) / screenHeight));
	const width = screenWidth * k;
	const height = screenHeight * k;
	const left = (area.width - width) / 2;
	const top = (area.height - height) / 2;
	return {
		screenWidth,
		screenHeight,
		pageWidth,
		pageHeight,
		pageBottom,
		left,
		top,
		width,
		height,
		radius: IPHONE.radius * k,
		page: { left: left + pageSide * k, top: top + pageTop * k, width: pageWidth * k, height: pageHeight * k }
	};
};

const MAX_WHEEL_STEP = 0.05;

// How much one wheel event changes the zoom. It follows the scroll distance: a trackpad sends dozens of small events per swipe,
// so a fixed step for each one flies away. A pinch comes as ctrl + wheel with much smaller numbers.
// deltaMode is not read on purpose: Firefox then gives pixels like the other browsers.
export const getWheelChange = ({ deltaY, ctrlKey }) => {
	const step = -deltaY * (ctrlKey ? 0.01 : 0.001);
	return Math.exp(Math.min(MAX_WHEEL_STEP, Math.max(-MAX_WHEEL_STEP, step)));
};
