/**
 *	Image Map Editor (imgmap) - in-browser imagemap editor
 *	Copyright (C) 2006 - 2008 Adam Maschek (adam.maschek @ gmail.com)
 *	
 *	This program is free software; you can redistribute it and/or
 *	modify it under the terms of the GNU General Public License
 *	as published by the Free Software Foundation; either version 2
 *	of the License, or (at your option) any later version.
 *	
 *	This program is distributed in the hope that it will be useful,
 *	but WITHOUT ANY WARRANTY; without even the implied warranty of
 *	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *	GNU General Public License for more details.
 *	
 *	You should have received a copy of the GNU General Public License
 *	along with this program; if not, write to the Free Software
 *	Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA  02110-1301, USA.
 */
/**
 *	@fileoverview
 *	Online Image Map Editor - main script file.
 *	This is the main script file of the Online Image Map Editor.
 * 
 *	TODO:
 *	-scriptload race condition fix
 *	-destroy/cleanup function ?
 *	-testing highlighter
 *	-cursor area_mousemove in opera not refreshing quite well - bug reported
 *	-get rid of memo array
 *	-highlight which control point is edited in html or form mode   
 *	-more comments, especially on config vars
 *	-make function names more logical
 *	- dumpconfig   
 *	-prepare for bad input /poly not properly closed?
 *	-prepare for % values in coords  
 *	 
 *	@date	26-02-2007 2:24:50
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@copyright Adam Maschek
 *	@version 2.3.1
 *	 
 */
/*jslint browser: true, newcap: false, white: false, onevar: false, plusplus: false, eqeqeq: false, nomen: false */
/*global imgmapStrings:true, window:false, G_vmlCanvasManager:false, opera:false */
/**
 *	@author	Adam Maschek
 *	@constructor
 *	@param config	The config object. 
 */
function imgmap(config) {

	/** Version string of imgmap */
	this.version = "2.3.1";
	
	/** Build date of imgmap */
	this.buildDate = "2026/12/22 21:43";
	
	/** Sequential build number of imgmap */
	this.buildNumber = "115";
	
	/** Config object of the imgmap instance */
	this.config = {};
	
	/** Status flag to indicate current drawing mode */
	this.is_drawing = 0;
	
	/**	Array to hold language strings */
	this.strings   = [];
	
	/** Helper array for some drawing operations */
	this.memory    = [];
	
	/**	Array to hold reference to all areas (canvases) */
	this.areas     = [];
	
	/**	Array to hold last log entries */
	this.logStore  = [];

	/**	Associative array to hold bound event handlers */
	this.eventHandlers  = {};
	
	this.currentid = 0;
	this.draggedId  = null;
	this.selectedId = null;
	/** id of the area that is highlighted because the mouse is over it */
	this.hoveredId  = null;
	this.nextShape = 'rect';

	/** possible values: 0 - edit, 1 - preview */
	this.viewmode  = 0;
	
	/** array of dynamically loaded javascripts */
	this.loadedScripts = [];
	this.isLoaded   = false;
	this.cntReloads = 0;
	
	/**	holds the name of the actively edited map, use getMapName to read it */
	this.mapname    = '';
	
	/**	holds the id of the actively edited map, use getMapIdto read it */
	this.mapid      = '';
	
	/** true while many areas are being placed, batchOffset is the position of the image then */
	this.isBatch     = false;
	this.batchOffset = null;

	/** watermark to attach to output */
	this.waterMark  = '<!-- Created by Online Image Map Editor (http://www.maschek.hu/imagemap/index) -->';
	
	/** global scale of areas (1-normal, 2-doubled, 0.5-half, etc.) */
	this.globalscale = 1;

	/** is_drawing draw mode constant */
	this.DM_RECTANGLE_DRAW          = 1;
	/** is_drawing draw mode constant */
	this.DM_RECTANGLE_MOVE          = 11;
	/** is_drawing draw mode constant */
	this.DM_RECTANGLE_RESIZE_TOP    = 12;
	/** is_drawing draw mode constant */
	this.DM_RECTANGLE_RESIZE_RIGHT  = 13;
	/** is_drawing draw mode constant */
	this.DM_RECTANGLE_RESIZE_BOTTOM = 14;
	/** is_drawing draw mode constant */
	this.DM_RECTANGLE_RESIZE_LEFT   = 15;
	
	/** is_drawing draw mode constant */
	this.DM_SQUARE_DRAW             = 2;
	/** is_drawing draw mode constant */
	this.DM_SQUARE_MOVE             = 21;
	/** is_drawing draw mode constant */
	this.DM_SQUARE_RESIZE_TOP       = 22;
	/** is_drawing draw mode constant */
	this.DM_SQUARE_RESIZE_RIGHT     = 23;
	/** is_drawing draw mode constant */
	this.DM_SQUARE_RESIZE_BOTTOM    = 24;
	/** is_drawing draw mode constant */
	this.DM_SQUARE_RESIZE_LEFT      = 25;
	
	/** is_drawing draw mode constant */
	this.DM_POLYGON_DRAW            = 3;
	/** is_drawing draw mode constant */
	this.DM_POLYGON_LASTDRAW        = 30;
	/** is_drawing draw mode constant */
	this.DM_POLYGON_MOVE            = 31;
	/** is_drawing draw mode constant */
	this.DM_POLYGON_RESIZE          = 32;

	/** is_drawing draw mode constant */
	this.DM_BEZIER_DRAW             = 4;
	/** is_drawing draw mode constant */
	this.DM_BEZIER_LASTDRAW         = 40;
	/** is_drawing draw mode constant */
	this.DM_BEZIER_MOVE             = 41;

	//set some config defaults below
	
	/**
	 *	Mode of operation
	 *	possible values:
	 *	editor - classical editor,
	 *	editor2 - dreamweaver style editor,
	 *	highlighter - map highlighter, will spawn imgmap instances for each map found in the current page
	 *	highlighter_spawn - internal mode after spawning imgmap objects
	 */
	this.config.mode     = "editor";
	
	this.config.baseroot    = '';
	this.config.lang        = '';
	this.config.defaultLang = 'en';
	this.config.loglevel    = 0;
	this.config.custom_callbacks = {};//possible values: see below!
	
	/**	Callback events that you can handle in your GUI. */
	this.event_types        = [
		'onModeChanged',
		'onHtmlChanged',
		'onAddArea',
		'onRemoveArea',
		'onDrawArea', 
		'onResizeArea',
		'onRelaxArea',
		'onFocusArea',
		'onBlurArea',
		'onMoveArea',
		'onSelectRow',
		'onLoadImage', 
		'onSetMap',
		'onGetMap',
		'onSelectArea',
		'onDblClickArea',
		'onStatusMessage',
		'onAreaChanged'];

	//default color values
	this.config.CL_DRAW_BOX        = '#E32636';
	this.config.CL_DRAW_SHAPE      = '#d00';
	this.config.CL_DRAW_BG         = '#fff';
	this.config.CL_NORM_BOX        = '#E32636';
	this.config.CL_NORM_SHAPE      = '#d00';
	this.config.CL_NORM_BG         = '#fff';
	this.config.CL_HIGHLIGHT_BOX   = '#E32636';
	this.config.CL_HIGHLIGHT_SHAPE = '#d00';
	this.config.CL_HIGHLIGHT_BG    = '#fff';
	this.config.CL_KNOB            = '#555';

	//fill color of the shapes themselves, empty for no fill
	//(the CL_*_BG colors above fill the whole bounding box, set those to transparent to see only the shape)
	this.config.CL_DRAW_FILL       = '';
	this.config.CL_NORM_FILL       = '';
	this.config.CL_HIGHLIGHT_FILL  = '';

	this.config.line_width         = 1;
	//width of the shape outlines in pixels, 0 for no outline
	this.config.draw_border_style      = 'dotted';
	//the css border style of rectangles and bounding boxes while drawing, moving or resizing
	this.config.norm_border_style      = 'solid';
	//the css border style of rectangles and bounding boxes while relaxed
	this.config.highlight_border_style = 'solid';
	//the css border style of rectangles and bounding boxes while highlighted

	this.config.bounding_box       = true;
	this.config.label              = '%n';
	//the format string of the area labels - possible values: %n - number, %c - coords, %h - href, %a - alt, %t - title
	
	this.config.label_class        = 'imgmap_label';
	//the css class to apply on labels
	this.config.label_style        = 'font: bold 10px Arial';
	//this.config.label_style        = 'font-weight: bold; font-size: 10px; font-family: Arial; color: #964';
	//the css style(s) to apply on labels
	
	this.config.hint               = '#%n %h';
	//the format string of the area mouseover hints - possible values: %n - number, %c - coords, %h - href, %a - alt, %t - title

	this.config.draw_opacity       = '35';
	//the opacity value of the area while drawing, moving or resizing - possible values 0 - 100 or range "(x)-y"	
	this.config.norm_opacity       = '50';
	//the opacity value of the area while relaxed - possible values 0 - 100	or range "(x)-y"
	this.config.highlight_opacity  = '70';
	//the opacity value of the area while highlighted - possible values 0 - 100 or range "(x)-y"
	this.config.cursor_default     = 'crosshair';		//auto/pointer
	//the css cursor while hovering over the image

	this.config.cache_busting      = true;
	//whether loadImage appends a timestamp to the image url to bypass the browser cache
	this.config.self_closing       = true;
	//whether to close area tags as in XHTML (<area ... />) in the output, set to false for valid HTML 4
	this.config.drag_draw          = false;
	//also finish rects and circles by releasing the mouse button after dragging, not only by a second click
	
	//browser sniff
	var ua = navigator.userAgent;
	this.isMSIE    = (navigator.appName == "Microsoft Internet Explorer") || (navigator.appName == 'Netscape' && navigator.userAgent.search('Trident') != -1);
	this.isMSIE5   = this.isMSIE && (ua.indexOf('MSIE 5')   != -1);
	this.isMSIE5_0 = this.isMSIE && (ua.indexOf('MSIE 5.0') != -1);
	this.isMSIE7   = this.isMSIE && (ua.indexOf('MSIE 7')   != -1);
	this.isGecko   = ua.indexOf('Gecko')  != -1;
	this.isSafari  = ua.indexOf('Safari') != -1;
	this.isOpera   = (typeof window.opera != 'undefined');
	
	this.setup(config);
}


/**
 *	Return an object given by id or object itself.
 *	@date	22-02-2007 0:14:50
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@param	objorid	A DOM object, or id of a DOM object.
 *	@return	The identified DOM object or null on error.
 */
imgmap.prototype.assignOID = function(objorid) {
	try {
		if (typeof objorid == 'undefined') {
			this.log("Undefined object passed to assignOID.");// Called from: " + arguments.callee.caller, 1);
			return null;
		}
		else if (typeof objorid == 'object') {
			return objorid;
		}
		else if (typeof objorid == 'string') {
			return document.getElementById(objorid);
		}
	}
	catch (err) {
		this.log("Error in assignOID", 1);
	}
	return null;
};


/**
 *	Main setup function.
 *	Can be called manually or constructor will call it.
 *	@date	22-02-2007 0:15:42
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@param	config	config object
 *	@return	True if all went ok.
 */
imgmap.prototype.setup = function(config) {
	//this.log('setup');

	//copy non-default config parameters to this.config
	for (var i in config) {
		if (Object.prototype.hasOwnProperty.call(config, i)) {
			this.config[i] = config[i];
		}
	}
	
	//set document event hooks
	this.addEvent(document, 'keydown',   this.eventHandlers.doc_keydown = this.doc_keydown.bind(this));
	this.addEvent(document, 'keyup',     this.eventHandlers.doc_keyup = this.doc_keyup.bind(this));
	this.eventHandlers.doc_mousedown = this.doc_mousedown.bind(this);
	if (document.addEventListener) {
		//while capturing, ie. before the areas get it, as those do not let it through to the document:
		//all other editors on the page have to know that something else gets selected
		document.addEventListener('mousedown', this.eventHandlers.doc_mousedown, true);
	}
	else {
		this.addEvent(document, 'mousedown', this.eventHandlers.doc_mousedown);
	}
	
	//set pic_container element - supposedly it already exists in the DOM
	if (config && config.pic_container) {
		this.pic_container = this.assignOID(config.pic_container);
		this.disableSelection(this.pic_container);
	}
	
	if (!this.config.baseroot) {
		//search for a base - theoretically there can only be one, but lets search
		//for the first non-empty
		var bases = document.getElementsByTagName('base');
		var base  = '';
		for (i=0; i<bases.length; i++) {//i declared earlier
			if (bases[i].href) {
				base = bases[i].href;
				//append slash if missing
				if (base.charAt(base.length-1) != '/') {
					base+= '/';
				}
				break;
			}
		}
		//search for scripts
		var scripts = document.getElementsByTagName('script');
		var found = false;
		for (i=0; i<scripts.length; i++) {//i declared earlier
			if (scripts[i].src && scripts[i].src.match(/imgmap\w*\.js(\?.*?)?$/)) {
				var src = scripts[i].src;
				//cut filename part, leave last slash
				src = src.substring(0, src.lastIndexOf('/') + 1);
				//set final baseroot path
				if (base && src.indexOf('://') == -1) {
					this.config.baseroot = base + src;
				}
				else {
					this.config.baseroot = src;
				}
				//exit loop
				found = true;
				break;
			}
		}
		if (!found && this.config.baseroot === '') {
			this.log("Unable to detect baseroot.", 1);
		}

	}

	//load excanvas js - as soon as possible
	if (this.isMSIE &&
		typeof window.CanvasRenderingContext2D == 'undefined' && typeof G_vmlCanvasManager == 'undefined') { 
		this.loadScript(this.config.baseroot + 'excanvas.js');
		//alert('loadcanvas');
	}
	//alert(this.config.baseroot);

	//load language js - as soon as possible
	if (!this.config.lang) {
		this.config.lang = this.detectLanguage();
	}
	if (typeof imgmapStrings == 'undefined') {
		//language file might have already been loaded (ex highlighter mode)
		this.loadScript(this.config.baseroot + 'lang_' + this.config.lang + '.js');
	}
	
	//check event hooks
	var j, le;
	for (i in this.config.custom_callbacks) {
		if (Object.prototype.hasOwnProperty.call(this.config.custom_callbacks, i)) {
			found = false;
			for (j = 0, le = this.event_types.length; j < le; j++) {
				if (i == this.event_types[j]) {
					found = true;
					break;
				}
			}
			if (!found) {
				this.log("Unknown custom callback: " + i, 1);
			}
		}
	}
	
	//hook onload event - as late as possible
	this.addEvent(window, 'load', this.onLoad.bind(this));
	return true;
};


/**
 *	currently unused
 *	@ignore
 */
imgmap.prototype.retryDelayed = function(fn, delay, tries) {
	if (typeof fn.tries == 'undefined') {fn.tries = 0;}
	//alert(fn.tries+1);
	if (fn.tries++ < tries) {
		//alert('ss');
		window.setTimeout(function() {
		fn.apply(this);
		}, delay);
	}
};


/**
 *	EVENT HANDLER: Handle event when the page with scripts is loaded.
 *	@date	22-02-2007 0:16:22
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@param	e	The event object.
 */
imgmap.prototype.onLoad = function(e) {
	if (this.isLoaded) {return true;}
	var _this = this;
	//this.log('readystate: ' +  document.readyState);
	if (typeof imgmapStrings == 'undefined') {
		if (this.cntReloads++ < 5) {
			//this.retryDelayed(_this.onLoad(), 1000, 3);
			window.setTimeout(function () {_this.onLoad(e);} ,1200);
			this.log('Delaying onload (language ' + this.config.lang + ' not loaded, try: ' + this.cntReloads + ')');
			return false;
		}
		else if (this.config.lang != this.config.defaultLang && this.config.defaultLang != 'en') {
			this.log('Falling back to default language: ' + this.config.defaultLang);
			this.cntReloads = 0;
			this.config.lang = this.config.defaultLang;
			this.loadScript(this.config.baseroot + 'lang_' + this.config.lang + '.js');
			window.setTimeout(function () {_this.onLoad(e);} ,1200);
			return false;
		}
		else if (this.config.lang != 'en') {
			this.log('Falling back to english language');
			this.cntReloads = 0;
			this.config.lang = 'en';
			this.loadScript(this.config.baseroot + 'lang_' + this.config.lang + '.js');
			window.setTimeout(function () {_this.onLoad(e);} ,1200);
			return false;
		}
	}
	//else
	try {
		this.loadStrings(imgmapStrings);
	}
	catch (err) {
		this.log("Unable to load language strings", 1);
	}
	
	//check if ExplorerCanvas correctly loaded - detect if browser supports canvas
	//alert(typeof G_vmlCanvasManager + this.isMSIE + typeof window.CanvasRenderingContext2D);
	if (this.isMSIE) {
		//alert('cccc');
		//alert(typeof G_vmlCanvasManager);
		if (typeof window.CanvasRenderingContext2D == 'undefined' && typeof G_vmlCanvasManager == 'undefined') {
			//alert('bbb');
			/*
			if (this.cntReloads++ < 5) {
				var _this = this;
				//this.retryDelayed(_this.onLoad(), 1000, 3);
				window.setTimeout(function () {
					_this.onLoad(e);
					}
					,1000
					);
				//alert('aaa');
				this.log('Delaying onload (excanvas not loaded, try: ' + this.cntReloads + ')');
				return false;
			}
			*/
			this.log(this.strings.ERR_EXCANVAS_LOAD, 2);//critical error
		}
	}
	
	if (this.config.mode == 'highlighter') {
		//call global scope function
		imgmap_spawnObjects(this.config);	
	}
	this.isLoaded = true;
	return true;
};


/**
 *	Attach new 'evt' event handler 'callback' to 'obj'
 *	@date	24-02-2007 21:16:20
 *	@param	obj	The object on which the handler is defined.
 *	@param	evt	The name of the event, like mousedown.
 *	@param	callback	The callback function (named if you want it to be removed).
 */
imgmap.prototype.addEvent = function(obj, evt, callback) {
	if (obj.attachEvent) {
		//Microsoft style registration model
		return obj.attachEvent("on" + evt, callback);
	}
	else if (obj.addEventListener) {
		//W3C style model
		obj.addEventListener(evt, callback, false);
		return true;
	}
	else {
		obj['on' + evt] = callback;
	}
};


/**
 *	Detach 'evt' event handled by 'callback' from 'obj' object.
 *	Callback must be a non anonymous function, see eventHandlers.
 *	@see	#eventHandlers 
 *	Example: myimgmap.removeEvent(myimgmap.pic, 'mousedown', myimgmap.eventHandlers.img_mousedown); 
 *	@date	24-11-2007 15:22:17
 *	@param	obj	The object on which the handler is defined.
 *	@param	evt	The name of the event, like mousedown.
 *	@param	callback	The named callback function.
 */
imgmap.prototype.removeEvent = function(obj, evt, callback) {
	if (obj.detachEvent) {
		//Microsoft style detach model
		return obj.detachEvent("on" + evt, callback);
	}
	else if (obj.removeEventListener) {
		//W3C style model
		obj.removeEventListener(evt, callback, false);
		obj.removeEventListener(evt, callback, true);//doc_mousedown is attached this way
		return true;
	}
	else {
		obj['on' + evt] = null;
	}
};


/**
 *	We need this because load events for scripts function slightly differently.
 *	@link	http://dean.edwards.name/weblog/2006/06/again/
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	24-03-2007 11:02:21
 */
imgmap.prototype.addLoadEvent = function(obj, callback) {
	if (obj.attachEvent) {
		//Microsoft style registration model
		return obj.attachEvent("onreadystatechange", callback);
	}
	else if (obj.addEventListener) {
		//W3C style registration model
		obj.addEventListener('load', callback, false);
		return true;
	}
	else {
		obj.onload = callback;
	}
};


/**
 *	Include another js script into the current document.
 *	@date	22-02-2007 0:17:04
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@param	url	The url of the script we want to load.
 *	@see	#script_load
 *	@see	#addLoadEvent
 */
imgmap.prototype.loadScript = function(url) {
	if (url === '') {return false;}
	if (this.loadedScripts[url] == 1) {return true;}//script already loaded
	this.log('Loading script: ' + url);
	//we might need this someday for safari?
	//var temp = '<script language="javascript" type="text/javascript" src="' + url + '"></script>';
	//document.write(temp);
	try {
		var head = document.getElementsByTagName('head')[0];
		var temp = document.createElement('SCRIPT');
		temp.setAttribute('language', 'javascript');
		temp.setAttribute('type', 'text/javascript');
		temp.setAttribute('src', url);
		//temp.setAttribute('defer', true);
		head.appendChild(temp);
		this.addLoadEvent(temp, this.script_load.bind(this));
	}
	catch (err) {
		this.log('Error loading script: ' + url);
	}
	return true;
};


/**
 *	EVENT HANDLER: Event handler of external script loaded.
 *	@param	e	The event object. 
 */
imgmap.prototype.script_load = function(e) {
	var obj = (this.isMSIE) ? window.event.srcElement : e.currentTarget;
	var url = obj.src;
	var complete = false;
	if (typeof obj.readyState != 'undefined') {
		//explorer
		if (obj.readyState == 'complete' || obj.readyState == 'loaded') {
			complete = true;
		}
	}
	else {
		//other browsers?
		complete = true;
	}
	if (complete) {
		this.loadedScripts[url] = 1;
		this.log('Loaded script: ' + url);
		return true;
	}
};


/**
 *	Load strings from a key:value object to the prototype strings array.
 *	@author adam
 *	@date	2007
 *	@param	obj	Javascript object that holds key:value pairs.
 */
imgmap.prototype.loadStrings = function(obj) {
	for (var key in obj) {
		if (Object.prototype.hasOwnProperty.call(obj, key)) {
			this.strings[key] = obj[key];
		}
	}
};


/**
 *	This function is to load a given img url to the pic_container.
 *	
 *	Loading an image will clear all current maps.
 *	@see	#useImage 
 *	@param img The imageurl or object to load (if object, function will get url, and do a recall)
 *	@param imgw The width we want to force on the image	(optional)
 *	@param imgh The height we want to force on the image (optional)
 *	@returns True on success 
 */
imgmap.prototype.loadImage = function(img, imgw, imgh) {
	//test for container
	if (typeof this.pic_container == 'undefined') {
		this.log('You must have pic_container defined to use loadImage!', 2);
		return false;
	}
	//areas can not be removed in preview mode
	if (this.viewmode === 1) {this.togglePreview();}
	//wipe all
	this.removeAllAreas();
	//abandon unfinished drawing
	this.is_drawing = 0;
	//reset scale
	this.globalscale = 1;
	this.fireEvent('onHtmlChanged', '');//empty
	if (!this._getLastArea()) {
		//init with one new area if there was none editable
		if (this.config.mode != "editor2") {this.addNewArea();}
	}
	if (typeof img == 'string') {
		//there is an image given with url to load
		if (typeof this.pic == 'undefined') {
			this.pic = document.createElement('IMG');
			this.pic_container.appendChild(this.pic);
			//event handler hooking - only at the first load
			this.addEvent(this.pic, 'mousedown', this.eventHandlers.img_mousedown = this.img_mousedown.bind(this));
			this.addEvent(this.pic, 'mouseup',   this.eventHandlers.img_mouseup = this.img_mouseup.bind(this));
			this.addEvent(this.pic, 'mousemove', this.eventHandlers.img_mousemove = this.img_mousemove.bind(this));
			this.addEvent(this.pic, 'dragstart', this.eventHandlers.img_dragstart = this.img_dragstart.bind(this));
			this.pic.style.cursor = this.config.cursor_default;
		}
		//img ='../../'+img;
		this.log('Loading image: ' + img, 0);
		//calculate timestamp to bypass browser cache mechanism
		var q = '?';
		if (img.indexOf('?') > -1) {
			q = '&';
		}
		//blob:/data: URLs are local and uncacheable; a query string makes them
		//invalid (ERR_FILE_NOT_FOUND), so skip the cache-busting timestamp
		if (!this.config.cache_busting || img.substr(0, 5) === 'blob:' || img.substr(0, 5) === 'data:') {
			this.pic.src = img;
		} else {
			this.pic.src = img + q + (new Date().getTime());
		}
		//drop the size of the previous image
		this.pic.removeAttribute('width');
		this.pic.removeAttribute('height');
		if (imgw && imgw > 0) {this.pic.setAttribute('width',  imgw);}
		if (imgh && imgh > 0) {this.pic.setAttribute('height', imgh);}
		this.fireEvent('onLoadImage', this.pic);
		return true;
	}
	else if (typeof img == 'object') {
		//we have to use the src of the image object
		var src = img.src; //img.getAttribute('src');
		if (src === '' && img.getAttribute('mce_src') !== '') {
			//if it is a tinymce object, it has no src but mce_src attribute!
			src = img.getAttribute('mce_src');
		}
		else if (src === '' && img.getAttribute('_fcksavedurl') !== '') {
			//if it is an fck object, it might have only _fcksavedurl attribute!
			src = img.getAttribute('_fcksavedurl');
		}
		// Get the displayed dimensions of the image
		if (!imgw) {
			imgw = img.clientWidth;
		}
		if (!imgh) {
			imgh = img.clientHeight;
		}
		//recurse, this time with the url string
		return this.loadImage(src, imgw, imgh);
	}
};


/**
 *	We use this when there is an existing image object we want to handle with imgmap.
 *	Mainly used in highlighter mode.
 *	@author	adam
 *	@see	#loadImage
 *	@see	#imgmap_spawnObjects
 *	@date	2007
 *	@param	img	DOM object or id of image we want to use.
 */
imgmap.prototype.useImage = function(img) {
	//wipe all
	this.removeAllAreas();
	if (!this._getLastArea()) {
		//init with one new area if there was none editable
		if (this.config.mode != "editor2") {this.addNewArea();}
	}
	img = this.assignOID(img);
	if (typeof img == 'object') {
		if (typeof this.pic != 'undefined') {
			//remove previous handlers
			this.removeEvent(this.pic, 'mousedown', this.eventHandlers.img_mousedown);
			this.removeEvent(this.pic, 'mouseup',   this.eventHandlers.img_mouseup);
			this.removeEvent(this.pic, 'mousemove', this.eventHandlers.img_mousemove);
			this.removeEvent(this.pic, 'dragstart', this.eventHandlers.img_dragstart);
			this.pic.style.cursor = '';
		}
		this.pic = img;
		//hook event handlers
		this.addEvent(this.pic, 'mousedown', this.eventHandlers.img_mousedown = this.img_mousedown.bind(this));
		this.addEvent(this.pic, 'mouseup',   this.eventHandlers.img_mouseup = this.img_mouseup.bind(this));
		this.addEvent(this.pic, 'mousemove', this.eventHandlers.img_mousemove = this.img_mousemove.bind(this));
		this.addEvent(this.pic, 'dragstart', this.eventHandlers.img_dragstart = this.img_dragstart.bind(this));
		this.pic.style.cursor = this.config.cursor_default;
		
		if (this.pic.parentNode.className == 'pic_container') {
			//use existing container
			this.pic_container = this.pic.parentNode;
		}
		else {
			//dynamically create container
			this.pic_container = document.createElement("div");
			this.pic_container.className = 'pic_container';
			this.pic.parentNode.insertBefore(this.pic_container, this.pic);
			//ref: If the node already exists it is removed from current parent node, then added to new parent node.
			this.pic_container.appendChild(this.pic);
		}

		this.fireEvent('onLoadImage', this.pic);
		return true;
	}
};


/**
 *	Fires custom hook onStatusMessage, passing the status string.
 *	Use this to update your GUI. 
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	26-07-2008 13:22:54
 *	@param	str	The status string
 */
imgmap.prototype.statusMessage = function(str) {
	this.fireEvent('onStatusMessage', str);
};


/**
 *	Adds basic logging functionality using firebug console object if available.
 *	@date	20-02-2007 17:55:18
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@param	obj	The object or string you want to debug/echo.
 *	@level	level	The log level, 0 being the smallest issue.  
 */
imgmap.prototype.log = function(obj, level) {
	if (level === '' || typeof level == 'undefined') {level = 0;}
	if (this.config.loglevel != -1 && level >= this.config.loglevel) {
		this.logStore.push({level: level, obj: obj});
	}
	if (typeof console == 'object') {
		console.log(obj);
	}
	else if (this.isOpera) {
		opera.postError(level + ': ' + obj);
	}
	else {
		if (level > 1) {
			//alert(level + ': ' + obj);
			//dump with all pevious errors:
			var msg = '';
			for (var i=0, le = this.logStore.length; i<le; i++) {
				msg+= this.logStore[i].level + ': ' + this.logStore[i].obj + "\n";
			}
			alert(msg);
		}
		else {
			window.defaultStatus = (level + ': ' + obj);
		}
	}
};


/**
 *	Produces the image map HTML output with the defined areas.
 *	Invokes getMapInnerHTML. 
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	2006-06-06 15:10:27
 *	@param	flags	'noscale' to prevent scaling of coordinates, 'nohandlers' to leave out event
 *		handlers and all attributes that can not be edited here. Both are used in preview mode
 *		and can be combined.
 *	@return The generated html code. 
 */
imgmap.prototype.getMapHTML = function(flags) {
	var html = '<map id="'+this.escapeHTML(this.getMapId())+'" name="'+this.escapeHTML(this.getMapName())+'">' + this.getMapInnerHTML(flags) + this.waterMark + '</map>';
	this.fireEvent('onGetMap', html);
	//alert(html);
	return html;
};


/**
 *	Get the map areas part only of the current imagemap.
 *	@see	#getMapHTML 
 *	@author	adam
 *	@param	flags	See getMapHTML.
 *	@return	The generated map code without the map wrapper.  
 */
imgmap.prototype.getMapInnerHTML = function(flags) {
	var html, coords, others, name;
	html = '';
	//foreach area properties
	for (var i=0, le = this.areas.length; i<le; i++) {
		if (this.areas[i]) {
			if (this.areas[i].shape && this.areas[i].shape != 'undefined') {
				//areas without coords are kept as they came, see _hideArea
				coords = (this.areas[i].shape == 'default') ? '' : (this.areas[i].lastInput || '');
				if (coords && flags && flags.match(/noscale/)) {
					//for preview use real coordinates, not scaled
					var cs = coords.split(',');
					for (var j=0, le2 = cs.length; j<le2; j++) {
						cs[j] = Math.round(cs[j] * this.globalscale);
					}
					coords = cs.join(',');
				}
				others = '';
				if (!flags || !flags.match(/nohandlers/)) {
					for (name in this.areas[i].aattrs) {
						if (Object.prototype.hasOwnProperty.call(this.areas[i].aattrs, name)) {
							others+= ' ' + name + '="' + this.escapeHTML(this.areas[i].aattrs[name]) + '"';
						}
					}
					for (name in this.areas[i].ahandlers) {
						if (Object.prototype.hasOwnProperty.call(this.areas[i].ahandlers, name)) {
							others+= ' ' + name + '="' + this.escapeHTML(this.areas[i].ahandlers[name]) + '"';
						}
					}
				}
				html+= '<area shape="' + this.areas[i].shape + '"' +
					' alt="' + this.escapeHTML(this.areas[i].aalt) + '"' +
					' title="' + this.escapeHTML(this.areas[i].atitle) + '"' +
					(coords ? ' coords="' + this.escapeHTML(coords) + '"' : '') +
					' href="' +	this.escapeHTML(this.areas[i].ahref) + '"' +
					' target="' + this.escapeHTML(this.areas[i].atarget) + '"' + others +
					(this.config.self_closing ? ' />' : '>');
			}
		}
	}
	//alert(html);
	return html;
};


/**
 *	Get the map name of the current imagemap.
 *	If doesnt exist, nor map id, generate a new name based on timestamp.
 *	The most portable solution is to use the same value for id and name.
 *	This also conforms the HTML 5 specification, that says:
 *	"If the id  attribute is also specified, both attributes must have the same value."   
 *	@link	http://www.w3.org/html/wg/html5/#the-map-element
 *	@author	adam
 *	@see	#getMapId
 *	@return The name of the map.
 */
imgmap.prototype.getMapName = function() {
	if (this.mapname === '') {
		if (this.mapid !== '') {return this.mapid;}
		var now = new Date();
		this.mapname = 'imgmap' + now.getFullYear() + (now.getMonth()+1) + now.getDate() + now.getHours() + now.getMinutes() + now.getSeconds();
	}
	return this.mapname;
};


/**
 *	Get the map id of the current imagemap.
 *	If doesnt exist, use map name.
 *	@author	adam
 *	@see	#getMapName
 *	@return	The id of the map.    
 */
imgmap.prototype.getMapId = function() {
	if (this.mapid === '') {
		this.mapid = this.getMapName();
	}
	return this.mapid;
};


/**
 *	Convert wild shape names to normal ones.
 *	@date	25-12-2008 19:27:06
 *	@param	shape	The name of the shape to convert.
 *	@return	The normalized shape name, rect if unknown. (The shape called default is the whole image.)
 */
imgmap.prototype._normShape = function(shape) {
	if (!shape) {return 'rect';}
	shape = this.trim(shape).toLowerCase();
	if (shape.substring(0, 4) == 'rect') {return 'rect';}
	if (shape.substring(0, 4) == 'circ') {return 'circle';}
	if (shape.substring(0, 4) == 'poly') {return 'poly';}
	if (shape == 'default') {return 'default';}
	return 'rect';
};


/**
 *	Try to normalize coordinates that came from:
 *	1. html textarea
 *	2. user input in the active area's input field
 *	3. from the html source in case of plugins or highlighter
 *	Example of inputs that need to be handled:
 *		035,035 075,062
 *		150,217, 190,257, 150,297,110,257
 *	@author	adam
 *	@param	coords	The coordinates in a string.
 *	@param	shape	The shape of the object (rect, circle, poly, bezier1).
 *	@param	flag	Flags that modify the operation. (fromcircle, frompoly, fromrect, preserve)
 *	@returns The normalized coordinates. 
 */
imgmap.prototype._normCoords = function(coords, shape, flag) {
	//function level var declarations
	var i;//generic cycle counter
	var sx;//smallest x
	var sy;//smallest y
	var gx;//greatest x
	var gy;//greatest y
	var temp, le;
	
	//console.log('normcoords: ' + coords + ' - ' + shape + ' - ' + flag);
	coords = this.trim(coords);
	if (coords === '' || shape == 'default') {return '';}//default is the whole image, it has no coords
	var oldcoords = coords;
	//pick the numbers, whatever is between them - a minus is a sign, unless it stands between two numbers
	//other software might create decimal points, respect them
	var parts = coords.replace(/([\d.])-/g, "$1 ").match(/-?\d+(\.\d+)?/g);
	if (!parts) {return oldcoords;}//not a single number, leave it alone
	for (i=0, le = parts.length; i<le; i++) {
		parts[i] = parts[i].replace(/^(-?)0+(\d)/, "$1$2");//cut leading zeros
	}
	coords = parts.join(',');
	//now fix other issues
	if (shape == 'rect') {
		if (flag == 'fromcircle') {
			var r = parts[2];
			parts[0] = parts[0] - r;
			parts[1] = parts[1] - r;
			parts[2] = parseInt(parts[0], 10) + 2 * r;
			parts[3] = parseInt(parts[1], 10) + 2 * r;
		}
		else if (flag == 'frompoly') {
			sx = parseInt(parts[0], 10); gx = parseInt(parts[0], 10);
			sy = parseInt(parts[1], 10); gy = parseInt(parts[1], 10);
			for (i=0, le = parts.length; i<le; i++) {
				if (i % 2 === 0 && parseInt(parts[i], 10) < sx) {
					sx = parseInt(parts[i], 10);}
				if (i % 2 === 1 && parseInt(parts[i], 10) < sy) {
					sy = parseInt(parts[i], 10);}
				if (i % 2 === 0 && parseInt(parts[i], 10) > gx) {
					gx = parseInt(parts[i], 10);}
				if (i % 2 === 1 && parseInt(parts[i], 10) > gy) {
					gy = parseInt(parts[i], 10);}
				//console.log(sx+","+sy+","+gx+","+gy);
			}
			parts[0] = sx; parts[1] = sy;
			parts[2] = gx; parts[3] = gy;
		}
		//missing ones only, areas may reach over the edges of the image
		if (isNaN(parseInt(parts[1], 10))) {parts[1] = parts[0];}
		if (isNaN(parseInt(parts[2], 10))) {parts[2] = parseInt(parts[0], 10) + 10;}
		if (isNaN(parseInt(parts[3], 10))) {parts[3] = parseInt(parts[1], 10) + 10;}
		if (parseInt(parts[0], 10) > parseInt(parts[2], 10)) {
			temp = parts[0];
			parts[0] = parts[2];
			parts[2] = temp;
		}
		if (parseInt(parts[1], 10) > parseInt(parts[3], 10)) {
			temp = parts[1];
			parts[1] = parts[3];
			parts[3] = temp;
		}
		coords = parts[0]+","+parts[1]+","+parts[2]+","+parts[3];
		//console.log(coords);
	}
	else if (shape == 'circle') {
		if (flag == 'fromrect') {
			sx = parseInt(parts[0], 10); gx = parseInt(parts[2], 10);
			sy = parseInt(parts[1], 10); gy = parseInt(parts[3], 10);
			//use smaller side
			parts[2] = (gx - sx < gy - sy) ? gx - sx : gy - sy;
			parts[2] = Math.floor(parts[2] / 2);//radius
			parts[0] = sx + parts[2];
			parts[1] = sy + parts[2];
		}
		else if (flag == 'frompoly') {
			sx = parseInt(parts[0], 10); gx = parseInt(parts[0], 10);
			sy = parseInt(parts[1], 10); gy = parseInt(parts[1], 10);
			for (i=0, le = parts.length; i<le; i++) {
				if (i % 2 === 0 && parseInt(parts[i], 10) < sx) {
					sx = parseInt(parts[i], 10);}
				if (i % 2 === 1 && parseInt(parts[i], 10) < sy) {
					sy = parseInt(parts[i], 10);}
				if (i % 2 === 0 && parseInt(parts[i], 10) > gx) {
					gx = parseInt(parts[i], 10);}
				if (i % 2 === 1 && parseInt(parts[i], 10) > gy) {
					gy = parseInt(parts[i], 10);}
				//console.log(sx+","+sy+","+gx+","+gy);
			}
			//use smaller side
			parts[2] = (gx - sx < gy - sy) ? gx - sx : gy - sy;
			parts[2] = Math.floor(parts[2] / 2);//radius
			parts[0] = sx + parts[2];
			parts[1] = sy + parts[2];
		}
		if (isNaN(parseInt(parts[1], 10))) {parts[1] = parts[0];}
		if (!(parseInt(parts[2], 10) > 0)) {parts[2] = 10;}
		coords = parts[0]+","+parts[1]+","+parts[2];
	}
	else if (shape == 'poly') {
		if (flag == 'fromrect') {
			parts[4] = parts[2];
			parts[5] = parts[3];
			parts[2] = parts[0];
			parts[6] = parts[4];
			parts[7] = parts[1];
		}
		else if (flag == 'fromcircle') {
			//@url http://www.pixelwit.com/blog/2007/06/29/basic-circle-drawing-actionscript/
			var centerX = parseInt(parts[0], 10);
			var centerY = parseInt(parts[1], 10);
			var radius  = parseInt(parts[2], 10);
			var j = 0;
			parts[j++] = centerX + radius;
			parts[j++] = centerY;
			var sides = 60;//constant = sides the fake circle will have
			for (i=0; i<=sides; i++) {
				var pointRatio = i/sides;
				var xSteps = Math.cos(pointRatio*2*Math.PI);
				var ySteps = Math.sin(pointRatio*2*Math.PI);
				var pointX = centerX + xSteps * radius;
				var pointY = centerY + ySteps * radius;
				parts[j++] = Math.round(pointX);
				parts[j++] = Math.round(pointY);
			}
			//console.log(parts);
		}
		coords = parts.join(',');
	}
	else if (shape == 'bezier1') {
		coords = parts.join(',');
	}
	if (flag == 'preserve' && oldcoords != coords) {
		//return original and throw error
		//throw "invalid coords";
		return oldcoords;
	}
	return coords;
};


/**
 *	Sets the coordinates according to the given HTML map code or DOM object.
 *	A string may contain other markup around the map, the first map is used.
 *	If there is no map in it, the current areas are left alone.
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	2006-06-07 11:47:16
 *	@param	map	DOM object or string of a map you want to apply.
 *	@return	True on success, false if there was no map
 */   
imgmap.prototype.setMapHTML = function(map) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	
	this.fireEvent('onSetMap', map);
	//this.log(map);
	
	var oMap;
	if (typeof map == 'string') {
		//parse in a separate document if possible, so that nothing in it gets loaded or run
		var doc = (document.implementation && document.implementation.createHTMLDocument) ?
			document.implementation.createHTMLDocument('') : document;
		var oHolder = doc.createElement('DIV');
		oHolder.innerHTML = map;
		oMap = oHolder.getElementsByTagName('map')[0];
	}
	else if (typeof map == 'object') {
		oMap = map;
	}
	if (!oMap || oMap.nodeName.toLowerCase() !== 'map') {return false;}
	var newareas = oMap.getElementsByTagName('area');
	if (newareas.length > 0 && !this.pic) {
		//areas are placed relative to the image
		this.log('You must load an image before using setMapHTML!', 2);
		return false;
	}
	//remove all areas - only now, to keep them if the input is unusable
	this.removeAllAreas();
	this.is_drawing = 0;//the area being drawn, if any, is gone
	//console.log(this.areas);
	this.mapname = oMap.name;
	this.mapid   = oMap.id;
	this._batch(function() {
		for (var i=0, le = newareas.length; i<le; i++) {
			this._addMapArea(newareas[i]);
		}
	});
	this.fireEvent('onHtmlChanged', this.getMapHTML());
	return true;
};


/**
 *	Adds an area according to the given area element of a map.
 *	@param	node	DOM object of the area element.
 *	@see	#setMapHTML
 */
imgmap.prototype._addMapArea = function(node) {
	var shape, coords, href, alt, title, target, id, attrs, j;
	shape = coords = href = alt = title = target = '';
	
	id = this.addNewArea();//btw id == this.currentid, just this form is a bit clearer

	shape = this._normShape(node.getAttribute('shape', 2));
	
	this.initArea(id, shape);
	
	if (node.getAttribute('coords', 2)) {
		//normalize coords
		coords = this._normCoords(node.getAttribute('coords', 2), shape);
		//for area this one will be set in recalculate
	}
	this.areas[id].lastInput = coords;

	href = node.getAttribute('href', 2);
	// FCKeditor stored url to prevent mangling from the browser.
	var sSavedUrl = node.getAttribute( '_fcksavedurl' );
	if (sSavedUrl) {
		href = sSavedUrl;
	}
	if (href) {
		this.areas[id].ahref = href;
	}
	
	alt = node.getAttribute('alt');
	if (alt) {
		this.areas[id].aalt = alt;
	}
	
	title = node.getAttribute('title');
	if (!title) {title = alt;}
	if (title) {
		this.areas[id].atitle = title;
	}

	target = node.getAttribute('target');
	//only the keywords are case-insensitive, names of windows are not
	target = target ? target.replace(/^_.*$/, function(keyword) {return keyword.toLowerCase();}) : '';
//		if (target == '') target = '_self';
	this.areas[id].atarget = target;
	
	//keep event handlers as text for the output, they must never be attached here
	//the other attributes we do not know are only kept for the output as well
	attrs = node.attributes;
	for (j = 0; j < attrs.length; j++) {
		if (attrs[j].name.match(/^on[a-z]+$/i)) {
			this.areas[id].ahandlers[attrs[j].name] = attrs[j].value;
		}
		else if (this._isExtraAttribute(attrs[j].name)) {
			this.areas[id].aattrs[attrs[j].name] = attrs[j].value;
		}
	}
	
	this._recalculate(id, coords);//contains repaint
	this.relaxArea(id);
	
	this.fireEvent('onAreaChanged', this.areas[id]);
};


/**
 *	Tell if an attribute of an area element has to be kept as it is, because it is
 *	neither edited here, nor an event handler.
 *	@param	name	The name of the attribute.
 *	@return	True if it is to be kept in aattrs.
 */
imgmap.prototype._isExtraAttribute = function(name) {
	if (/^(shape|coords|href|alt|title|target|on[a-z]+)$/i.test(name)) {return false;}
	//rich text editors keep copies of attributes in their own ones while editing, which
	//would overwrite the changes made here
	if (/^(_fck|_moz|mce_|data-mce-|data-cke-)/i.test(name)) {return false;}
	//the parser accepts almost anything as a name
	return !/[\s"'<>/=]/.test(name);
};


/**
 *	Preview image with imagemap applied.
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	2006-06-06 14:51:01
 *	@url	http://www.quirksmode.org/bugreports/archives/2005/03/Usemap_attribute_wrongly_case_sensitive.html
 *	@return	False on error, 0 when switched to edit mode, 1 when switched to preview mode
 */
imgmap.prototype.togglePreview = function() {
	var i, le;//generic cycle counter
	
	if (!this.pic) {return false;}//exit if pic is undefined
	
	//dynamically create preview container
	if (!this.preview) {
		this.preview = document.createElement('DIV');
		this.preview.style.display = 'none';
		this.pic_container.appendChild(this.preview);
	}
	
	if (this.viewmode === 0) {
		//hide canvas elements and labels
		for (i = 0, le = this.areas.length; i < le; i++) {
			if (this.areas[i]) {
				this.areas[i].style.display = 'none';
				if (this.areas[i].label) {this.areas[i].label.style.display = 'none';}
			}
		}
		//activate image map
		//without event handlers, as code that came with a map must not run in the editor
		this.preview.innerHTML = this.getMapHTML('noscale nohandlers');
		this.pic.setAttribute('border', '0', 0);
		this.pic.setAttribute('usemap', '#' + this.mapname, 0);
		this.pic.style.cursor  = 'auto';
		this.viewmode = 1;
		this.statusMessage(this.strings.PREVIEW_MODE);
	}
	else {
		//show canvas elements
		for (i = 0, le = this.areas.length; i < le; i++) {
			if (this.areas[i]) {
				this.areas[i].style.display = '';
				if (this.areas[i].label && this.config.label) {this.areas[i].label.style.display = '';}
			}
		}
		//clear image map
		this.preview.innerHTML = '';
		this.pic.style.cursor  = this.config.cursor_default;
		this.pic.removeAttribute('usemap', 0);
		this.viewmode = 0;
		this.statusMessage(this.strings.DESIGN_MODE);
		this.is_drawing = 0;
	}
	this.fireEvent('onModeChanged', this.viewmode);
	return this.viewmode;
};


/**
 *	Adds a new area. It will later become a canvas.
 *	GUI should use the onAddArea callback to act accordingly.
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	2006-06-06 16:49:25
 *	@see	#initArea
 */
imgmap.prototype.addNewArea = function() {
		if (this.viewmode === 1) {return;}//exit if preview mode
		var lastarea = this._getLastArea();
		var id = (lastarea) ? lastarea.aid + 1 : 0;
		//alert(id);
		
		//insert new possibly? unknown area (will be initialized at mousedown)
		this.areas[id] = document.createElement('DIV');
		this.areas[id].id        = this.mapname + 'area' + id;
		this.areas[id].aid       = id;
		this.areas[id].shape     = "undefined";
		
		this.currentid = id;
		this.fireEvent('onAddArea', id);
		return id;
};


/**
 *	Makes the first pending (not yet drawn) area current, or adds one if there is none.
 *	@see	#addNewArea
 */
imgmap.prototype._selectPendingArea = function() {
	for (var i=0, le = this.areas.length; i<le; i++) {
		if (this.areas[i] && this.areas[i].shape == 'undefined') {
			this.currentid = i;
			this.fireEvent('onSelectArea', this.areas[i]);
			return;
		}
	}
	this.addNewArea();
};


/**
 *	Initialize a new area.
 *	Create the canvas, initialize it.
 *	Reset area parameters, but keep href, alt, title and target if they were set
 *	while the area was pending (shape undefined).
 *	@param	id	The id of the area (already existing with undefined shape)
 *	@param	shape	The shape the area will have (rect, circle, poly, bezier1)
 */
imgmap.prototype.initArea = function(id, shape) {
	if (!this.areas[id]) {return false;}//if all was erased, return
	var pending = (this.areas[id].shape == 'undefined') ? this.areas[id] : {};
	//remove preinited dummy div or already placed canvas
	if (this.areas[id].parentNode) {this.areas[id].parentNode.removeChild(this.areas[id]);}
	if (this.areas[id].label) {this.areas[id].label.parentNode.removeChild(this.areas[id].label);}
	this.areas[id] = null;
	//create CANVAS node
	this.areas[id] = document.createElement('CANVAS');
	this.pic_container.appendChild(this.areas[id]);
	//this.pic_container.style.position = 'relative';
	//alert('init' + typeof G_vmlCanvasManager);
	if (typeof G_vmlCanvasManager != "undefined") {
		//override CANVAS with VML object
		this.areas[id] = G_vmlCanvasManager.initElement(this.areas[id]);
		//this.areas[id] = this.pic.parentNode.lastChild;
	}
	this.areas[id].id        = this.mapname + 'area' + id;
	this.areas[id].aid       = id;
	this.areas[id].shape     = shape;
	this.areas[id].ahref     = pending.ahref || '';
	this.areas[id].atitle    = pending.atitle || '';
	this.areas[id].aalt      = pending.aalt || '';
	this.areas[id].atarget   = pending.atarget || ''; // '_self';
	this.areas[id].ahandlers = {};//event handler attributes (name: code)
	this.areas[id].aattrs    = {};//all other attributes, eg. rel, class, data-* (name: value)
	this.areas[id].hint      = '';
	this.areas[id].style.position = 'absolute';
	this._positionContainer(id);
	var off = this._getPicOffset();
	this.areas[id].style.top      = off.top  + 'px';
	this.areas[id].style.left     = off.left + 'px';
	this._setopacity(this.areas[id], this.config.CL_DRAW_BG, this.config.draw_opacity);
	//hook event handlers
	this.areas[id].ondblclick  = this.area_dblclick.bind(this);
	this.areas[id].onmousedown = this.area_mousedown.bind(this);
	this.areas[id].onmouseup   = this.area_mouseup.bind(this);
	this.areas[id].onmousemove = this.area_mousemove.bind(this);
	this.areas[id].onmouseover = this.area_mouseover.bind(this);
	this.areas[id].onmouseout  = this.area_mouseout.bind(this);
	//initialize memory object
	this.memory[id] = {};
	this.memory[id].downx   = 0;
	this.memory[id].downy   = 0;
	this.memory[id].left    = 0;
	this.memory[id].top     = 0;
	this.memory[id].width   = 0;
	this.memory[id].height  = 0;
	this.memory[id].xpoints = [];
	this.memory[id].ypoints = [];
	this.memory[id].vertices = [];
	//create label node
	this.areas[id].label = document.createElement('DIV');
	this.pic_container.appendChild(this.areas[id].label);
	this.areas[id].label.className      = this.config.label_class;
	this.assignCSS(this.areas[id].label,  this.config.label_style);
	this.areas[id].label.style.position = 'absolute';
	//the label covers the top left corner, let the mouse reach what is below
	this.areas[id].label.style.pointerEvents = 'none';
};


/**
 *	Resets area border and opacity to a normal state after drawing.
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	15-02-2007 22:07:28
 *	@param	id	The id of the area. 
 *	@see	#relaxAllAreas
 */
imgmap.prototype.relaxArea = function(id) {
	if (!this.areas[id]) {return;}
	this.fireEvent('onRelaxArea', id);
	this._setBorder(id, 'NORM');
	this._setopacity(this.areas[id], this.config.CL_NORM_BG, this.config.norm_opacity);
	this._repaint(this.areas[id], this.config.CL_NORM_SHAPE);
};


/**
 *	Resets area border and opacity of all areas.
 *	Calls relaxArea on each of them. 
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	23-04-2007 23:31:09
 *	@see	#relaxArea
 */
imgmap.prototype.relaxAllAreas = function() {
	for (var i=0, le = this.areas.length; i<le; i++) {
		if (this.areas[i]) {
			this.relaxArea(i);
		}
	}
};


/**
 *	Set border of a given area according to style flag.
 *	Possible values of style: NORM, HIGHLIGHT, DRAW.
 *	Non-rectangle shapes wont get a border if config.bounding_box is false.
 *	@date	26-12-2008 22:34:41
 *	@param	id	The id of the area to set the border on.
 *	@param	style	Coloring style (NORM, HIGHLIGHT, DRAW), see relevant colors in config.
 *	@since	2.1
 */
imgmap.prototype._setBorder = function(id, style) {
	//repaint needs this to select the fill color
	this.areas[id].drawstyle = style;
	//the border is the outline of rectangles, wide ones have to grow outwards to keep the inside in place
	var width = (this.areas[id].shape == 'rect') ? this.config.line_width : 1;
	this.areas[id].style.margin = (width > 1) ? (1 - width) + 'px' : '';
	if (this.areas[id].shape == 'rect' || this.config.bounding_box) {
		this.areas[id].style.borderWidth = width + 'px';
		this.areas[id].style.borderStyle = this.config[style.toLowerCase() + '_border_style'];
		this.areas[id].style.borderColor = this.config['CL_' + style + '_' + (this.areas[id].shape == 'rect' ? 'SHAPE' : 'BOX')];
	}
	else {
		//clear border
		this.areas[id].style.border = '';
	}
};


/**
 *	Set opacity of area to the given percentage, as well as set the background color.
 *	If percentage contains a dash(-), the setting of the opacity will be gradual. 
 *	@param	area	The area object.
 *	@param	bgcolor	New background color
 *	@param	pct		Percentage of the opacity.   
 */
imgmap.prototype._setopacity = function(area, bgcolor, pct) {
	if (bgcolor) {area.style.backgroundColor = bgcolor;}
	if (pct && typeof pct == 'string' && pct.match(/^\d*-\d+$/)) {
		//gradual fade
		var parts = pct.split('-');
		if (typeof parts[0] != 'undefined') {
			//set initial opacity
			parts[0] = parseInt(parts[0], 10);
			this._setopacity(area, bgcolor, parts[0]);
		}
		if (typeof parts[1] != 'undefined') {
			parts[1] = parseInt(parts[1], 10);
			var curr = this._getopacity(area);
			//this.log('curr: '+curr);
			var _this = this;
			var diff = Math.round(parts[1] - curr);
			if (diff > 5) {
				window.setTimeout(function () {_this._setopacity(area, null, '-'+parts[1]);}, 20);
				pct = 1*curr + 5;
			}
			else if (diff < -3) {
				window.setTimeout(function () {_this._setopacity(area, null, '-'+parts[1]);}, 20);
				pct = 1*curr - 3;
			}
			else {
				//final set
				pct = parts[1];
			}
		}
	}
	if (!isNaN(pct)) {
		pct = Math.round(parseInt(pct, 10));
		//this.log('set ('+area.aid+'): ' + pct, 1);
		area.style.opacity = pct / 100;
		area.style.filter  = 'alpha(opacity='+pct+')';
	}
};


/**
 *	Get the currently set opacity of a given area.
 *	@author	adam
 *	@param	area	The area (canvas) you want to get opacity info from.
 *	@return	Opacity value in a range of 0-100.   
 */
imgmap.prototype._getopacity = function(area) {
	if (area.style.opacity <= 1) {
		return area.style.opacity * 100;
	}
	if (area.style.filter) {
		//alpha(opacity=NaN)
		return parseInt(area.style.filter.replace(/alpha\(opacity=([^)]*)\)/ig, "$1"), 10);	
	}
	return 100;//default opacity
};


/**
 *	Removes the area marked by id.
 *	removeAllAreas will indicate a mass flag so that the output HTML will only be updated at 
 *	the end of the operation.
 *	Callback will call the GUI code to remove GUI elements. 
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	11-02-2007 20:40:58
 *	@param	id	The id of the area to remove.
 *	@param	mass	Flag to indicate skipping the call of onHtmlChanged callback
 *	@see	#removeAllAreas
 */
imgmap.prototype.removeArea = function(id, mass) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	if (id === null || typeof id == "undefined") {return;}//exit if no id given

	try {
		//remove area and label
		//explicitly set some values to null to avoid IE circular reference memleak 
		this.areas[id].label.parentNode.removeChild(this.areas[id].label);
		this.areas[id].parentNode.removeChild(this.areas[id]);
		this.areas[id].label.className = null;
		//this.areas[id].label.style = null;
		//console.log(this.areas[id].label);
		this.areas[id].label       = null;
		this.areas[id].onmouseover = null;
		this.areas[id].onmouseout  = null;
		this.areas[id].onmouseup   = null;
		this.areas[id].onmousedown = null;
		this.areas[id].onmousemove = null;
//		console.log(this.areas[id].label);
		
	}
	catch (err) {
		//alert('noparent');
	}
	this.areas[id] = null;
	if (this.hoveredId === id) {this.hoveredId = null;}
	this.fireEvent('onRemoveArea', id);
	//update grand html
	if (!mass) {this.fireEvent('onHtmlChanged', this.getMapHTML());}
};


/**
 *	Removes all areas.
 *	Will call removeArea on all areas. 
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	2006-06-07 11:55:34
 *	@see	#removeArea
 */
imgmap.prototype.removeAllAreas = function() {
	for (var i = 0, le = this.areas.length; i < le; i++) {
		if (this.areas[i]) {
			this.removeArea(i, true);
		}
	}
	//only call this at the end, use mass param above to avoid calling it in process
	this.fireEvent('onHtmlChanged', this.getMapHTML());
};


/**
 *	Scales all areas.
 *	Will store scale parameter in globalscale property.
 *	This is needed to know how to draw new areas on an already scaled canvas.  
 *	@author	adam
 *	@date	02-11-2008 14:13:14
 *	@param scale	Scale factor (1-original, 0.5-half, 2-double, etc.)
 */
imgmap.prototype.scaleAllAreas = function(scale) {
	scale = Number(scale);//might come from an input field
	if (!(scale > 0 && isFinite(scale))) {
		this.log("Invalid (global)scale", 1);
		return;
	}
	if (this.is_drawing && this.areas[this.currentid] && this.memory[this.currentid]) {
		//unfinished area: store what is on the screen, and move the starting point too
		//the image might have moved while being resized, eg. when it is centered
		var off = this._getPicOffset();
		var old = this.areas[this.currentid].picoffset || off;
		var memory = this.memory[this.currentid];
		this._updatecoords(this.currentid, old);
		memory.downx = off.x + (memory.downx - old.x) * scale / this.globalscale;
		memory.downy = off.y + (memory.downy - old.y) * scale / this.globalscale;
	}

	this.globalscale = scale;
	this._batch(function() {
		for (var i = 0, le = this.areas.length; i < le; i++) {
			if (this.areas[i] && this.areas[i].shape != 'undefined') {
				this.scaleArea(i);
			}
		}
	});
};


/**
 *	Redraws one area according to the current globalscale.
 *	The geometry is always calculated from the stored (unscaled) coordinates and
 *	never from the previous drawing, so rounding errors can not accumulate.
 *	@author	adam
 *	@date	02-11-2008 14:13:14
 *	@see	#scaleAllAreas
 *	@param id	The id of the area. (The former second parameter, a relative scale, is ignored.)
 */
imgmap.prototype.scaleArea = function(id) {
	if (!this.areas[id].lastInput) {return;}//nothing to draw
	this._recalculate(id);//contains repaint
	this.fireEvent('onAreaChanged', this.areas[id]);
	this.fireEvent('onHtmlChanged', this.getMapHTML());
};


/**
 *	Put label in the top left corner according to label config.
 *	By default it will contain the number of the area (area.aid) 
 *	@param	id	The id of the area to add label to.
 */
imgmap.prototype._putlabel = function(id) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	if (!this.areas[id].label) {return;}//not yet inited
	try {
		if (!this.config.label) {
			this.areas[id].label.innerHTML     = '';
			this.areas[id].label.style.display = 'none';
		}
		else {
			this.areas[id].label.style.display = '';
			var label = this.config.label;
			label = label.replace(/%n/g, String(id));
			//the format may contain markup, but the values are only text
			label = label.replace(/%c/g, this.escapeHTML(this.areas[id].lastInput));
			label = label.replace(/%h/g, this.escapeHTML(this.areas[id].ahref));
			label = label.replace(/%a/g, this.escapeHTML(this.areas[id].aalt));
			label = label.replace(/%t/g, this.escapeHTML(this.areas[id].atitle));
			//rewriting the same text would cost a layout every time
			if (this.areas[id].label.innerHTML !== label) {this.areas[id].label.innerHTML = label;}
		}
		//align to the top left corner
		this.areas[id].label.style.top  = this.areas[id].style.top;
		this.areas[id].label.style.left = this.areas[id].style.left;
	}
	catch (err) {
		this.log("Error putting label", 1);
	}
};


/**
 *	Set area title and alt (for IE) according to the hint configuration.
 *	This will show up in the usual yellow box when you hover over with the mouse.
 *	@param	id	The id of the area to set hint at.
 */
imgmap.prototype._puthint = function(id) {
	try {
		if (!this.config.hint) {
			this.areas[id].title = '';
			this.areas[id].alt   = '';
			this.areas[id].hint  = '';
		}
		else {
			var hint = this.config.hint;
			hint = hint.replace(/%n/g, String(id));
			hint = hint.replace(/%c/g, String(this.areas[id].lastInput));
			hint = hint.replace(/%h/g, String(this.areas[id].ahref));
			hint = hint.replace(/%a/g, String(this.areas[id].aalt));
			hint = hint.replace(/%t/g, String(this.areas[id].atitle));
			this.areas[id].title = hint;
			this.areas[id].alt   = hint;
			this.areas[id].hint  = hint;
		}
	}
	catch (err) {
		this.log("Error putting hint", 1);
	}
};


/**
 *	Will call repaint on all areas.
 *	Useful when you change labeling or hint config on the GUI.
 *	@see #_repaint
 */
imgmap.prototype._repaintAll = function() {
	for (var i=0, le = this.areas.length; i<le; i++) {
		if (this.areas[i]) {
			this._repaint(this.areas[i], this.config.CL_NORM_SHAPE);
		}
	}
};


/**
 *	Get the fill color of an area, according to its current style.
 *	@param	area	The area object.
 *	@return	The color, empty for no fill.
 */
imgmap.prototype._getFill = function(area) {
	return this.config['CL_' + (area.drawstyle || 'NORM') + '_FILL'];
};


/**
 *	Fills and outlines the current path of a canvas according to config.
 *	@param	ctx	The canvas context.
 *	@param	area	The area object.
 *	@param	color	Color of the outline.
 */
imgmap.prototype._paintPath = function(ctx, area, color) {
	var fill = this._getFill(area);
	if (fill) {
		ctx.fillStyle = fill;
		ctx.fill();
	}
	if (this.config.line_width > 0) {
		ctx.lineWidth   = this.config.line_width;
		ctx.strokeStyle = color;
		ctx.stroke();
	}
};


/**
 *	Repaints the actual canvas content.
 *	This is the only canvas drawing magic that is happening.
 *	In fact rectangles will not have any canvas content, just a normal css border.
 *	After repainting the canvas, it will call putlabel and puthint methods.
 *	@param	area	The area object.
 *	@param	color	Color of the line to draw on the canvas.
 *	@param	x	Only used for polygons/beziers as the newest control point x.
 *	@param	y	Only used for polygons/beziers as the newest control point y.
 */  
imgmap.prototype._repaint = function(area, color, x, y) {
	var ctx;//canvas context
	var width, height, left, top;//canvas properties
	var i, le;//loop counter
	if (area.shape == 'circle') {
		width  = parseInt(area.style.width, 10);
		var radius = Math.floor(width/2) - 1;
		if (radius < 0) {
			radius=0;
        }

		//get canvas context
		//alert(area.tagName);
		ctx = area.getContext("2d");
		//clear canvas
		ctx.clearRect(0, 0, width, width);
		//draw circle
		ctx.beginPath();
		//wide lines need a smaller radius to fit in the canvas
		ctx.arc(radius, radius, Math.max(radius - Math.max(this.config.line_width - 1, 0)/2, 0), 0, Math.PI*2, 0);
		this._paintPath(ctx, area, color);
		ctx.closePath();
		//draw center
		ctx.lineWidth   = 1;
		ctx.strokeStyle = this.config.CL_KNOB;
		ctx.strokeRect(radius, radius, 1, 1);
		//put label
		this._putlabel(area.aid);
		this._puthint(area.aid);
	}
	else if (area.shape == 'rect') {
		if (this._getFill(area)) {area.style.backgroundColor = this._getFill(area);}
		//put label
		this._putlabel(area.aid);
		this._puthint(area.aid);
	}
	else if (area.shape == 'poly') {
		width  =  parseInt(area.style.width, 10);
		height =  parseInt(area.style.height, 10);
		left   =  parseFloat(area.style.left);
		top    =  parseFloat(area.style.top);
		if (area.xpoints) {
			//get canvas context
			ctx = area.getContext("2d");
			//clear canvas
			ctx.clearRect(0, 0, width, height);
			//draw polygon
			ctx.beginPath();
			ctx.moveTo(area.xpoints[0] - left, area.ypoints[0] - top);
			for (i = 1, le = area.xpoints.length; i < le; i++) {
				ctx.lineTo(area.xpoints[i] - left , area.ypoints[i] - top);
			}
			if (this.is_drawing == this.DM_POLYGON_DRAW || this.is_drawing == this.DM_POLYGON_LASTDRAW) {
				//only draw to the current position if not moving
				ctx.lineTo(x - left, y - top);
			}
			ctx.lineTo(area.xpoints[0] - left , area.ypoints[0] - top);
			this._paintPath(ctx, area, color);
			ctx.closePath();
		}
		//put label
		this._putlabel(area.aid);
		this._puthint(area.aid);
	}
	else if (area.shape == 'bezier1') {
		width  =  parseInt(area.style.width, 10);
		height =  parseInt(area.style.height, 10);
		left   =  parseFloat(area.style.left);
		top    =  parseFloat(area.style.top);
		if (area.xpoints) {
			//get canvas context
			ctx = area.getContext("2d");
			//clear canvas
			ctx.clearRect(0, 0, width, height);
			//draw bezier1 (every second point is control point)
			ctx.beginPath();
			//move to the beginning position
			ctx.moveTo(area.xpoints[0] - left, area.ypoints[0] - top);
			//draw previous points - use every second point only
			for (i = 2, le = area.xpoints.length; i < le; i+= 2) {
				ctx.quadraticCurveTo(area.xpoints[i-1] - left, area.ypoints[i-1] - top, area.xpoints[i] - left, area.ypoints[i] - top);
			}
			if (this.is_drawing == this.DM_BEZIER_DRAW || this.is_drawing == this.DM_BEZIER_LASTDRAW) {
				//only draw to the current position if not moving
				if (area.xpoints.length % 2 === 0 && area.xpoints.length > 1) {
					//drawing point - draw a curve to it using the previous control point
					ctx.quadraticCurveTo(area.xpoints[area.xpoints.length - 1] - left, area.ypoints[area.ypoints.length - 1] - top, x - left, y - top);
				}
				else {
					//control point - simply draw a line to it
					ctx.lineTo(x - left, y - top);
				}
			}
			//close area by drawing a line to the first point
			ctx.lineTo(area.xpoints[0] - left , area.ypoints[0] - top);
			this._paintPath(ctx, area, color);
			ctx.closePath();
		}
		//put label
		this._putlabel(area.aid);
		this._puthint(area.aid);
	}
};


/**
 *	Updates Area coordinates.
 *	Called when needed, eg. on mousemove, mousedown.
 *	Also updates html container value (thru hook).
 *	Calls callback onAreaChanged and onHtmlChanged so that GUI can follow.
 *	This is an important hook to your GUI.  
 *	Uses globalscale to scale real coordinates to area coordinates. 
 *	@date	2006.10.24. 22:39:27
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@param	id	The id of the area. 
 *	@param	offset	Position of the image when the area was drawn, the current one by default.
 */
imgmap.prototype._updatecoords = function(id, offset) {

	var off    = this.areas[id].picoffset = offset || this._getPicOffset();
	var left   = Math.round((parseFloat(this.areas[id].style.left) - off.x) / this.globalscale);
	var top    = Math.round((parseFloat(this.areas[id].style.top) - off.y) / this.globalscale);
	var height = Math.round(parseFloat(this.areas[id].style.height) / this.globalscale);
	var width  = Math.round(parseFloat(this.areas[id].style.width) / this.globalscale);

	var value = '';
	if (this.areas[id].shape == 'rect') {
		value = left + ',' + top + ',' + (left + width) + ',' + (top + height);
		this.areas[id].lastInput = value;
	}
	else if (this.areas[id].shape == 'circle') {
		//the box is twice the radius wide, see _recalculate
		var radius = Math.floor(width/2);
		value = (left + radius) + ',' +	(top + radius) + ',' + radius;
		this.areas[id].lastInput = value;
	}
	else if (this.areas[id].shape == 'poly' || this.areas[id].shape == 'bezier1') {
		if (this.areas[id].xpoints) {
			for (var i=0, le = this.areas[id].xpoints.length; i<le; i++) {
				value+= Math.round((this.areas[id].xpoints[i] - off.x) / this.globalscale) + ',' +
						Math.round((this.areas[id].ypoints[i] - off.y) / this.globalscale) + ',';
			}
			value = value.substring(0, value.length - 1);
		}
		this.areas[id].lastInput = value;
	}

	this.fireEvent('onAreaChanged', this.areas[id]);
	this.fireEvent('onHtmlChanged', this.getMapHTML());
};


/**
 *	Updates the visual representation of the area with the given id according
 *	to the new coordinates that typically come from an input on the GUI.
 *	Uses globalscale to scale area coordinates to real coordinates. 
 *	@date	2006.10.24. 22:46:55
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@param	id	The id of the area.
 *	@param	coords	The new coords, they will be normalized.
 */
imgmap.prototype._recalculate = function(id, coords) {
	if (this.areas[id].shape == 'default' || (!coords && !this.areas[id].lastInput)) {
		this._hideArea(id);
		return;
	}
	try {
		if (coords) {
			coords = this._normCoords(coords, this.areas[id].shape, 'preserve');
		}
		else {
			coords = this.areas[id].lastInput || '' ;
		}
	
		var parts   = coords.split(',');
		var off     = this.areas[id].picoffset = this._getPicOffset();
		if (this.areas[id].shape == 'rect') {
			if (parts.length != 4 ||
				parseInt(parts[0], 10) > parseInt(parts[2], 10) ||
				parseInt(parts[1], 10) > parseInt(parts[3], 10)) {throw "invalid coords";}
			this.areas[id].style.left   = off.x + this.globalscale * parseInt(parts[0], 10) + 'px';
			this.areas[id].style.top    = off.y + this.globalscale * parseInt(parts[1], 10) + 'px';
			this.setAreaSize(id, this.globalscale * (parts[2] - parts[0]), this.globalscale  * (parts[3] - parts[1]));
			this._repaint(this.areas[id], this.config.CL_NORM_SHAPE);
		}
		else if (this.areas[id].shape == 'circle') {
			if (parts.length != 3 ||
				parseInt(parts[2], 10) < 0) {throw "invalid coords";}
			var width = 2 * (parts[2]);
			//alert(parts[2]);
			//alert(width);
			this.setAreaSize(id, this.globalscale * width, this.globalscale * width);
			this.areas[id].style.left   = off.x + this.globalscale * (parseInt(parts[0], 10) - width/2) + 'px';
			this.areas[id].style.top    = off.y + this.globalscale * (parseInt(parts[1], 10) - width/2) + 'px';
			this._repaint(this.areas[id], this.config.CL_NORM_SHAPE);
		}
		else if (this.areas[id].shape == 'poly' || this.areas[id].shape == 'bezier1') {
			if (parts.length < 2) {throw "invalid coords";}
			this.areas[id].xpoints = [];
			this.areas[id].ypoints = [];
			for (var i=0, le = parts.length; i<le; i+=2) {
				this.areas[id].xpoints[this.areas[id].xpoints.length]  = off.x + this.globalscale * parseInt(parts[i], 10);
				this.areas[id].ypoints[this.areas[id].ypoints.length]  = off.y + this.globalscale * parseInt(parts[i+1], 10); 
			}
			this._polygonshrink(this.areas[id]);//includes repaint
		}
	}
	catch (err) {
		var msg = (err.message) ? err.message : 'error calculating coordinates';
		this.log(msg, 1);
		this.statusMessage(this.strings.ERR_INVALID_COORDS);
		if (this.areas[id].lastInput) {
			this.fireEvent('onAreaChanged', this.areas[id]);
		}
		this._repaint(this.areas[id], this.config.CL_NORM_SHAPE);
		return;
	}
	//on success update lastInput
	this.areas[id].lastInput = coords;
	this._showArea(id);
};


/**
 *	Hide an area that has nothing to draw: the default shape (the part of the image
 *	not covered by other areas) and areas without coordinates.
 *	They are kept to have them in the output.
 *	@param	id	The id of the area.
 *	@see	#_showArea
 */
imgmap.prototype._hideArea = function(id) {
	this.areas[id].lastInput = '';
	this.setAreaSize(id, 0, 0);
	//not using display, as that is changed by the preview and the labels
	this.areas[id].style.visibility = 'hidden';
	if (this.areas[id].label) {this.areas[id].label.style.visibility = 'hidden';}
};


/**
 *	Show an area again that got coordinates, or is about to be drawn.
 *	@param	id	The id of the area.
 *	@see	#_hideArea
 */
imgmap.prototype._showArea = function(id) {
	this.areas[id].style.visibility = '';
	if (this.areas[id].label) {this.areas[id].label.style.visibility = '';}
};


/**
 *	Grow polygon area to be able to contain the given new coordinates.
 *	@author	adam
 *	@param	area	The area to grow.
 *	@param	newx	The new coordinate x.  
 *	@param	newy	The new coordinate y.	 
 *	@see	#_polygonshrink 
 */
imgmap.prototype._polygongrow = function(area, newx, newy) {
	//this.log('pgrow');
	var xdiff = newx - parseFloat(area.style.left);
	var ydiff = newy - parseFloat(area.style.top);
	var pad   = 0;//padding on the edges
	var pad2  = 0;//twice the padding
	
	if (newx < parseFloat(area.style.left)) {
		area.style.left   = (newx - pad) + 'px';
		this.setAreaSize(area.aid, parseFloat(area.style.width) + Math.abs(xdiff) + pad2, null);
	}
	else if (newx > parseFloat(area.style.left) + parseFloat(area.style.width)) {
		this.setAreaSize(area.aid, newx - parseFloat(area.style.left) + pad2, null);
	}
	if (newy < parseFloat(area.style.top)) {
		area.style.top    = (newy - pad) + 'px';
		this.setAreaSize(area.aid, null, parseFloat(area.style.height) + Math.abs(ydiff) + pad2);
	}
	else if (newy > parseFloat(area.style.top) + parseFloat(area.style.height)) {
		this.setAreaSize(area.aid, null, newy - parseFloat(area.style.top) + pad2);
	}
};


/**
 *	Set the polygon bounding area to exactly the necessary size.
 *	We need this because while we were drawing the polygon, it might have expanded
 *	the canvas more than needed.
 *	Will repaint the area. 
 *	@author	adam
 *	@param	area	The area to shrink.
 *	@see	#_polygongrow 
 */
imgmap.prototype._polygonshrink = function(area) {
	//this.log('pshrink');
	var left  = area.xpoints[0];
	var top   = area.ypoints[0];
	var right  = left;
	var bottom = top;
	for (var i=1, le = area.xpoints.length; i<le; i++) {
		if (area.xpoints[i] < left)   {left   = area.xpoints[i];}
		if (area.xpoints[i] > right)  {right  = area.xpoints[i];}
		if (area.ypoints[i] < top)    {top    = area.ypoints[i];}
		if (area.ypoints[i] > bottom) {bottom = area.ypoints[i];}
	}
	area.style.left = left + 'px';
	area.style.top  = top + 'px';
	//only once, as every call clears the canvas - the size is NaN if the first point is unusable
	this.setAreaSize(area.aid, (right - left) || 0, (bottom - top) || 0);
	this._repaint(area, this.config.CL_NORM_SHAPE);
};


/**
 *	EVENT HANDLER: Handles mousemove on the image.
 *	This is the main drawing routine.
 *	Depending on the current shape, will draw the rect/circle/poly to the new position. 
 *	@param	e	The event object.
 */
imgmap.prototype.img_mousemove = function(e) {
	//function level var declarations
	var x;
	var y;
	var xdiff;
	var ydiff;
	var diff;
	//keep a moved area inside the image, but let it stay outside if it started there
	var limit = function(value, start, min, max) {
		return Math.max(Math.min(start, min), Math.min(Math.max(start, max), value));
	};

	if (this.viewmode === 1) {return;}//exit if preview mode
	var off = this._getPicOffset();
	var pos = this._getMousePos(e);
	x = pos.x;
	y = pos.y;
	
	//this.log(x + ' - ' + y + ': ' + this.memory[this.currentid].downx + ' - ' +this.memory[this.currentid].downy);
	
	//exit if outside image
	if (x < off.x || y < off.y || x > off.x + this.pic.width || y > off.y + this.pic.height) {return;}
	
	if (!this.is_drawing) {
		if (this.draggedId !== null && this.areas[this.draggedId] && this.memory[this.draggedId].vertices.length) {
			//a vertex was grabbed at mousedown
			this._startVertexMove();
		}
		else if (this._getVertexArea(x, y)) {
			this.pic.style.cursor = 'pointer';
		}
		else if (this.pic.style.cursor == 'pointer') {
			this.pic.style.cursor = this.config.cursor_default;
		}
	}
	
	//old dimensions that need to be updated in this function
	if (this.memory[this.currentid]) {
		var top    = this.memory[this.currentid].top;
		var left   = this.memory[this.currentid].left;
		var height = this.memory[this.currentid].height;
		var width  = this.memory[this.currentid].width;
	}
	
	// Handle shift state for Safari
	// Safari doesn't generate keyboard events for modifiers: http://bugs.webkit.org/show_bug.cgi?id=11696
	if (this.isSafari) {
		if (e.shiftKey) {
			if (this.is_drawing == this.DM_RECTANGLE_DRAW) {
				this.is_drawing = this.DM_SQUARE_DRAW;
				this.statusMessage(this.strings.SQUARE2_DRAW);
			}
		}
		else {
			if (this.is_drawing == this.DM_SQUARE_DRAW && this.areas[this.currentid].shape == 'rect') {
				//not for circle!
				this.is_drawing = this.DM_RECTANGLE_DRAW;
				this.statusMessage(this.strings.RECTANGLE_DRAW);
			}
		}
	}

	
	if (this.is_drawing == this.DM_RECTANGLE_DRAW) {
		//rectangle mode
		this.fireEvent('onDrawArea', this.currentid);
		xdiff = x - this.memory[this.currentid].downx;
		ydiff = y - this.memory[this.currentid].downy;
		//alert(xdiff);
		this.setAreaSize(this.currentid, Math.abs(xdiff), Math.abs(ydiff));
		if (xdiff < 0) {
			this.areas[this.currentid].style.left = (x + 1) + 'px';
		}
		if (ydiff < 0) {
			this.areas[this.currentid].style.top  = (y + 1) + 'px';
		}
	}
	else if (this.is_drawing == this.DM_SQUARE_DRAW) {
		//square mode - align to shorter side
		this.fireEvent('onDrawArea', this.currentid);
		xdiff = x - this.memory[this.currentid].downx;
		ydiff = y - this.memory[this.currentid].downy;
		if (Math.abs(xdiff) < Math.abs(ydiff)) {
			diff = Math.abs(parseInt(xdiff, 10));
		}
		else {
			diff = Math.abs(parseInt(ydiff, 10));
		}
		//alert(xdiff);
		this.setAreaSize(this.currentid, diff, diff);
		if (xdiff < 0) {
			this.areas[this.currentid].style.left = (this.memory[this.currentid].downx + diff*-1) + 'px';
		}
		if (ydiff < 0) {
			this.areas[this.currentid].style.top = (this.memory[this.currentid].downy + diff*-1 + 1) + 'px';
		}
	}
	else if (this.is_drawing == this.DM_POLYGON_DRAW || this.is_drawing == this.DM_BEZIER_DRAW) {
		//polygon or bezier mode
		this.fireEvent('onDrawArea', this.currentid);
		this._polygongrow(this.areas[this.currentid], x, y);
	}
	else if (this.is_drawing == this.DM_RECTANGLE_MOVE || this.is_drawing == this.DM_SQUARE_MOVE) {
		this.fireEvent('onMoveArea', this.currentid);
		x = limit(x - this.memory[this.currentid].rdownx, left, off.x, off.x + this.pic.width - width);
		y = limit(y - this.memory[this.currentid].rdowny, top, off.y, off.y + this.pic.height - height);
		//this.log(x + ' - '+width+ '+'+this.memory[this.currentid].rdownx +'='+xdiff );
		this.areas[this.currentid].style.left = x + 'px';
		this.areas[this.currentid].style.top  = y + 'px';
	}
	else if (this.is_drawing == this.DM_POLYGON_MOVE || this.is_drawing == this.DM_BEZIER_MOVE) {
		this.fireEvent('onMoveArea', this.currentid);
		x = limit(x - this.memory[this.currentid].rdownx, left, off.x, off.x + this.pic.width - width);
		y = limit(y - this.memory[this.currentid].rdowny, top, off.y, off.y + this.pic.height - height);
		xdiff = x - left;
		ydiff = y - top;
		if (this.areas[this.currentid].xpoints) {
			for (var i=0, le = this.areas[this.currentid].xpoints.length; i<le; i++) {
				this.areas[this.currentid].xpoints[i] = this.memory[this.currentid].xpoints[i] + xdiff;
				this.areas[this.currentid].ypoints[i] = this.memory[this.currentid].ypoints[i] + ydiff;
			}
		}
		this.areas[this.currentid].style.left = x + 'px';
		this.areas[this.currentid].style.top  = y + 'px';
	}
	else if (this.is_drawing == this.DM_POLYGON_RESIZE) {
		this.fireEvent('onResizeArea', this.currentid);
		//keep the grabbed vertex inside the image
		x = Math.min(Math.max(x - this.memory[this.currentid].rdownx, off.x), off.x + this.pic.width);
		y = Math.min(Math.max(y - this.memory[this.currentid].rdowny, off.y), off.y + this.pic.height);
		var vertices = this.memory[this.currentid].vertices;
		for (var j=0; j<vertices.length; j++) {
			this.areas[this.currentid].xpoints[vertices[j]] = x;
			this.areas[this.currentid].ypoints[vertices[j]] = y;
		}
		this._polygonshrink(this.areas[this.currentid]);
	}
	else if (this.is_drawing == this.DM_SQUARE_RESIZE_LEFT) {
		this.fireEvent('onResizeArea', this.currentid);
		diff = x - left;
		//alert(diff);
		if ((width  + (-1 * diff)) > 0) {
			//real resize left
			this.areas[this.currentid].style.left   = x + 1 + 'px';
			this.areas[this.currentid].style.top    = (top    + (diff/2)) + 'px';
			this.setAreaSize(this.currentid, parseInt(width  + (-1 * diff), 10), parseInt(height + (-1 * diff), 10));
		}
		else {
			//jump to another state
			this.memory[this.currentid].width  = 0;
			this.memory[this.currentid].height = 0;
			this.memory[this.currentid].left   = x;
			this.memory[this.currentid].top    = y;
			this.is_drawing = this.DM_SQUARE_RESIZE_RIGHT;
		}
	}
	else if (this.is_drawing == this.DM_SQUARE_RESIZE_RIGHT) {
		this.fireEvent('onResizeArea', this.currentid);
		diff = x - left - width;
		if ((width  + (diff)) - 1 > 0) {
			//real resize right
			this.areas[this.currentid].style.top    = (top    + (-1* diff/2)) + 'px';
			this.setAreaSize(this.currentid, (width  + (diff)) - 1, (height + (diff)));
		}
		else {
			//jump to another state
			this.memory[this.currentid].width  = 0;
			this.memory[this.currentid].height = 0;
			this.memory[this.currentid].left   = x;
			this.memory[this.currentid].top    = y;
			this.is_drawing = this.DM_SQUARE_RESIZE_LEFT;
		}
	}
	else if (this.is_drawing == this.DM_SQUARE_RESIZE_TOP) {
		this.fireEvent('onResizeArea', this.currentid);
		diff = y - top;
		if ((width  + (-1 * diff)) > 0) {
			//real resize top
			this.areas[this.currentid].style.top    = y + 1 + 'px';
			this.areas[this.currentid].style.left   = (left   + (diff/2)) + 'px';
			this.setAreaSize(this.currentid, (width  + (-1 * diff)), (height + (-1 * diff)));
		}
		else {
			//jump to another state
			this.memory[this.currentid].width  = 0;
			this.memory[this.currentid].height = 0;
			this.memory[this.currentid].left   = x;
			this.memory[this.currentid].top    = y;
			this.is_drawing = this.DM_SQUARE_RESIZE_BOTTOM;
		}
	}
	else if (this.is_drawing == this.DM_SQUARE_RESIZE_BOTTOM) {
		this.fireEvent('onResizeArea', this.currentid);
		diff = y - top - height;
		if ((width  + (diff)) - 1 > 0) {
			//real resize bottom
			this.areas[this.currentid].style.left   = (left   + (-1* diff/2)) + 'px';
			this.setAreaSize(this.currentid, (width  + (diff)) - 1 , (height + (diff)) - 1);
		}
		else {
			//jump to another state
			this.memory[this.currentid].width  = 0;
			this.memory[this.currentid].height = 0;
			this.memory[this.currentid].left   = x;
			this.memory[this.currentid].top    = y;
			this.is_drawing = this.DM_SQUARE_RESIZE_TOP;
		}
	}
	else if (this.is_drawing == this.DM_RECTANGLE_RESIZE_LEFT) {
		this.fireEvent('onResizeArea', this.currentid);
		xdiff = x - left;
		if (width + (-1 * xdiff) > 0) {
			//real resize left
			this.areas[this.currentid].style.left = x + 1 + 'px';
			this.setAreaSize(this.currentid, width + (-1 * xdiff), null);
		}
		else {
			//jump to another state
			this.memory[this.currentid].width = 0;
			this.memory[this.currentid].left  = x;
			this.is_drawing = this.DM_RECTANGLE_RESIZE_RIGHT;
		}
	}
	else if (this.is_drawing == this.DM_RECTANGLE_RESIZE_RIGHT) {
		this.fireEvent('onResizeArea', this.currentid);
		xdiff = x - left - width;
		if ((width  + (xdiff)) - 1 > 0) {
			//real resize right
			this.setAreaSize(this.currentid, (width  + (xdiff)) - 1, null);
		}
		else {
			//jump to another state
			this.memory[this.currentid].width = 0;
			this.memory[this.currentid].left  = x;
			this.is_drawing = this.DM_RECTANGLE_RESIZE_LEFT;
		}
	}
	else if (this.is_drawing == this.DM_RECTANGLE_RESIZE_TOP) {
		this.fireEvent('onResizeArea', this.currentid);
		ydiff = y - top;
		if ((height + (-1 * ydiff)) > 0) {
			//real resize top
			this.areas[this.currentid].style.top   = y + 1 + 'px';
			this.setAreaSize(this.currentid, null, (height + (-1 * ydiff)));
		}
		else {
			//jump to another state
			this.memory[this.currentid].height = 0;
			this.memory[this.currentid].top    = y;
			this.is_drawing = this.DM_RECTANGLE_RESIZE_BOTTOM;
		}
	}
	else if (this.is_drawing == this.DM_RECTANGLE_RESIZE_BOTTOM) {
		this.fireEvent('onResizeArea', this.currentid);
		ydiff = y - top - height;
		if ((height + (ydiff)) - 1 > 0) {
			//real resize bottom
			this.setAreaSize(this.currentid, null, (height + (ydiff)) - 1);
		}
		else {
			//jump to another state
			this.memory[this.currentid].height = 0;
			this.memory[this.currentid].top    = y;
			this.is_drawing = this.DM_RECTANGLE_RESIZE_TOP;
		}
	}
	
	//repaint canvas elements
	if (this.is_drawing) {
		this._repaint(this.areas[this.currentid], this.config.CL_DRAW_SHAPE, x, y);
		this._updatecoords(this.currentid);
	}

};


/**
 *	EVENT HANDLER: Handles mouseup on the image.
 *	Handles dragging and resizing.
 *	@param	e	The event object.
 */
imgmap.prototype.img_mouseup = function(e) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	//console.log('img_mouseup');
	//if (!this.props[this.currentid]) return;
	var pos = this._getMousePos(e);
	var x = pos.x;
	var y = pos.y;
	//for everything that is move or resize
	if (this.is_drawing != this.DM_RECTANGLE_DRAW &&
		this.is_drawing != this.DM_SQUARE_DRAW &&
		this.is_drawing != this.DM_POLYGON_DRAW &&
		this.is_drawing != this.DM_POLYGON_LASTDRAW &&
		this.is_drawing != this.DM_BEZIER_DRAW &&
		this.is_drawing != this.DM_BEZIER_LASTDRAW) {
		//end dragging
		this.draggedId = null;
		//finish state
		this.is_drawing = 0;
		this.statusMessage(this.strings.READY);
		this.relaxArea(this.currentid);
		if (this.areas[this.currentid] == this._getLastArea()) {
			//if (this.config.mode != "editor2") this.addNewArea();
			return;
		}
		this.memory[this.currentid].downx  = x;
		this.memory[this.currentid].downy  = y;
	}
	else if (this.config.drag_draw &&
		(this.is_drawing == this.DM_RECTANGLE_DRAW || this.is_drawing == this.DM_SQUARE_DRAW)) {
		//a press and release at nearly the same place is a click, the area gets finished by the next one
		if (Math.min(Math.abs(x - this.memory[this.currentid].downx),
			Math.abs(y - this.memory[this.currentid].downy)) > 5) {
			this._finishDrawing();
		}
	}
};


/**
 *	Finishes drawing the current area, and prepares for the next one.
 */
imgmap.prototype._finishDrawing = function() {
	this.is_drawing = 0;
	this.statusMessage(this.strings.READY);
	this.relaxArea(this.currentid);
	if (this.areas[this.currentid] == this._getLastArea()) {
		//editor mode adds next area automatically
		if (this.config.mode != "editor2") {this.addNewArea();}
	}
};


/**
 *	EVENT HANDLER: Handles mousedown on the image.
 *	Handles beggining or end of draw, or polygon/bezier point set.
 *	@param	e	The event object.
 */
imgmap.prototype.img_mousedown = function(e) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	if (!this.areas[this.currentid] && this.config.mode != "editor2") {return;}
	//console.log('img_mousedown');
	var pos = this._getMousePos(e);
	var x = pos.x;
	var y = pos.y;
	
	// Handle the Shift state
	if (!e) {
		e = window.event;
	}

	if (!this.is_drawing) {
		var area = this._getVertexArea(x, y);
		if (area) {
			//grabbed a vertex from outside of its canvas, select the area as area_mousedown does
			this.currentid = this.draggedId = this.selectedId = area.aid;
			this._grabVertices(area, x - parseInt(area.style.left, 10), y - parseInt(area.style.top, 10));
			this.fireEvent('onSelectArea', area);
			if (this.isMSIE) {
				window.event.cancelBubble = true;
			}
			else {
				e.stopPropagation();
				//otherwise firefox starts to drag the image itself
				e.preventDefault();
			}
			return;
		}
	}

	if (e.shiftKey)	{
		if (this.is_drawing == this.DM_POLYGON_DRAW) {
			this.is_drawing = this.DM_POLYGON_LASTDRAW;
		}
		else if (this.is_drawing == this.DM_BEZIER_DRAW) {
			this.is_drawing = this.DM_BEZIER_LASTDRAW;
		}
	}
	//console.log(this.is_drawing);
	//this.statusMessage(x + ' - ' + y + ': ' + this.props[this.currentid].getElementsByTagName('select')[0].value);
	if (this.is_drawing == this.DM_POLYGON_DRAW || this.is_drawing == this.DM_BEZIER_DRAW) {
		//its not finish state yet
		this.areas[this.currentid].xpoints[this.areas[this.currentid].xpoints.length] = x;
		this.areas[this.currentid].ypoints[this.areas[this.currentid].ypoints.length] = y;
		this.memory[this.currentid].downx  = x;
		this.memory[this.currentid].downy  = y;
		return;
	}
	else if (this.is_drawing && this.is_drawing != this.DM_POLYGON_DRAW && this.is_drawing != this.DM_BEZIER_DRAW) {
		//finish any other state
		if (this.is_drawing == this.DM_POLYGON_LASTDRAW || this.is_drawing == this.DM_BEZIER_LASTDRAW) {
			//add last controlpoint and update coords
			this.areas[this.currentid].xpoints[this.areas[this.currentid].xpoints.length] = x;
			this.areas[this.currentid].ypoints[this.areas[this.currentid].ypoints.length] = y;
			this._updatecoords(this.currentid);
			this.is_drawing = 0;
			this._polygonshrink(this.areas[this.currentid]);
		}
		this._finishDrawing();
		return;
	}
	
	if (this.config.mode == "editor2") {
		if (!this.nextShape) {return;}
		this.addNewArea();
		//console.log("init: " + this.nextShape);
		this.initArea(this.currentid, this.nextShape);
	}
	else if (this.areas[this.currentid].shape == 'default' ||
		(this.areas[this.currentid].shape != 'undefined' && this.areas[this.currentid].lastInput)) {
		//current area is already drawn, or can not be, leave it alone and draw a pending or new one
		this._selectPendingArea();
	}
	if (this.areas[this.currentid].shape == 'undefined') {
		//var shape = (this.props[this.currentid]) ? this.props[this.currentid].getElementsByTagName('select')[0].value : this.nextShape;
		var shape = this.nextShape;
		if (!shape) {shape = 'rect';}
		//console.log("init: " + shape);
		this.initArea(this.currentid, shape);
	}
	this._showArea(this.currentid);//might have come without coords
	if (this.areas[this.currentid].shape == 'poly') {
		this.is_drawing = this.DM_POLYGON_DRAW;
		this.statusMessage(this.strings.POLYGON_DRAW);
		
		this.areas[this.currentid].style.left = x + 'px';
		this.areas[this.currentid].style.top  = y + 'px';
		this.areas[this.currentid].style.width  = 0;
		this.areas[this.currentid].style.height = 0;
		this.areas[this.currentid].xpoints = [];
		this.areas[this.currentid].ypoints = [];
		this.areas[this.currentid].xpoints[0] = x;
		this.areas[this.currentid].ypoints[0] = y;
	}
	else if (this.areas[this.currentid].shape == 'bezier1') {
		this.is_drawing = this.DM_BEZIER_DRAW;
		this.statusMessage(this.strings.BEZIER_DRAW);
		
		this.areas[this.currentid].style.left = x + 'px';
		this.areas[this.currentid].style.top  = y + 'px';
		this.areas[this.currentid].style.width  = 0;
		this.areas[this.currentid].style.height = 0;
		this.areas[this.currentid].xpoints = [];
		this.areas[this.currentid].ypoints = [];
		this.areas[this.currentid].xpoints[0] = x;
		this.areas[this.currentid].ypoints[0] = y;
	}
	else if (this.areas[this.currentid].shape == 'rect') {
		this.is_drawing = this.DM_RECTANGLE_DRAW;
		this.statusMessage(this.strings.RECTANGLE_DRAW);
		
		this.areas[this.currentid].style.left = x + 'px';
		this.areas[this.currentid].style.top  = y + 'px';
		this.areas[this.currentid].style.width  = 0;
		this.areas[this.currentid].style.height = 0;
	}
	else if (this.areas[this.currentid].shape == 'circle') {
		this.is_drawing = this.DM_SQUARE_DRAW;
		this.statusMessage(this.strings.SQUARE_DRAW);
				
		this.areas[this.currentid].style.left = x + 'px';
		this.areas[this.currentid].style.top  = y + 'px';
		this.areas[this.currentid].style.width  = 0;
		this.areas[this.currentid].style.height = 0;
	}

	this._setBorder(this.currentid, 'DRAW');
	this.memory[this.currentid].downx  = x;
	this.memory[this.currentid].downy  = y;
};


/**
 *	EVENT HANDLER: Handles dragstart on the image.
 *	Prevents the browser from dragging the image itself, which would swallow the
 *	mouse events, and lose all areas if the page loads images dropped on it.
 *	@param	e	The event object.
 */
imgmap.prototype.img_dragstart = function(e) {
	if (this.config.mode == 'highlighter_spawn') {return;}//just a normal image there
	e = e || window.event;
	if (e.preventDefault) {
		e.preventDefault();
	}
	else {
		e.returnValue = false;
	}
};


/**
 *	Highlights a given area.
 *	Sets opacity and repaints. 
 *	@date	2007.12.28. 18:23:00
 *	@param	id	The id of the area to blur.
 *	@param	flag	Modifier, possible values: grad - for gradual fade in
 */
imgmap.prototype.highlightArea = function(id, flag) {
	if (this.is_drawing) {return;}//exit if in drawing state
	if (this.areas[id] && this.areas[id].shape != 'undefined') {
		//area exists - highlight it
		this.fireEvent('onFocusArea', this.areas[id]);
		this._setBorder(id, 'HIGHLIGHT');
		var opacity = this.config.highlight_opacity;
		if (flag == 'grad') {
			//apply gradient opacity
			opacity = '-' + opacity;
		}
		this._setopacity(this.areas[id], this.config.CL_HIGHLIGHT_BG, opacity);
		this._repaint(this.areas[id], this.config.CL_HIGHLIGHT_SHAPE);
	}
};


/**
 *	Blurs a given area.
 *	Sets opacity and repaints. 
 *	@date	2007.12.28. 18:23:26
 *	@param	id	The id of the area to blur.
 *	@param	flag	Modifier, possible values: grad - for gradual fade out
 */
imgmap.prototype.blurArea = function(id, flag) {
	if (this.is_drawing) {return;}//exit if in drawing state
	if (this.areas[id] && this.areas[id].shape != 'undefined') {
		//area exists - fade it back
		this.fireEvent('onBlurArea', this.areas[id]);
		this._setBorder(id, 'NORM');
		var opacity = this.config.norm_opacity;
		if (flag == 'grad') {
			//apply gradient opacity
			opacity = '-' + opacity;
		}
		this._setopacity(this.areas[id], this.config.CL_NORM_BG, opacity);
		this._repaint(this.areas[id], this.config.CL_NORM_SHAPE);
	}
};


/**
 *	Get the mouse position of an area event, relative to the given area.
 *	@param	e	The event object.
 *	@param	target	The area that received the event.
 *	@param	area	The area to get the position in, as areas may cover each other.
 *	@return	An object with x and y members.
 */
imgmap.prototype._getAreaPoint = function(e, target, area) {
	//opera fix - adam - 04-12-2007 23:14:05
	if (this.isOpera) {
		e.layerX = e.offsetX;
		e.layerY = e.offsetY;
	}
	//leave out the part of the border that is over 1px, see _setBorder
	var wide = Math.max(area.clientLeft - 1, 0);
	return {
		x: ((this.isMSIE) ? (window.event.offsetX) : (e.layerX)) + target.offsetLeft - area.offsetLeft - wide,
		y: ((this.isMSIE) ? (window.event.offsetY) : (e.layerY)) + target.offsetTop  - area.offsetTop  - wide
	};
};


/**
 *	Tell if a position is within the true shape of an area, not just within the
 *	rectangular canvas of it.
 *	@param	area	The area object.
 *	@param	x	Position relative to the area.
 *	@param	y	Position relative to the area.
 *	@param	tolerance	Accept positions outside, but at most this far from the outline.
 *	@return	True if the position is within the shape.
 */
imgmap.prototype._isInShape = function(area, x, y, tolerance) {
	var width  = parseInt(area.style.width, 10);
	var height = parseInt(area.style.height, 10);
	if (area.shape == 'circle') {
		return Math.sqrt(Math.pow(x - width/2, 2) + Math.pow(y - height/2, 2)) <= width/2 + tolerance;
	}
	if ((area.shape != 'poly' && area.shape != 'bezier1') || !area.xpoints) {
		//rectangle - 2px is the border, which might be wider
		var wide = Math.max(area.clientLeft - 1, 0);
		return x >= -wide && y >= -wide && x <= width + 2 + wide && y <= height + 2 + wide;
	}
	x+= parseInt(area.style.left, 10);
	y+= parseInt(area.style.top, 10);
	var xs = area.xpoints;
	var ys = area.ypoints;
	var i, j, le, t;
	if (area.shape == 'bezier1') {
		//approximate the curves with lines, see _repaint on how they are drawn
		xs = [area.xpoints[0]];
		ys = [area.ypoints[0]];
		for (i = 2, le = area.xpoints.length; i < le; i+= 2) {
			for (j = 1; j <= 10; j++) {
				t = j / 10;
				xs.push((1-t)*(1-t)*area.xpoints[i-2] + 2*t*(1-t)*area.xpoints[i-1] + t*t*area.xpoints[i]);
				ys.push((1-t)*(1-t)*area.ypoints[i-2] + 2*t*(1-t)*area.ypoints[i-1] + t*t*area.ypoints[i]);
			}
		}
	}
	var inside = false;
	for (i = 0, le = xs.length, j = le - 1; i < le; j = i++) {
		var dx = xs[j] - xs[i];
		var dy = ys[j] - ys[i];
		//distance from the side between point i and j
		t = (dx || dy) ? ((x - xs[i]) * dx + (y - ys[i]) * dy) / (dx*dx + dy*dy) : 0;
		t = Math.min(Math.max(t, 0), 1);
		if (Math.sqrt(Math.pow(xs[i] + t*dx - x, 2) + Math.pow(ys[i] + t*dy - y, 2)) <= tolerance) {return true;}
		//even-odd rule, as in image maps
		if ((ys[i] > y) != (ys[j] > y) && x < xs[i] + (y - ys[i]) * dx / dy) {inside = !inside;}
	}
	return inside;
};


/**
 *	Find the area an area event is meant for: the topmost one that has the mouse over
 *	its true shape. Canvases are rectangular, so they often cover the image or other
 *	areas where their own shape is empty.
 *	@param	e	The event object.
 *	@param	target	The area that received the event.
 *	@return	The area object, or null if the event is meant for the image.
 */
imgmap.prototype._getAreaAt = function(e, target) {
	var highlighter = (this.config.mode === 'highlighter_spawn');
	var nodes = this.pic_container.childNodes;
	for (var i = nodes.length - 1; i >= 0; i--) {
		var area = nodes[i];
		if (typeof area.aid == 'undefined' || this.areas[area.aid] != area || !area.lastInput) {continue;}
		var point = this._getAreaPoint(e, target, area);
		if (this._isInShape(area, point.x, point.y, highlighter ? 0 : 3) ||
			(!highlighter && this._getVertices(area, point.x, point.y).length)) {return area;}
	}
	if (highlighter) {return null;}
	//leave it to the image if that would start a new area
	return (this.config.mode == 'editor2' && !this.nextShape) ? target : null;
};


/**
 *	Highlight the area under the mouse, and blur the previous one.
 *	@param	area	The area object, or null if there is none.
 *	@param	target	The area that received the event, this one shows the hint.
 */
imgmap.prototype._setHovered = function(area, target) {
	var id = area ? area.aid : null;
	if (id !== this.hoveredId) {
		if (this.hoveredId !== null) {this.blurArea(this.hoveredId, 'grad');}
		this.hoveredId = id;
		if (area) {this.highlightArea(id, 'grad');}
	}
	//set it last, as the above might have repainted the target
	target.title = area ? area.hint : '';
};


/**
 *	Find the polygon vertex at the given position, that is to be moved when dragged.
 *	@param	area	The area object.
 *	@param	x	Position relative to the area.
 *	@param	y	Position relative to the area.
 *	@return	Array of point indexes, empty if there is no vertex nearby. Has two elements
 *		for the common point of a polygon that repeats its first point at the end.
 */
imgmap.prototype._getVertices = function(area, x, y) {
	if (area.shape != 'poly' || !area.xpoints) {return [];}
	x+= parseInt(area.style.left, 10);
	y+= parseInt(area.style.top, 10);
	var found = -1;
	var min = 6;//same grip size as on the edges of rectangles
	for (var i=0, le = area.xpoints.length; i<le; i++) {
		var distance = Math.max(Math.abs(area.xpoints[i] - x), Math.abs(area.ypoints[i] - y));
		if (distance < min) {
			min   = distance;
			found = i;
		}
	}
	if (found == -1) {return [];}
	var last = area.xpoints.length - 1;
	if (found === 0 && last > 0 && area.xpoints[last] == area.xpoints[0] && area.ypoints[last] == area.ypoints[0]) {
		return [0, last];
	}
	return [found];
};


/**
 *	Remember the vertex at the given position for dragging, and how far from it we are.
 *	@param	area	The area object.
 *	@param	x	Position relative to the area.
 *	@param	y	Position relative to the area.
 *	@return	True if there was a vertex to grab.
 */
imgmap.prototype._grabVertices = function(area, x, y) {
	var vertices = this._getVertices(area, x, y);
	this.memory[area.aid].vertices = vertices;
	if (!vertices.length) {return false;}
	this.memory[area.aid].rdownx = x + parseInt(area.style.left, 10) - area.xpoints[vertices[0]];
	this.memory[area.aid].rdowny = y + parseInt(area.style.top, 10)  - area.ypoints[vertices[0]];
	return true;
};


/**
 *	Start moving the grabbed vertex of the current area.
 */
imgmap.prototype._startVertexMove = function() {
	this.is_drawing = this.DM_POLYGON_RESIZE;
	//language files of integrators might not have this string yet
	this.statusMessage(this.strings.POLYGON_RESIZE || this.strings.POLYGON_MOVE);
	this._setBorder(this.currentid, 'DRAW');
	this._setopacity(this.areas[this.currentid], this.config.CL_DRAW_BG, this.config.draw_opacity);
};


/**
 *	Find a polygon that has a vertex at the given position of the image.
 *	The outermost vertices are on the edge of the canvas, so half of the grip is on the image.
 *	@param	x	Position on the image.
 *	@param	y	Position on the image.
 *	@return	The area object or null.
 */
imgmap.prototype._getVertexArea = function(x, y) {
	for (var i = this.areas.length - 1; i >= 0; i--) {
		var area = this.areas[i];
		if (area && this._getVertices(area, x - parseInt(area.style.left, 10), y - parseInt(area.style.top, 10)).length) {
			return area;
		}
	}
	return null;
};


/**
 *	EVENT HANDLER: Handles event of mousemove on imgmap areas.
 *	- changes cursor depending where we are inside the area (buggy in opera)
 *	- handles area resize
 *	- handles area move   
 *	@url	http://evolt.org/article/Mission_Impossible_mouse_position/17/23335/index.html
 *	@url	http://my.opera.com/community/forums/topic.dml?id=239498&t=1217158015&page=1 
 *	@author	adam 
 *	@param	e	The event object.
 */
imgmap.prototype.area_mousemove = function(e) {
	if (this.viewmode === 1 && this.config.mode !== 'highlighter_spawn') {return;}//exit if preview mode
	if (!this.is_drawing) {
		var obj = (this.isMSIE) ? window.event.srcElement : e.currentTarget;
		if (obj.tagName == 'DIV') {
			//do this because of label
			obj = obj.parentNode;
		}
		if (obj.tagName == 'image' || obj.tagName == 'group' ||
			obj.tagName == 'shape' || obj.tagName == 'stroke') {
			//do this because of excanvas
			obj = obj.parentNode.parentNode;
		}
		var target  = obj;
		var dragged = (this.draggedId !== null) ? this.areas[this.draggedId] : null;
		var point;
		if (dragged && this.viewmode !== 1) {
			//about to drag - might be covered by the target, or grabbed slightly outside
			point = this._getAreaPoint(e, target, dragged);
			var reach = 6 + dragged.clientLeft;
			if (point.x < -reach || point.x > dragged.offsetWidth  + reach ||
				point.y < -reach || point.y > dragged.offsetHeight + reach) {return;}
			obj = dragged;
		}
		else {
			obj = this._getAreaAt(e, target);
			this._setHovered(obj, target);
			if (this.viewmode === 1) {return;}//only highlight
			if (!obj) {
				target.style.cursor = this.config.cursor_default;
				return;
			}
			point = this._getAreaPoint(e, target, obj);
		}
		var xdiff = point.x;
		var ydiff = point.y;
		//this.log(obj.aid + ' : ' + xdiff + ',' + ydiff);
		var resizable = (obj.shape == 'rect' || obj.shape == 'circle');
		if (resizable && xdiff < 6 && ydiff > 6) {
			//move left
			target.style.cursor = 'w-resize';
		}
		else if (resizable && xdiff > parseInt(obj.style.width, 10) - 6  && ydiff > 6) {
			//move right
			target.style.cursor = 'e-resize';
		}
		else if (resizable && xdiff > 6 && ydiff < 6) {
			//move top
			target.style.cursor = 'n-resize';
		}
		else if (resizable && ydiff > parseInt(obj.style.height, 10) - 6  && xdiff > 6) {
			//move bottom
			target.style.cursor = 's-resize';
		}
		else if (this._getVertices(obj, xdiff, ydiff).length) {
			//move vertex
			target.style.cursor = 'pointer';
		}
		else {
			//move all
			target.style.cursor = 'move';
		}
		if (obj.aid != this.draggedId) {
			//not dragged or different
			if (target.style.cursor == 'move') {target.style.cursor = 'default';}
			return;
		}
		//moved here from mousedown
		if (this.memory[this.currentid].vertices.length) {
			//move the vertex grabbed at mousedown
			this._startVertexMove();
		}
		else if (resizable && xdiff < 6 && ydiff > 6) {
			//move left
			if (this.areas[this.currentid].shape == 'circle') {
				this.is_drawing = this.DM_SQUARE_RESIZE_LEFT;
				this.statusMessage(this.strings.SQUARE_RESIZE_LEFT);
			}
			else if (this.areas[this.currentid].shape == 'rect') {
				this.is_drawing = this.DM_RECTANGLE_RESIZE_LEFT;
				this.statusMessage(this.strings.RECTANGLE_RESIZE_LEFT);
			}
		}
		else if (resizable && xdiff > parseInt(this.areas[this.currentid].style.width, 10) - 6  && ydiff > 6) {
			//move right
			if (this.areas[this.currentid].shape == 'circle') {
				this.is_drawing = this.DM_SQUARE_RESIZE_RIGHT;
				this.statusMessage(this.strings.SQUARE_RESIZE_RIGHT);
			}
			else if (this.areas[this.currentid].shape == 'rect') {
				this.is_drawing = this.DM_RECTANGLE_RESIZE_RIGHT;
				this.statusMessage(this.strings.RECTANGLE_RESIZE_RIGHT);
			}
		}
		else if (resizable && xdiff > 6 && ydiff < 6) {
			//move top
			if (this.areas[this.currentid].shape == 'circle') {
				this.is_drawing = this.DM_SQUARE_RESIZE_TOP;
				this.statusMessage(this.strings.SQUARE_RESIZE_TOP);
			}
			else if (this.areas[this.currentid].shape == 'rect') {
				this.is_drawing = this.DM_RECTANGLE_RESIZE_TOP;
				this.statusMessage(this.strings.RECTANGLE_RESIZE_TOP);
			}
		}
		else if (resizable && ydiff > parseInt(this.areas[this.currentid].style.height, 10) - 6  && xdiff > 6) {
			//move bottom
			if (this.areas[this.currentid].shape == 'circle') {
				this.is_drawing = this.DM_SQUARE_RESIZE_BOTTOM;
				this.statusMessage(this.strings.SQUARE_RESIZE_BOTTOM);
			}
			else if (this.areas[this.currentid].shape == 'rect') {
				this.is_drawing = this.DM_RECTANGLE_RESIZE_BOTTOM;
				this.statusMessage(this.strings.RECTANGLE_RESIZE_BOTTOM);
			}
		}
		else/*if (xdiff < 10 && ydiff < 10 ) */{
			//move all
			if (this.areas[this.currentid].shape == 'circle') {
				this.is_drawing = this.DM_SQUARE_MOVE;
				this.statusMessage(this.strings.SQUARE_MOVE);
				this.memory[this.currentid].rdownx = xdiff;
				this.memory[this.currentid].rdowny = ydiff;
			}
			else if (this.areas[this.currentid].shape == 'rect') {
				this.is_drawing = this.DM_RECTANGLE_MOVE;
				this.statusMessage(this.strings.RECTANGLE_MOVE);
				this.memory[this.currentid].rdownx = xdiff;
				this.memory[this.currentid].rdowny = ydiff;
			}
			else if (this.areas[this.currentid].shape == 'poly' || this.areas[this.currentid].shape == 'bezier1') {
				if (this.areas[this.currentid].xpoints) {
					for (var i=0, le = this.areas[this.currentid].xpoints.length; i<le; i++) {
						this.memory[this.currentid].xpoints[i] = this.areas[this.currentid].xpoints[i];
						this.memory[this.currentid].ypoints[i] = this.areas[this.currentid].ypoints[i];
					}
				}
				
				if (this.areas[this.currentid].shape == 'poly') {
					this.is_drawing = this.DM_POLYGON_MOVE;
					this.statusMessage(this.strings.POLYGON_MOVE);
				}
				else if (this.areas[this.currentid].shape == 'bezier1') {
					this.is_drawing = this.DM_BEZIER_MOVE;
					this.statusMessage(this.strings.BEZIER_MOVE);
				}
				
				this.memory[this.currentid].rdownx = xdiff;
				this.memory[this.currentid].rdowny = ydiff;
			}
		}
		
		//common memory settings (preparing to move or resize)
		this.memory[this.currentid].width  = parseFloat(this.areas[this.currentid].style.width);
		this.memory[this.currentid].height = parseFloat(this.areas[this.currentid].style.height);
		this.memory[this.currentid].top    = parseFloat(this.areas[this.currentid].style.top);
		this.memory[this.currentid].left   = parseFloat(this.areas[this.currentid].style.left);
		this._setBorder(this.currentid, 'DRAW');
		this._setopacity(this.areas[this.currentid], this.config.CL_DRAW_BG, this.config.draw_opacity);
	}
	else {
		//if drawing and not ie, have to propagate to image event
		this.img_mousemove(e);
	}
};


/**
 *	EVENT HANDLER: Handles event of mouseup on imgmap areas.
 *	Basically clears draggedId.
 *	@author	adam
 *	@param	e	The event object
 */
imgmap.prototype.area_mouseup = function(e) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	//console.log('area_mouseup');
	if (!this.is_drawing) {
		var obj = (this.isMSIE) ? window.event.srcElement : e.currentTarget;
		if (obj.tagName == 'DIV') {
			//do this because of label
			obj = obj.parentNode;
		}
		if (obj.tagName == 'image' || obj.tagName == 'group' ||
			obj.tagName == 'shape' || obj.tagName == 'stroke') {
			//do this because of excanvas
			obj = obj.parentNode.parentNode;
		}
		if (this.areas[this.currentid] != obj) {
			//trying to draw on a different canvas,switch to this one
			if (typeof obj.aid == 'undefined') {
				this.log('Cannot identify target area', 1);
				return;
			}
			//this.form_selectRow(obj.aid, true);
			//this.currentid = obj.aid;
		}
		this.draggedId = null;
	}
	else {
		//if drawing and not ie, have to propagate to image event
		//console.log('propup');
		this.img_mouseup(e);
	}
};


/**
 *	EVENT HANDLER: Handles event of mouseover on imgmap areas.
 *	Calls gradual highlight on the given area.
 *	@author	adam
 *	@param	e	The event object
 */
imgmap.prototype.area_mouseover = function(e) {
	if (this.viewmode === 1 && this.config.mode !== 'highlighter_spawn') {return;}//exit if preview mode
	if (!this.is_drawing) {
		//this.log('area_mouseover');
		//identify source object
		var obj = (this.isMSIE) ? window.event.srcElement : e.currentTarget;
		if (obj.tagName == 'DIV') {
			//do this because of label
			obj = obj.parentNode;
		}
		if (obj.tagName == 'image' || obj.tagName == 'group' ||
			obj.tagName == 'shape' || obj.tagName == 'stroke') {
			//do this because of excanvas
			obj = obj.parentNode.parentNode;
		}
		/*
		//switch to hovered area
		if (this.areas[this.currentid] != obj) {
			//trying to draw on a different canvas, switch to this one
			if (typeof obj.aid == 'undefined') {
				this.log('Cannot identify target area', 1);
				return;
			}
			this.form_selectRow(obj.aid, true);
			this.currentid = obj.aid;
		}
		*/
		this._setHovered(this._getAreaAt(e, obj), obj);
	}
};


/**
 *	EVENT HANDLER: Handles event of mouseout on imgmap areas.
 *	Calls gradient blur on the given area.
 *	@author	adam
 *	@param	e	The event object 
 */
imgmap.prototype.area_mouseout = function(e) {
	if (this.viewmode === 1 && this.config.mode !== 'highlighter_spawn') {return;}//exit if preview mode
	if (!this.is_drawing) {
		//this.log('area_mouseout');
		//identify source object
		var obj = (this.isMSIE) ? window.event.srcElement : e.currentTarget;
		if (obj.tagName == 'DIV') {
			//do this because of label
			obj = obj.parentNode;
		}
		if (obj.tagName == 'image' || obj.tagName == 'group' ||
			obj.tagName == 'shape' || obj.tagName == 'stroke') {
			//do this because of excanvas
			obj = obj.parentNode.parentNode;
		}
		this._setHovered(null, obj);
		obj.title = obj.hint;
	}
	else {
		//blur is skipped while drawing, but the area can be highlighted again after
		this.hoveredId = null;
	}
};


/**
 *	EVENT HANDLER: Handles event of double click on imgmap areas.
 *	Basically only fires the custom callback.
 *	@author	Colin Bell
 *	@param	e	The event object
 */
imgmap.prototype.area_dblclick = function(e) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	//console.log('area_dblclick');
	if (!this.is_drawing) {
		var obj = (this.isMSIE) ? window.event.srcElement : e.currentTarget;
		if (obj.tagName == 'DIV') {
			//do this because of label
			obj = obj.parentNode;
		}
		if (obj.tagName == 'image' || obj.tagName == 'group' ||
			obj.tagName == 'shape' || obj.tagName == 'stroke') {
			//do this because of excanvas
			obj = obj.parentNode.parentNode;
		}
		obj = this._getAreaAt(e, obj);
		if (!obj) {return;}
		if (this.areas[this.currentid] != obj) {
			//trying to draw on a different canvas, switch to this one
			if (typeof obj.aid == 'undefined') {
				this.log('Cannot identify target area', 1);
				return;
			}
			this.currentid = obj.aid;
		}
		this.fireEvent('onDblClickArea', this.areas[this.currentid]);
		//stop event propagation to document level
		if (this.isMSIE) {
			window.event.cancelBubble = true;
		}
		else {
			e.stopPropagation();
		}
	}
};


/**
 *	EVENT HANDLER: Handles event of mousedown on imgmap areas.
 *	Sets the variables draggedid, selectedid and currentid to the given area. 
 *	@author	adam
 *	@param	e	The event object 
 */
imgmap.prototype.area_mousedown = function(e) {
	if (this.viewmode === 1 && this.config.mode !== 'highlighter_spawn') {return;}//exit if preview mode
	//console.log('area_mousedown');
	if (!this.is_drawing) {
		var obj = (this.isMSIE) ? window.event.srcElement : e.currentTarget;
		if (obj.tagName == 'DIV') {
			//do this because of label
			obj = obj.parentNode;
		}
		if (obj.tagName == 'image' || obj.tagName == 'group' ||
			obj.tagName == 'shape' || obj.tagName == 'stroke') {
			//do this because of excanvas
			obj = obj.parentNode.parentNode;
		}
		var target = obj;
		obj = this._getAreaAt(e, target);
		if (!obj) {
			//not on any shape, so it belongs to the image
			this.img_mousedown(e);
			return;
		}
		if (this.areas[this.currentid] != obj) {
			//trying to draw on a different canvas, switch to this one
			if (typeof obj.aid == 'undefined') {
				this.log('Cannot identify target area', 1);
				return;
			}
			this.currentid = obj.aid;
		}
		//this.log('selected = '+this.currentid);
		this.draggedId  = this.currentid;
		this.selectedId = this.currentid;
		//remember the grabbed vertex, and how far from it we are
		var point = this._getAreaPoint(e, target, obj);
		this._grabVertices(obj, point.x, point.y);
		this.fireEvent('onSelectArea', this.areas[this.currentid]);
		//stop event propagation to document level
		if (this.isMSIE) {
			window.event.cancelBubble = true;
		}
		else {
			e.stopPropagation();
		}
	}
	else {
		//if drawing and not ie, have to propagate to image event
		//console.log('propdown');
		this.img_mousedown(e);
	}
};


/**
 *	EVENT HANDLER: Handles event 'keydown' on document.
 *	Handles SHIFT hold while drawing.
 *	Note: Safari doesn't generate keyboard events for modifiers:
 *	@url	http://bugs.webkit.org/show_bug.cgi?id=11696 
 *	@author	adam
 *	@param	e	The event object 
 */
imgmap.prototype.doc_keydown = function(e) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	var key = (this.isMSIE) ? event.keyCode : e.keyCode;
	//console.log(key);
	if (key == 46) {
		//delete key pressed
		if (this._isTextField(e)) {return;}//meant for the text
		if (this.selectedId !== null && !this.is_drawing) {this.removeArea(this.selectedId);}
	}
	else if (key == 16) {
		//shift key pressed
		if (this.is_drawing == this.DM_RECTANGLE_DRAW) {
			this.is_drawing = this.DM_SQUARE_DRAW;
			this.statusMessage(this.strings.SQUARE2_DRAW);
		}
	}
};


/**
 *	Tell if a keyboard event comes from something the user can type in.
 *	@param	e	The event object
 *	@return	True for text fields and editable content, but not for checkboxes, buttons, etc.
 */
imgmap.prototype._isTextField = function(e) {
	e = e || window.event;
	//within a web component the event target is only the component itself
	var node = (e.composedPath && e.composedPath()[0]) || e.target || e.srcElement;
	if (!node || !node.nodeName) {return false;}
	var name = node.nodeName.toLowerCase();
	if (name == 'input') {
		return !/^(button|checkbox|color|file|image|radio|range|reset|submit)$/.test(node.type);
	}
	return name == 'textarea' || node.isContentEditable === true;
};


/**
 *	EVENT HANDLER: Handles event 'keyup' on document.
 *	Handles SHIFT release while drawing.
 *	@author	adam
 *	@param	e	The event object
 */
imgmap.prototype.doc_keyup = function(e) {
	var key = (this.isMSIE) ? event.keyCode : e.keyCode;
	//alert(key);
	if (key == 16) {
		//shift key released
		if (this.is_drawing == this.DM_SQUARE_DRAW && this.areas[this.currentid].shape == 'rect') {
			//not for circle!
			this.is_drawing = this.DM_RECTANGLE_DRAW;
			this.statusMessage(this.strings.RECTANGLE_DRAW);
		}
	}
};


/**
 *	EVENT HANDLER: Handles event 'mousedown' on document.
 *	Runs before the handlers of the areas, so it clears the selection first, in all
 *	editors of the page, and then the area that was clicked gets selected.
 *	@author	adam
 *	@param	e	The event object 
 */
imgmap.prototype.doc_mousedown = function(e) {
	if (this.viewmode === 1) {return;}//exit if preview mode
	if (!this.is_drawing) {
		this.selectedId = null;
	}
};


/**
 *	Get the real position of the element.
 *	Deal with browser differences when trying to get the position of an area.
 *	Not used by imgmap itself anymore, see _getMousePos.
 *	@param	element	The element you want the position of.
 *	@return	An object with x and y members.
 */
imgmap.prototype._getPos = function(element) {
	var xpos = 0;
	var ypos = 0;
	if (element) {
		var elementOffsetParent = element.offsetParent;
		// If the element has an offset parent
		if (elementOffsetParent) {
			// While there is an offset parent
			while ((elementOffsetParent = element.offsetParent)) {
				//offset might give negative in opera when the image is scrolled
				if (element.offsetLeft > 0) {xpos += element.offsetLeft;}
				if (element.offsetTop > 0) {ypos += element.offsetTop;}
				element = elementOffsetParent;
			}
		}
		else {
			xpos = element.offsetLeft;
			ypos = element.offsetTop;
		}
	}
	return {x: xpos, y: ypos};
};


/**
 *	Get the position of the image in the coordinate system the areas live in, ie.
 *	what to add to image coordinates to get the style.left/top of an area.
 *	@return	An object with x and y members, and left and top for the outside of the border.
 */
imgmap.prototype._getPicOffset = function() {
	if (this.batchOffset) {return this.batchOffset;}
	//the map is relative to the inside of the image border
	var off = {left: this.pic.offsetLeft, top: this.pic.offsetTop};
	off.x = off.left + this.pic.clientLeft;
	off.y = off.top  + this.pic.clientTop;
	if (this.isBatch) {this.batchOffset = off;}
	return off;
};


/**
 *	Run a function that places many areas, reading the position of the image only
 *	once, because after each placed area that would cost a layout of the page.
 *	If the image has moved by the end (eg. new areas brought up scrollbars, or a
 *	callback changed the page), the areas are placed again.
 *	@param	fn	The function to run, with this instance as this.
 *	@see	#_getPicOffset
 */
imgmap.prototype._batch = function(fn) {
	if (this.isBatch) {fn.call(this); return;}//called from a callback of a batch
	this.isBatch = true;
	try {
		fn.call(this);
	}
	finally {
		var old = this.batchOffset;
		this.isBatch = false;
		this.batchOffset = null;
	}
	var off = old && this._getPicOffset();
	if (!old || (off.x === old.x && off.y === old.y)) {return;}
	for (var i=0, le = this.areas.length; i<le; i++) {
		if (this.areas[i] && this.areas[i].shape != 'undefined' && this.areas[i].lastInput) {
			this._recalculate(i);
		}
	}
};


/**
 *	Get the position of the mouse in the coordinate system the areas live in.
 *	Compares viewport coordinates, so it does not matter what is scrolled or
 *	how the container is positioned.
 *	@param	e	The mouse event object.
 *	@return	An object with x and y members.
 *	@see	#_getPicOffset
 */
imgmap.prototype._getMousePos = function(e) {
	e = e || window.event;
	var off  = this._getPicOffset();
	var rect = this.pic.getBoundingClientRect();
	return {
		x: Math.round(e.clientX - rect.left) - this.pic.clientLeft + off.x,
		y: Math.round(e.clientY - rect.top)  - this.pic.clientTop  + off.y
	};
};


/**
 *	Make the container positioned if the areas would not stay on the image
 *	otherwise: they are absolutely positioned, so they neither scroll along with
 *	a static container, nor share the offset parent of an image in a table cell.
 *	@param	id	The id of an area that is already in the container.
 */
imgmap.prototype._positionContainer = function(id) {
	if (this.batchOffset) {return;}//done for a previous area
	var css = function(node) {
		return window.getComputedStyle ? window.getComputedStyle(node, null) : node.currentStyle;
	};
	if (css(this.pic_container).position != 'static') {return;}
	var needed = this.areas[id].offsetParent != this.pic.offsetParent;
	var node   = this.pic_container;
	while (!needed && node && node != document.body && css(node).position == 'static') {
		needed = /auto|scroll/.test(css(node).overflow);
		node   = node.parentNode;
	}
	if (needed) {this.pic_container.style.position = 'relative';}
};


/**
 *	Gets the last (visible and editable) area.
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	2006-06-15 16:34:51
 *	@returns	The last area object or null. 
 */
imgmap.prototype._getLastArea = function() {
	for (var i = this.areas.length-1; i>=0; i--) {
		if (this.areas[i]) {
			return this.areas[i];
		}
	}
	return null;
};


/**
 *	Parses cssText to single style declarations.
 *	@author	adam
 *	@date	25-09-2007 18:19:51
 *	@param obj	The DOM object to apply styles on.
 *	@param cssText	The css declarations to apply.
 */
imgmap.prototype.assignCSS = function(obj, cssText) {
	var parts = cssText.split(';');
	for (var i = 0; i < parts.length; i++) {
		var p = parts[i].split(':');
		//we need to camelcase by - signs
		var pp = this.trim(p[0]).split('-');
		var prop = pp[0];
		for (var j = 1; j < pp.length; j++) {
			//replace first letters to uppercase
			prop+= pp[j].replace(/^\w/, pp[j].substring(0,1).toUpperCase());
		}
		obj.style[this.trim(prop)] = this.trim(p[1]);
	}
};


/**
 *	To fire callback hooks on custom events, passing them the object of the event.
 *	@author	adam
 *	@date	13-10-2007 15:24:49
 *	@param evt	The type of event
 *	@param obj	The object of the event. (can be an id, a string, an object, whatever is most relevant)  
 */   
imgmap.prototype.fireEvent = function(evt, obj) {
	//this.log("Firing event: " + evt);
	if (typeof this.config.custom_callbacks[evt] == 'function') {
		return this.config.custom_callbacks[evt](obj);
	}
};


/**
 *	To set area dimensions.
 *	This is needed to achieve the same result in all browsers. 
 *	@author	adam
 *	@date	10-12-2007 22:29:41
 *	@param	id	The id of the area (canvas) to resize.
 *	@param	w	The desired width in pixels.
 *	@param	h	The desired height in pixels.
 */
imgmap.prototype.setAreaSize = function(id, w, h) {
	if (id === null) {id = this.currentid;}
	if (w !== null) {
		this.areas[id].width  = w;
		this.areas[id].style.width  = (w) + 'px';
		this.areas[id].setAttribute('width',  w);
	}
	if (h !== null) {
		this.areas[id].height = h;
		this.areas[id].style.height = (h) + 'px';
		this.areas[id].setAttribute('height', h);
	}
};


/**
 *	Tries to detect preferred language of user.
 *	@date	2007.12.28. 15:43:46
 *	@return The two byte language code. (We dont care now for pt-br, etc.)
 */
imgmap.prototype.detectLanguage = function() {
	var lang;
	if (navigator.userLanguage) {
		lang = navigator.userLanguage.toLowerCase();
	}
	else if (navigator.language) {
		lang = navigator.language.toLowerCase();
	}
	else {
		return this.config.defaultLang;
	}
	//this.log(lang, 2);
	if (lang.length >= 2) {
		lang = lang.substring(0,2);
		return lang;
	}
	return this.config.defaultLang;
};


/**
 *	Disable selection on a given object.
 *	This is especially useful in Safari, where dragging around areas
 *	keeps selecting all sorts of things.
 *	@author	Bret Taylor
 *	@url	http://ajaxcookbook.org/disable-text-selection/
 *	@date	27-07-2008 1:57:45
 *	@param	element	The DOM element on which you want to disable selection.
 */       
imgmap.prototype.disableSelection = function(element) {
	if (typeof element == 'undefined' || !element) {return false;}
	if (typeof element.onselectstart != "undefined") {
	    element.onselectstart = function() {
	        return false;
	    };
    }
    if (typeof element.unselectable != "undefined") {
    	element.unselectable = "on";
    }
    if (typeof element.style.MozUserSelect != "undefined") {
    	element.style.MozUserSelect = "none";
    }
};


/**
 *	Trims a string.
 *	Changed not to extend String but use own function for better compatibility. 
 *	@param str The string to trim. 
 */
imgmap.prototype.trim = function(str) {
	return str.replace(/^\s+|\s+$/g, '');
};


/**
 *	Escapes a string for use as HTML text or as a quoted attribute value.
 *	@param str The string to escape.
 *	@return	The escaped string.
 */
imgmap.prototype.escapeHTML = function(str) {
	return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};


/**
 *	Spawn an imgmap object for each imagemap found in the document.
 *	This is used for highlighter mode only.
 *	@param config	An imgmap config object  
 */
function imgmap_spawnObjects(config) {
	//console.log('spawnobjects');
	var maps = document.getElementsByTagName('map');
	var imgs = document.getElementsByTagName('img');
	var imaps = [];
	var imapn;
	//console.log(maps.length);
	for (var i=0, le=maps.length; i<le; i++) {
		for (var j=0, le2=imgs.length; j<le2; j++) {
		//console.log(i);
		//	console.log(maps[i].name);
		//	console.log(imgs[j].getAttribute('usemap'));
			if ('#' + maps[i].name == imgs[j].getAttribute('usemap')) {
				//we found one matching pair
			//	console.log(maps[i]);
				config.mode = 'highlighter_spawn';
				imapn = new imgmap(config);
				//imapn.setup(config);
				imapn.useImage(imgs[j]);
				imapn.setMapHTML(maps[i]);
				imapn.viewmode = 1;
				
				imaps.push(imapn);
				
			}
		}
	}
}

//global instance?
//imgmap_spawnObjects();?
