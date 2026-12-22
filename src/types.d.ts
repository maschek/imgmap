/** Public types that JSDoc comments alone would make hard to read. */

/** Translations; keys that are left out stay English. */
export type ImgmapStrings = Partial<typeof import('./lang/en.js').default>;

/** An area. Internally the canvas element that draws it, plus these fields. */
export interface ImgmapArea extends HTMLCanvasElement {
	aid: number;
	shape: 'rect' | 'circle' | 'poly' | 'bezier1' | 'default' | 'undefined';
	/** The coordinates; empty for areas that came without any. */
	lastInput: string;
	ahref: string;
	aalt: string;
	atitle: string;
	atarget: string;
	/** Event handler attributes, only kept for the output. */
	ahandlers: Record<string, string>;
	/** All other attributes, only kept for the output. */
	aattrs: Record<string, string>;
	[field: string]: any;
}

export interface ImgmapCallbacks {
	onModeChanged?(mode: 0 | 1): void;
	onHtmlChanged?(html: string): void;
	onAddArea?(id: number): void;
	onRemoveArea?(id: number): void;
	onDrawArea?(id: number): void;
	onResizeArea?(id: number): void;
	onRelaxArea?(id: number): void;
	onFocusArea?(area: ImgmapArea): void;
	onBlurArea?(area: ImgmapArea): void;
	onMoveArea?(id: number): void;
	onSelectRow?(id: number): void;
	onLoadImage?(image: HTMLImageElement): void;
	onSetMap?(map: any): void;
	onGetMap?(html: string): void;
	onSelectArea?(area: ImgmapArea): void;
	onDblClickArea?(area: ImgmapArea): void;
	onStatusMessage?(message: string): void;
	onAreaChanged?(area: ImgmapArea): void;
}

export interface ImgmapConfig {
	/** The element (or its id) that the edited image is put into. */
	pic_container?: HTMLElement | string;
	mode?: 'editor' | 'editor2' | 'highlighter' | 'highlighter_spawn';
	/** Translated user interface strings, e.g. from the `lang/de` subpath. */
	strings?: ImgmapStrings;
	custom_callbacks?: ImgmapCallbacks;
	bounding_box?: boolean;
	label?: string;
	hint?: string;
	line_width?: number;
	cache_busting?: boolean;
	self_closing?: boolean;
	drag_draw?: boolean;
	loglevel?: number;
	/** Colors, opacities and the other options documented in the source. */
	[option: string]: any;
}
