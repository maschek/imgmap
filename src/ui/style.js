/**
 *	The look. A string and not a file, so that nobody forgets to load it, and it is allowed by
 *	strict content security policies as a constructed style sheet.
 *
 *	The one strong colour marks what is selected, on the image and in the list. On the image it is
 *	the same in both themes and always has a white edge, so that it can be seen on any photo.
 */
const LIGHT = `
	--panel: var(--imgmap-panel, #fcfcfd); --raised: #fff; --stage: var(--imgmap-stage, #dfe2e6);
	--ink: var(--imgmap-ink, #1b1d21); --muted: #59606a; --line: var(--imgmap-line, #d3d7dd); --edge: #868d98; --hover: #eceef1;
	--mark: var(--imgmap-mark, #0b57d0); --mark-soft: #e2ecfd; --warn: #8a4b00; --solid: #1b1d21; --on-solid: #fff; color-scheme: light;`;
const DARK = `
	--panel: var(--imgmap-panel, #1c1e22); --raised: #26292e; --stage: var(--imgmap-stage, #111215);
	--ink: var(--imgmap-ink, #eceef1); --muted: #a5acb7; --line: var(--imgmap-line, #363a41); --edge: #7b8391; --hover: #2c3036;
	--mark: var(--imgmap-mark, #8ab8ff); --mark-soft: #1a3158; --warn: #f0b35c; --solid: #eceef1; --on-solid: #1b1d21; color-scheme: dark;`;

export const css = `
/* everything that text would inherit from the page is set here; the page can change the size */
:host { --pick: #0b5cf0; display: block; box-sizing: border-box; block-size: 520px; ${LIGHT}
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
.button:disabled, .choice input:disabled + .button { color: var(--muted); opacity: .55; }
.icon path { transform-box: fill-box; transform-origin: center; transition: transform .2s; }
/* while it is smaller it is above the field of a choice, which has to get the click */
.icon { transition: scale .12s, rotate .25s; pointer-events: none; }
.button:active:not(:disabled) .icon, .choice:active .icon { scale: .86; }
/* not for fingers, where it would stay after the tap. What is gone with the click moves before it */
@media (hover: hover) {
	.button:hover:not(:disabled), .secondary:hover, .list li:hover { background: var(--hover); }
	:is(.primary, .drawing .button:first-child):hover:not(:disabled) { background: color-mix(in srgb, var(--solid) 84%, var(--panel)); }
	.tabs button:hover { color: var(--ink); }
	.link:hover { text-decoration-thickness: 2px; }
	.button:hover [data-icon=close] { rotate: 90deg; }
	.button:hover:not(:disabled) [data-icon=remove] path:last-child { transform: translateY(-2px) rotate(-10deg); }
}
.text { display: none; }
.drawing .button:first-child { background: var(--solid); color: var(--on-solid); font-weight: 600; }
.drawing .button:first-child:disabled { background: var(--hover); color: var(--muted); opacity: 1; }
.drawing .button:first-child .text, .modes .text { display: inline; }
.choice { position: relative; }
.choice input { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; opacity: 0; }
.choice input:checked + .button { background: var(--mark-soft); color: var(--mark); }
.choice input:checked:disabled + .button { background: none; color: var(--muted); }
.choice input:focus-visible + .button { outline: 2px solid var(--ink); outline-offset: 1px; }
.modes { border: 1px solid var(--line); border-radius: 8px; padding: 1px; }
.modes .button { block-size: 30px; }

.view { grid-area: view; container: view / size; position: relative; min-inline-size: 0; min-block-size: 0; background: var(--stage); overflow: hidden; }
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
/* only a touch, so that the image keeps its colours */
.imgmap-selected { fill: var(--pick); fill-opacity: .1; }
.imgmap-selected .imgmap-line { stroke: var(--pick); stroke-width: 2px; }
.imgmap-busy .imgmap-selected { fill-opacity: .05; }
.imgmap-badge { display: inline; stroke: #1b1d21; stroke-width: 22px; }
.imgmap-label { font-family: system-ui, sans-serif; fill: #fff; stroke: none; }
.imgmap-selected .imgmap-badge { stroke: var(--pick); }
/* while testing nothing is selected */
.stage[data-tool=preview] .imgmap-area { fill: #fff; }
.stage[data-tool=preview] .imgmap-selected:not(:hover) { fill-opacity: .22; }
.stage[data-tool=preview] .imgmap-line { stroke: #1b1d21; stroke-width: 1.5px; }
.imgmap-handles, .imgmap-between { stroke: var(--pick); }
.imgmap-handles { stroke-width: 9px; }
.imgmap-between { stroke-width: 7px; }
@media (hover: hover) { .imgmap-area:hover { fill-opacity: .4; } .stage:not([data-tool=preview]) .imgmap-selected:hover { fill-opacity: .16; } }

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
.empty { position: absolute; inset: 0; overflow: auto; display: flex; padding: 24px; text-align: center;
	background: radial-gradient(farthest-side, color-mix(in srgb, var(--mark) 10%, transparent), transparent),
		radial-gradient(circle, color-mix(in srgb, var(--ink) 16%, transparent) 1px, transparent 1.5px) 50% 50% / 22px 22px, var(--stage); }
/* in the middle, but nothing is cut off if there is no room */
.welcome { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.ways { display: flex; flex-direction: column; align-items: center; gap: 12px; min-inline-size: 0; max-inline-size: 430px; }
.starts { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; }
.empty h2 { font-size: 24px; line-height: 1.2; font-weight: 700; letter-spacing: -.015em; text-wrap: balance; }
.empty .primary { min-block-size: 44px; padding-inline: 20px; background: var(--mark); color: var(--panel); transition: translate .15s, box-shadow .15s; }
/* the class twice, because it is also a button like the others */
.empty .primary.primary:hover { background: var(--mark); translate: 0 -1px; box-shadow: 0 5px 14px color-mix(in srgb, var(--mark) 35%, transparent); }
.empty .primary:active { translate: none; box-shadow: none; }
.primary:hover [data-icon=open] path:last-child { transform: translateY(-2px); }
.stay { position: absolute; inset: 10px 10px auto auto; }

/* the picture of what the editor does; what is said here is how it looks after it has moved */
.scene { inline-size: 200px; flex: none; cursor: pointer; }
.scene svg { display: block; inline-size: 100%; overflow: visible; }
.scene svg * { transform-box: fill-box; transform-origin: center; }
.paper { fill: #fff; stroke: #0002; }
.card { transition: transform .35s cubic-bezier(.3, 1.5, .5, 1); }
.card-1 { transform: rotate(-9deg) translate(-10px, 2px) scale(.94); }
.card-2 { transform: rotate(6deg) translate(10px, 2px) scale(.96); }
.card-3 { transform: rotate(-2deg); }
.scene:hover .card-1, .is-dropping .card-1 { transform: rotate(-15deg) translate(-22px, 2px) scale(.94); }
.scene:hover .card-2, .is-dropping .card-2 { transform: rotate(12deg) translate(22px, 2px) scale(.96); }
.scene:hover .card-3 { transform: rotate(0deg) translateY(-4px); }
.made { stroke-linejoin: round; fill: none; }
.made-edge { stroke: #fff; stroke-width: 5px; fill: var(--pick); fill-opacity: .1; }
.made-line { stroke: var(--pick); stroke-width: 2.5px; }
.made-corners { stroke: var(--pick); stroke-width: 9px; stroke-linecap: square; }
.made-1 .made-edge { fill-opacity: .2; }
.chip rect { fill: #1b1d21; }
.chip text { fill: #fff; font: 600 13px system-ui, sans-serif; text-anchor: middle; }
.pointer { fill: #1b1d21; stroke: #fff; stroke-width: 2.5px; stroke-linejoin: round; }
.ripple { fill: none; stroke: #fff; stroke-width: 3px; opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
	.card { animation: card .5s cubic-bezier(.2, 1.2, .4, 1) backwards; }
	.card-2 { animation-delay: .08s; }
	.card-3 { animation-delay: .16s; }
	.made-edge, .made-line { animation: trace .5s ease-in-out backwards; }
	.made-corners { animation: appear .2s backwards; }
	.made-1 * { animation-delay: .7s; } .made-1 .made-corners { animation-delay: 1.15s; }
	.made-2 * { animation-delay: 1s; } .made-2 .made-corners { animation-delay: 1.45s; }
	.made-3 * { animation-delay: 1.3s; } .made-3 .made-corners { animation-delay: 1.75s; }
	.pointer { animation: point .7s 1.8s cubic-bezier(.3, .7, .3, 1) backwards, press .25s 2.5s; }
	.ripple { animation: ripple .6s 2.6s; }
	.chip { animation: chip .35s 2.7s cubic-bezier(.3, 1.6, .5, 1) backwards; }
}
@keyframes card { from { opacity: 0; transform: translateY(40px) rotate(0deg) scale(.8); } }
@keyframes trace { from { stroke-dasharray: 0 1; fill-opacity: 0; } to { stroke-dasharray: 1 0; } }
@keyframes appear { from { opacity: 0; } }
@keyframes point { from { opacity: 0; transform: translate(70px, 110px); } }
@keyframes press { 50% { transform: scale(.8); } }
@keyframes ripple { from { opacity: 1; transform: scale(.2); } to { opacity: 0; transform: scale(2); } }
@keyframes chip { from { opacity: 0; transform: translateY(14px) scale(.5); } }
.drop { position: absolute; inset: 10px; display: none; place-content: center; justify-items: center; gap: 8px; border: 3px dashed; border-radius: 14px;
	background: color-mix(in srgb, var(--mark-soft) 88%, transparent); color: var(--mark); font-size: 20px; font-weight: 600; pointer-events: none; }
.drop .icon { inline-size: 64px; block-size: 64px; stroke-width: 1.2; }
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
.list li { position: relative; display: grid; grid-template: "thumb name" "thumb note" / 52px minmax(0, 1fr); column-gap: 12px; padding: 8px 12px; cursor: pointer; }
.list li + li { border-block-start: 1px solid var(--line); }
.list li[aria-selected=true] { background: var(--mark-soft); }
.thumb { grid-area: thumb; position: relative; block-size: 40px; border-radius: 6px; background: var(--stage); transition: scale .2s cubic-bezier(.3, 1.6, .5, 1); }
.thumb canvas, .thumb svg { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; border-radius: inherit; }
/* the colours of the areas on the image, whatever the theme */
.thumb path { fill: none; stroke: #1b1d21; stroke-width: 2px; stroke-linejoin: round; }
.thumb[data-shape=default] { outline: 1.5px dashed var(--edge); outline-offset: 1px; }
@media (hover: hover) { .list li:hover .thumb { scale: 1.08; } }
.number { position: absolute; inset: 3px auto auto 5px; min-inline-size: 18px; block-size: 18px; padding: 0 4px; border-radius: 9px; background: var(--solid); color: var(--on-solid);
	box-shadow: 0 0 0 2px var(--panel); font-size: 11px; font-weight: 600; line-height: 18px; text-align: center; font-variant-numeric: tabular-nums; }
.list li[aria-selected=true] .number { background: var(--mark); color: var(--panel); box-shadow: 0 0 0 2px var(--mark-soft); }
.list li[aria-selected=true] .thumb path { stroke: var(--pick); stroke-width: 2.5px; }
.name, .note { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name { grid-area: name; align-self: end; }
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
.field :disabled { color: var(--muted); }
.code-foot { display: grid; gap: 6px; background: var(--panel); }
.foot { flex: none; padding: 8px 12px; border-block-start: 1px solid var(--line); }

.issue { color: var(--warn); }

.code-panel { flex: 1; min-block-size: 0; display: flex; flex-direction: column; padding: 12px; gap: 10px; }
.code-actions { display: flex; gap: 6px; }
.code-actions .button { block-size: 38px; padding-inline: 10px; border: 1px solid var(--edge); }
.code-actions .text { display: inline; }
.code-actions .button .icon { display: none; }
.code-actions .primary { flex: 1; padding-inline: 10px; }
.code { flex: 1; min-block-size: 80px; resize: none; }
.code[aria-invalid=true] { border-color: var(--warn); }
.code[readonly] { background: var(--panel); }
.problem { color: var(--warn); }
.problem.is-ready { color: var(--ink); }
.problem:empty { display: none; }
.primary { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-block-size: 38px; padding: 0 16px; border: 0; border-radius: 6px; font-weight: 600; background: var(--solid); color: var(--on-solid); }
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
	.code-actions .button .icon { display: block; }
}
/* Before there is an image, the side has nothing to show */
.is-starting .side { display: none; }
.is-starting .layout { grid-template: "bar" 48px "view" minmax(0, 1fr) / 100%; }
/* Little room: the hint and the zoom get a strip of their own, if the image is made to fit */
@container ui (max-width: 559px) or (max-height: 479px) {
	.stage { padding-block-end: 60px; }
	.more { display: none; }
}
/* Room for the picture beside the ways to start, above them, or not at all */
@container view (min-width: 720px) {
	.welcome { flex-direction: row; gap: clamp(32px, 7cqi, 88px); }
	.scene { inline-size: clamp(280px, 36cqi, 400px); }
	.ways { align-items: flex-start; text-align: start; gap: 14px; }
	.starts { justify-content: flex-start; }
	.empty h2 { font-size: 30px; }
}
@container view (max-width: 719px) and (max-height: 439px) { .scene { display: none; } }
/* so that all ways to start are in view on a phone on its side */
@container view (max-height: 359px) {
	.empty { padding-block: 12px; }
	.empty h2 { font-size: 22px; }
	.welcome .ways { gap: 8px; }
}
@media (pointer: coarse) {
	@container ui (min-width: 620px) {
		/* the title of an area beside its four buttons */
		.layout { grid-template-rows: 52px minmax(0, 1fr); grid-template-columns: clamp(272px, 30cqi, 340px) minmax(0, 1fr); }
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
	.form .back + h2, .back-text { display: none; }
	.back { min-inline-size: 40px; }
	.panel { overflow: auto; }
	.code-panel { flex: 1 0 auto; padding-block-end: 0; }
	.code-foot { position: sticky; inset-block-end: 0; padding-block: 8px 12px; }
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
	.code-panel { flex: 1 0 auto; padding-block-end: 0; }
	/* the button that all the work was for is always there */
	.code-foot { position: sticky; inset-block-end: 0; padding-block: 8px 12px; }
	.is-starting .layout { grid-template: "bar" 52px "view" minmax(0, 1fr) / 100%; }
	.field input, select, textarea { font-size: 16px; min-block-size: 40px; }
}
/* Small phones: no room for the title and the whole way back */
@container ui (max-width: 389px) {
	.back-text { display: none; }
	.back { min-inline-size: 40px; }
}
/* there is only the button to import then; above the field, so that both are in view on phones */
.code-panel.is-waiting { padding-block-end: 12px; }
.code-panel.is-waiting .code-foot { position: static; order: -1; padding: 0; }
.is-waiting .help { order: -2; }
@container ui (max-width: 559px) { .code-panel.is-waiting { gap: 6px; padding-block: 8px; } .is-waiting .code { block-size: 42px; min-block-size: 0; flex: 1 0 auto; } }
.is-waiting .code { min-block-size: 48px; }
.code-panel.is-waiting .button .text { display: inline; }
.code-panel.is-waiting .button .icon { display: none; }
@media (pointer: coarse) {
	/* smaller text makes Safari on the iPhone zoom in */
	.field input, select, textarea { font-size: 16px; min-block-size: 40px; }
	.stay { min-inline-size: 44px; block-size: 44px; }
	.link { min-block-size: 40px; }
	.primary, .secondary, .code-actions .button { min-block-size: 44px; }
}
/* nothing to drop or paste with a finger */
@media (hover: none) { .empty p { display: none; } }
/* one view goes over into the next */
@media (prefers-reduced-motion: no-preference) {
	.has-image .empty { transition: opacity .18s, display .18s allow-discrete; }
	.has-image .empty[hidden] { opacity: 0; pointer-events: none; }
	.is-dropping .drop { animation: drop .2s; }
	.is-dropping .drop path:last-child { animation: lift .5s ease-in-out infinite alternate; }
	.dialog { transition: opacity .18s, translate .18s, display .18s allow-discrete, overlay .18s allow-discrete; }
	.dialog:not([open]) { opacity: 0; translate: 0 8px; }
	.dialog[open] { animation: dialog .2s; }
}
@media (prefers-reduced-motion: reduce) { *, ::before { animation: none !important; transition: none !important; } }
@keyframes drop { from { opacity: 0; transform: scale(.97); } }
@keyframes lift { to { transform: translateY(-3px); } }
@keyframes dialog { from { opacity: 0; translate: 0 12px; } }
@media (forced-colors: active) {
	.choice input:checked + .button, .list li[aria-selected=true] { outline: 2px solid Highlight; outline-offset: -2px; }
}`;
