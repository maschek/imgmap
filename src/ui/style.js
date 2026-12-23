/**
 *	The look. A string and not a file, so that nobody forgets to load it, and it is allowed by
 *	strict content security policies as a constructed style sheet.
 *
 *	The one strong colour marks what is selected, on the image and in the list. It is the magenta
 *	that nautical charts are annotated with, because it stands out from almost any map or photo.
 */
const LIGHT = `
	--panel: var(--imgmap-panel, #fcfcfd); --raised: #fff; --stage: var(--imgmap-stage, #dfe2e6);
	--ink: var(--imgmap-ink, #1b1d21); --muted: #59606a; --line: var(--imgmap-line, #d3d7dd); --edge: #868d98; --hover: #eceef1;
	--mark: var(--imgmap-mark, #bd006e); --mark-soft: #fbe5f1; --warn: #8a4b00; --solid: #1b1d21; --on-solid: #fff; color-scheme: light;`;
const DARK = `
	--panel: var(--imgmap-panel, #1c1e22); --raised: #26292e; --stage: var(--imgmap-stage, #111215);
	--ink: var(--imgmap-ink, #eceef1); --muted: #a5acb7; --line: var(--imgmap-line, #363a41); --edge: #7b8391; --hover: #2c3036;
	--mark: var(--imgmap-mark, #ff86c3); --mark-soft: #46182f; --warn: #f0b35c; --solid: #eceef1; --on-solid: #1b1d21; color-scheme: dark;`;

export const css = `
/* everything that text would inherit from the page is set here; the page can change the size */
:host { display: block; box-sizing: border-box; block-size: 520px; ${LIGHT}
	font: 14px/1.4 var(--imgmap-font, system-ui, sans-serif); letter-spacing: normal; word-spacing: normal; text-align: start; text-indent: 0;
	text-shadow: none; text-transform: none; white-space: normal; cursor: auto; -webkit-text-size-adjust: 100%; }
@media (prefers-color-scheme: dark) { :host { ${DARK} } }
:host([theme=light]) { ${LIGHT} }
:host([theme=dark]) { ${DARK} }
:host([hidden]), [hidden] { display: none !important; }
*, *::before { box-sizing: border-box; }
/* a dialog that fits its content would else have no width */
.ui { container: ui / size; contain-intrinsic-size: 760px 320px; block-size: 100%; min-block-size: 320px;
	min-inline-size: 280px;/* Safari 16 does not know the size above */ color: var(--ink); background: var(--panel); }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 1px; }
.ui:focus { outline: none; }
::placeholder { color: var(--muted); opacity: 1; }
h2, p, ul { margin: 0; padding: 0; }
h2 { font-size: 14px; font-weight: 600; }
button, input, select, textarea { font: inherit; letter-spacing: inherit; color: inherit; margin: 0; }
button, select, input[type=radio] { cursor: pointer; }
:disabled { cursor: default !important; }
.layout { block-size: 100%; min-block-size: inherit; display: grid;
	grid-template: "bar bar" 48px "side view" minmax(0, 1fr) / clamp(236px, 30cqi, 340px) minmax(0, 1fr); position: relative; }

.bar { grid-area: bar; display: flex; align-items: center; gap: 12px; padding: 0 8px; border-block-end: 1px solid var(--line); min-inline-size: 0; }
.group { display: flex; align-items: center; gap: 2px; }
.space { flex: 1; }
.icon { inline-size: 20px; block-size: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-inline-size: 34px; block-size: 34px; padding: 0 7px;
	border: 0; border-radius: 6px; background: none; white-space: nowrap; }
.button:hover:not(:disabled) { background: var(--hover); }
.button:disabled, .choice input:disabled + .button { color: var(--muted); opacity: .55; }
.text { display: none; }
.drawing .button:first-child { background: var(--solid); color: var(--on-solid); }
.drawing .button:first-child .text, .modes .text { display: inline; }
.choice { position: relative; }
.choice input { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; opacity: 0; }
.choice input:checked + .button { background: var(--mark-soft); color: var(--mark); }
.choice input:checked:disabled + .button { background: none; color: var(--muted); }
.choice input:focus-visible + .button { outline: 2px solid var(--ink); outline-offset: 1px; }
.modes { border: 1px solid var(--line); border-radius: 8px; padding: 1px; }
.modes .button { block-size: 30px; }

.view { grid-area: view; position: relative; min-inline-size: 0; min-block-size: 0; background: var(--stage); overflow: hidden; }
.stage { position: absolute; inset: 0; overflow: auto; display: flex; padding: 12px; touch-action: none; overscroll-behavior: contain; }
.frame { margin: auto; flex: none; visibility: hidden; }
/* for images with transparent parts: dark and light drawings can both be seen on it */
.has-image .frame { visibility: visible; background: repeating-conic-gradient(#c9ccd1 0 25%, #dddfe3 0 50%) 0 0 / 16px 16px; box-shadow: 0 0 0 1px #0003; }
.imgmap-overlay { touch-action: none !important; }
.imgmap-overlay:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
.stage[data-tool=select] .imgmap-overlay { cursor: grab; }
.stage.is-panning .imgmap-overlay { cursor: grab !important; }
.stage.is-dragging .imgmap-overlay { cursor: grabbing !important; }
/* the areas: dark on a white edge, or in the strong colour, which is the same in the dark as it is on the image */
.imgmap-area { fill: #fff; fill-opacity: .22; stroke: #fffd; stroke-width: 4px; stroke-linejoin: round; }
.imgmap-line { display: inline; stroke: #1b1d21; stroke-width: 1.5px; }
.imgmap-area:focus-visible { stroke-width: 8px; }
.imgmap-selected { fill: #d6007c; }
.imgmap-selected .imgmap-line { stroke: #d6007c; stroke-width: 2px; }
.imgmap-busy .imgmap-selected { fill-opacity: .1; }
.imgmap-badge { display: inline; stroke: #1b1d21; stroke-width: 22px; }
.imgmap-label { font-family: system-ui, sans-serif; fill: #fff; stroke: none; }
.imgmap-selected .imgmap-badge { stroke: #d6007c; }
/* while testing nothing is selected */
.stage[data-tool=preview] .imgmap-area { fill: #fff; }
.stage[data-tool=preview] .imgmap-line { stroke: #1b1d21; stroke-width: 1.5px; }
.imgmap-handles, .imgmap-between { stroke: #d6007c; }
.imgmap-handles { stroke-width: 9px; }
.imgmap-between { stroke-width: 7px; }
@media (hover: hover) { .imgmap-area:hover { fill-opacity: .4; } }

.hint { position: absolute; inset: auto auto 10px 10px; max-inline-size: calc(100% - 170px); padding: 5px 10px; border-radius: 6px;
	background: var(--panel); color: var(--muted); font-size: 13px; pointer-events: none; overflow-wrap: anywhere; }
.hint.is-strong { color: var(--ink); font-weight: 600; }
.zoom { position: absolute; inset: auto 10px 10px auto; background: var(--panel); border-radius: 8px; padding: 1px; }
.measures { display: none; gap: 14px; padding: 0 10px 0 12px; margin-inline-end: 2px; border-inline-end: 1px solid var(--line); color: var(--muted); font-size: 13px; line-height: 24px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.position { display: flex; gap: 10px; color: var(--ink); }
.position span { min-inline-size: 46px; }
.percent { min-inline-size: 56px; font-variant-numeric: tabular-nums; }
.message { position: absolute; inset: 10px 10px auto; margin-inline: auto; inline-size: fit-content; padding: 8px 12px; border-radius: 6px; background: var(--solid); color: var(--on-solid); }
.message:empty { display: none; }
.empty { position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 24px; text-align: center; background: var(--stage); }
/* in the middle, but nothing is cut off if there is no room */
.empty::before, .empty::after { content: ""; flex: 1; }
.starts { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; }
.empty h2 { font-size: 20px; line-height: 1.25; }
.drop { position: absolute; inset: 0; display: none; place-content: center; border: 3px dashed; background: var(--mark-soft); color: var(--mark); font-size: 18px; font-weight: 600; pointer-events: none; }
.is-dropping .drop { display: grid; }

.side { grid-area: side; display: flex; flex-direction: column; min-block-size: 0; border-inline-end: 1px solid var(--line); }
.tabs { display: flex; gap: 4px; padding: 0 12px; border-block-end: 1px solid var(--line); flex: none; }
.tabs button { padding: 10px 8px 8px; border: 0; border-block-end: 2px solid transparent; background: none; color: var(--muted); }
.tabs button[aria-selected=true] { color: var(--ink); font-weight: 600; border-color: var(--ink); }
.count { font-weight: 400; color: var(--muted); }
.panel { flex: 1; min-block-size: 0; display: flex; flex-direction: column; }
.none { padding: 16px; color: var(--muted); }
.list { flex: 0 1 auto; max-block-size: 42%; overflow: auto; list-style: none; border-block-end: 1px solid var(--line); }
.list:focus-visible { outline-offset: -2px; }
.list li { display: grid; grid-template: "number name" "number note" / 26px minmax(0, 1fr); column-gap: 10px; align-items: center; padding: 7px 12px; cursor: pointer; }
.list li + li { border-block-start: 1px solid var(--line); }
.list li:hover { background: var(--hover); }
.list li[aria-selected=true] { background: var(--mark-soft); }
.number { grid-area: number; justify-self: center; min-inline-size: 24px; block-size: 24px; padding: 0 3px; background: var(--solid); color: var(--on-solid);
	font-size: 12px; font-weight: 600; line-height: 24px; text-align: center; font-variant-numeric: tabular-nums; }
/* in the shape of the area */
.number[data-shape=rect] { border-radius: 2px; block-size: 20px; line-height: 20px; min-inline-size: 26px; }
.number[data-shape=circle] { border-radius: 12px; }
.number[data-shape=poly] { clip-path: polygon(50% 0, 100% 38%, 82% 100%, 18% 100%, 0 38%); min-inline-size: 26px; block-size: 25px; line-height: 27px; }
.number[data-shape=default] { border-radius: 2px; background: none; color: var(--ink); outline: 1px dashed; outline-offset: -1px; }
.list li[aria-selected=true] .number:not([data-shape=default]) { background: var(--mark); color: var(--panel); }
.name, .note { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name { grid-area: name; }
.note { grid-area: note; font-size: 12px; color: var(--muted); }
.is-incomplete .note { color: var(--warn); }

.details { flex: 1; min-block-size: 0; overflow: auto; padding: 10px 12px 14px; }
.form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.head { display: flex; align-items: center; justify-content: space-between; min-block-size: 34px; }
.head .group { gap: 0; }
.head h2 { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.back { display: none; align-items: center; gap: 4px; min-block-size: 40px; padding: 0 8px 0 0; border: 0; background: none; white-space: nowrap; }
.muted { color: var(--muted); font-size: 13px; }
.field { display: grid; gap: 4px; min-inline-size: 0; }
.field label { font-size: 13px; }
.help { font-size: 12px; color: var(--muted); }
.field input, select, textarea { inline-size: 100%; min-inline-size: 0; min-block-size: 34px; padding: 6px 8px; border: 1px solid var(--edge); border-radius: 6px; background: var(--raised); }
textarea { display: block; resize: vertical; font-family: ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace; font-size: 13px; }
.numbers { display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 8px; align-items: end; }
.link { padding: 4px 0; border: 0; background: none; text-decoration: underline; text-underline-offset: 3px; text-align: start; }
.code-foot { display: grid; gap: 6px; background: var(--panel); }
.foot { flex: none; padding: 8px 12px; border-block-start: 1px solid var(--line); }

.issue { color: var(--warn); }

.code-panel { flex: 1; min-block-size: 0; display: flex; flex-direction: column; padding: 12px; gap: 10px; }
.code-actions { display: flex; gap: 6px; }
.code-actions .button { block-size: 38px; padding-inline: 10px; border: 1px solid var(--edge); }
.code-actions .text { display: inline; }
.code-actions .icon { display: none; }
.code-actions .primary { flex: 1; padding-inline: 10px; }
.code { flex: 1; min-block-size: 80px; resize: none; }
.code[aria-invalid=true] { border-color: var(--warn); }
.code[readonly] { background: var(--panel); }
.problem { color: var(--warn); }
.problem.is-ready { color: var(--ink); }
.problem:empty { display: none; }
.primary { min-block-size: 38px; padding: 0 16px; border: 0; border-radius: 6px; font-weight: 600; background: var(--solid); color: var(--on-solid); }
.secondary { min-block-size: 38px; padding: 0 16px; border: 1px solid var(--edge); border-radius: 6px; background: none; }
.primary:disabled { background: var(--hover); color: var(--muted); }

.dialog { inline-size: min(440px, calc(100vw - 24px)); padding: 20px; border: 1px solid var(--line); border-radius: 10px; color: var(--ink); background: var(--panel); }
.dialog::backdrop { background: #0008; }
.dialog h2 { font-size: 18px; margin-block-end: 8px; }
.answers { display: flex; flex-wrap: wrap; gap: 8px; margin-block-start: 16px; }

@container ui (min-width: 1020px) {
	.tools .text { display: inline; }
	.bar { gap: 16px; }
	.bar .button { padding-inline: 9px; }
}
/* Narrow: the buttons for drawing take the place of the tools */
@container ui (max-width: 899px) {
	.is-drawing-polygon .tools { display: none; }
}
@container ui (min-width: 1020px) and (max-width: 1399px) {
	.is-drawing-polygon .tools .text { display: none; }
}
@container ui (max-width: 799px) {
	.modes .text { display: none; }
}
@container ui (min-width: 1240px) {
	.bar > .button .text { display: inline; }
}
/* With a mouse, on large screens: the size of the image, and where the mouse is */
@media (hover: hover) {
	@container ui (min-width: 900px) {
		.measures { display: flex; }
		.hint { max-inline-size: calc(100% - 420px); }
	}
}
/* The side is narrow */
@container ui (min-width: 560px) and (max-width: 919px) {
	.code-actions .text { display: none; }
	.code-actions .icon { display: block; }
}
/* Before there is an image, the side has nothing to show */
.is-starting .side { display: none; }
.is-starting .layout { grid-template: "bar" 48px "view" minmax(0, 1fr) / 100%; }
/* Little room: the hint and the zoom get a strip of their own, if the image is made to fit */
@container ui (max-width: 559px) or (max-height: 479px) {
	.stage { padding-block-end: 60px; }
	.more { display: none; }
}
@media (pointer: coarse) {
	@container ui (min-width: 620px) {
		.layout { grid-template-rows: 52px minmax(0, 1fr); }
		.bar .button { min-inline-size: 44px; block-size: 44px; }
		.modes .button { block-size: 40px; }
		.zoom .button, .head .button { min-inline-size: 40px; block-size: 40px; }
	}
}
/* Low: list or properties, not both */
@container ui (max-height: 479px) {
	.has-selection .list, .has-selection .foot { display: none; }
	.has-selection .back { display: inline-flex; }
	.list { max-block-size: none; }
	.form .back + h2 { display: none; }
}
/* Phones: the image above, list or properties below, and larger targets */
@container ui (max-width: 559px) {
	.layout { grid-template: "bar" 52px "view" minmax(0, 1fr) "side" minmax(0, 46%) / 100%; }
	.bar { gap: 2px; padding: 0 4px; justify-content: space-between; }
	.bar .group { gap: 0; }
	.bar .button { min-inline-size: clamp(30px, 9.4cqi, 44px); block-size: 44px; padding: 0 2px; }
	.drawing .button:first-child { padding-inline: 8px; }
	/* no room in the toolbar: next to the tabs, which are at the top of the lower part */
	.modes { position: absolute; z-index: 1; inset: auto 6px calc(46% - 40px) auto; border: 0; }
	.bar .modes .button { inline-size: 44px; block-size: 38px; }
	.is-starting .modes { display: none; }
	.space { display: none; }
	.zoom .button { block-size: 40px; min-inline-size: 40px; }
	.hint { inset: auto 8px 8px; max-inline-size: calc(100% - 166px); font-size: 12px; line-height: 1.3; }
	/* it would cover a part of the image that is being worked on */
	.has-selection:not(.is-drawing-polygon, .is-testing) .hint:not(.is-strong) { display: none; }
	.side { border-inline-end: 0; border-block-start: 1px solid var(--line); }
	.panel { overflow: auto; }
	.list { flex: none; max-block-size: none; }
	.details { flex: none; overflow: visible; }
	.has-selection .list, .has-selection .foot { display: none; }
	.has-selection .back { display: inline-flex; }
	.form h2 { flex: 1; }
	.head .button { min-inline-size: 40px; block-size: 40px; padding: 0; }
	.list li { padding-block: 9px; }
	.code-panel { flex: none; padding-block-end: 0; }
	/* the button that all the work was for is always there */
	.code-foot { position: sticky; inset-block-end: 0; padding-block: 8px 12px; }
	.is-starting .layout { grid-template: "bar" 52px "view" minmax(0, 1fr) / 100%; }
	/* smaller text makes Safari on the iPhone zoom in */
	.field input, select, textarea { font-size: 16px; min-block-size: 40px; }
}
/* nothing to drop or paste with a finger */
@media (hover: none) { .empty p { display: none; } }
@media (forced-colors: active) {
	.choice input:checked + .button, .list li[aria-selected=true] { outline: 2px solid Highlight; outline-offset: -2px; }
}`;
