# Pixi Spine Viewer Tool

Pixi Spine Viewer Tool is a web application for previewing and interacting with Spine animations using Pixi.js and pixi-spine. It has three tabs. The "UI" slider next to the theme switch sets the interface size (70–160%) and is kept in the browser.

**Spine Viewer** allows you to:

- Drag and drop Spine files (JSON, ATLAS, and images) to load animations.
- Play and pause the animation, with adjustable playback speed.
- Scale the Spine animation.
- Select animations and skins from a dropdown menu.
- See the Spine events of the animation: markers on the timeline, a list with their times and values (click one to go to its time) and a log of the events fired on every track.
- Put a circle or your own image into any slot, on top of the slot art or instead of it, and hide any slot.
- Adjust the scale of the attached markers.
- Resize the debug and side panels.
- Filter the list of slots.

**Scene Constructor** builds a small Pixi scene from several elements:

- Images, Spine animations, texts, bitmaps and particle emitters.
- Texts use the `MyriadPro` family of base-slot styles (Regular / Bold), drawn with the free Source Sans 3 look-alike, and have a full style editor with JSON import and export in the game `textStyle` format.
- Bitmaps work like the game's bitmap values: you type a number (decimals after `.` or `,`, "Decimals" fixes them, e.g. 2 for cents), "Is short" turns thousands and millions into 12.50k / 1.25m, "Scale to width" / "Min fit width" shrink the bitmap to a width budget like `scaleToWidth` / `minFitWidthPx`, and "Increment" counts up to the value with the game's countup ease over the set time. They use game-format bitmap fonts (the `numbers` font of base-slot is built in). The font editor imports a sheet (.json + .png), a folder of glyph images or a .fnt, lets you change glyph characters and exports the sheet in the game format.
- Emitter presets of base-slot (coin rain low / middle / high / highest) are added in one click, 500 px below the scene centre.
- A polygon mask (4 points by default) that clips the elements you tick: drag its points on the canvas, click the dot between two points to add one, double-click a point to delete it, or type the points in the panel.
- A fader like the game's (black curtain, alpha 0.9, 0.3 s fade): it darkens every layer under it, or only one chosen element.
- Spines play several tracks at the same time (animation, loop and alpha per track).
- The scene is autosaved in the browser (settings and file paths only, no images). In Chrome and Edge the files are read again from where you picked them after a reload (the browser may ask to allow access once; choose "Allow on every visit" to skip that); only files that are gone from their old place are reported. In other browsers you pick them again once. "Export .zip" packs `scene.json` with every file of the scene, "Import .zip" loads such a zip into any browser and keeps a copy of it in the browser (IndexedDB), so after a reload the scene reads its files from that zip again. "Clear scene" removes every element and forgets the kept zip and file places.
- Any element can be put into a spine slot, on top of the slot art or instead of it; it then follows the slot's bone. Emitters are dragged by their handle.
- View the scene on an iPhone 16 Pro the way the game looks in Safari, in landscape or portrait (icons at the top right of the scene): the stage fits the game design size (1920 × 1080, in portrait 1080 × 1820) into the page like the game's resizer, on desktop too. An element with scale 1 has the same size as in the game at zoom 100%; changing the view sets the zoom back to 100%. In portrait the page is 402 × 678 pt between the status bar and the Safari bars; in landscape it is 750 × 402 pt between two black strips, with the bars swiped away as the games ask. The buttons at the top left hide or show the side panels.
- "Phone page of any size" (the last icon) works like the game's resizer in a browser window: drag the page's corner or type its size, and the scene fits the page again. A page wider than it is high shows the landscape layout, any other the portrait one.
- Select and drag elements on the canvas, zoom with the slider (25–400%, sticks to 100% in the middle), the number next to it (5–1000%), the mouse wheel or a trackpad pinch (both zoom to the cursor), pan by dragging empty space.
- "Screenshot .png" under the scene saves the whole scene cut to the size of its assets: 1 scene unit is 1 pixel at any zoom, on a transparent background, without the outline and handles. The same button in an element's settings saves that element alone in its own size, without its scale and rotation.
- Edit position, scale, rotation, alpha and the settings of each element type; change layer order, hide or delete elements.
- Separate layouts like in the game: an element has its main values, used on desktop, and its own ones for a phone in landscape and in portrait. What you change by hand while a phone layout is shown (position, scale, Hide / Show, a spine's skin and animations) stays in that layout; until then it looks the same as on desktop, and "Use desktop" drops the layout's own values. Everything else is common. "Game config" shows the element as a piece of the game's TypeScript config (positions and scale for landscape and portrait, `desktop` when it is not the same as landscape, a bitmap's countup `textStyle` and bitmap-value props, a text style) with a Copy button.
- Configure emitters with the same settings panel as in the Particle Editor, or with any `@pixi/particle-emitter` JSON config (configs from the old Pixi Particles Editor are converted). "Starts after, s" makes an emitter wait, "Restart all" starts all emitters together.

**Particle Editor** makes effects for `@pixi/particle-emitter` 5:

- An effect is a list of emitters drawn together: add, copy, hide, reorder and delete them, or show only one (◉). "Starts after, s" lets an emitter start later than the others. The library has no such setting, so "Copy for game" writes it in a comment and the game starts that emitter itself.
- "Whole effect" changes the number of particles, size, speed, life and hue of all emitters at once; a double-click on a slider sets it back.
- Start from one of 121 presets in groups that fold, or from 12 ready effects of several emitters (grand explosion, jackpot, firework show and others). Every preset has a small picture that plays while you point at it, and the search looks in all groups. The groups: fire and smoke, magic and light, wins (explosions, fireworks, confetti, gems), coins, trails, nature (snow, rain, leaves, bubbles) and "From our games". The images they use (glow, star, streak, ring, bubble, heart, leaf, snowflake, clover, gem, confetti and others) are built in. A preset changes the selected emitter and keeps its own images, so one image can be tried with every effect; "+" adds it as a new emitter.
- "My effects" keeps your own effects with their images in this browser: save the current one under a name, open it later or add it to another effect. "Clear scene" does not delete them.
- "From our games" has the emitters of the games with their own numbers for landscape (`src/gamePresets.js`); point at a button to see which games use it. They are shown with the base-slot coins and drawn gems instead of the art of each game. A game has one emitter for every gem color, a gem preset gives all the colors at once with the same number of gems.
- Every change is seen at once on the particles that are already flying, also on pause: the emitter is played again up to the same moment with the same random numbers. An effect with an end repeats itself. The timeline goes to any moment, ◀ ▶ (or the arrow keys, with Shift ten) go frame by frame, "Always the same" starts every repeat with the same random numbers.
- "Before" shows the effect as it was when it was opened or put from a preset, "Remember" compares with how it looks now.
- "Motion" moves the whole effect in a circle, there and back, in a figure 8 or after the mouse, to show the trail it leaves; the trail presets turn it on. The motion goes with the emitters into the Scene Constructor, where every emitter has its own one. It is only a preview. A game gets the same trail when it calls `emitter.updateOwnerPos(x, y)` on every frame: if it moves the container instead, the particles move with it and there is no trail.
- On the canvas drag the emitter, its direction (big orange point), its spread (small orange point) and the size of the start area (blue point). The wheel zooms to the cursor, dragging empty space pans, "Game screen" shows the frame of the game, 1920 × 1080 or 1080 × 1820. "Picture…" puts a screenshot of the game under the effect.
- Start area "Line or frame": particles start along a line you edit on the canvas (drag the points, click between two to add one, double-click one to delete it), for example around a symbol or along a win line.
- Movement "Flight to a point": particles fly from the start area to a point with a bend, for example coins to a counter. Drag the point and the bend on the canvas.
- Size, alpha, color and speed over life are curves: click to add a point, drag it, double-click or press Delete to remove it; the arrow keys move a focused point. Ready palettes set the color in one click, "Take from" copies the color, movement or another part from another emitter.
- Drag the name of any number left or right to change it (Shift: 10 times faster).
- Drop images, a sheet (.json + image), an emitter .json or a project .zip anywhere on the tab. Several images are used at random, as an animation or one after another. The first own image keeps the size the built-in one had on the screen. An image a loaded config asks for is found by its name.
- Keys: undo and redo (Cmd/Ctrl + Z, with Shift), pause (Space), copy the emitter (Cmd/Ctrl + D), delete it (Delete), paste code of a game (Cmd/Ctrl + V). The speed is 0.1–2×.
- The numbers above the timeline show how many particles there are, how many times they cover the screen and the fps. They turn orange when the effect is heavier than the heaviest coin rain of our games. It is only a comparison, not a test on a phone.
- "Copy for game" gives every emitter as a TypeScript constant in the format the games pass to `upgradeConfig` (`EmitterConfigV1` or `EmitterConfigV2`); what this format can not hold is written in a comment. The JSON section has the current format of the library.
- "Paste from game" reads emitters back from copied TypeScript or JSON, also from an opened .ts file. The code is only read, never run, so a constant imported from another file has to be copied with it.
- "Save video" records the effect as .mp4, or .webm where the browser can not write mp4.
- "Add all to scene" puts all emitters with their images and motion into the Scene Constructor, the hidden ones come hidden; "All from Particle Editor" in the Scene Constructor does the same. Pressed again, they update the emitters already in the scene: what changed in the editor since the last time comes over, the place, the order and the changes made in the scene stay. "Export .zip" packs the configs and images; the Scene Constructor can import it too.
- The project is autosaved in the browser together with its images.

## Getting Started
Clone the repository and install dependencies:

```sh
git clone https://github.com/Nonamezzz322/pixi-spine-viewer.git
cd pixi-spine-viewer
```

Npm package manager is used to install dependencies and run scripts.
```sh
npm i
npm run build
npm run preview
npm test
```