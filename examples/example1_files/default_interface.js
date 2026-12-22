/*jslint browser: true, newcap: false, white: false, onevar: false, plusplus: false, eqeqeq: false, nomen: false */
/*global window:false, $:false, imgmap:false */

/** GLOBALS SECTION ***********************************************************/

var myimgmap, props, outputmode, imgroot;

/** url of the current image, as passed to gui_loadImage */
var imgsrc = '';

/** name of the current image if it is a file of the user, otherwise empty */
var imgfile = '';

/** the last file chosen, and the saved work that waits for its file to be chosen again */
var chosenfile = null;
var waitingstate = null;

/** autosave: storage key, timer, saved image url, flag for waiting for the image to restore onto */
var savekey = 'imgmap_example1';
var savetimer = null;
var savedimage = null;
var restoring = false;

/** states to go back to with undo, as JSON strings, the last one being the current */
var undostates = [];

/** FUNCTION SECTION **********************************************************/

function gui_toggleMore() {
	var parent = $('#more_actions').parent().find('.toggler');
	$('#more_actions').css({
      top: $(parent).offset().top + ($(parent).outerHeight()),
      left: $(parent).offset().left
    });	
	
	$('#more_actions').slideToggle(200, function () {
		if ($(this).css('display') == 'none') {
			$(parent).addClass('toggler_off');
		}
		else {
			$(parent).removeClass('toggler_off');
		}
	});
}

function gui_colorChanged(obj) {
	myimgmap.pic_container.style.backgroundColor = obj.value;
	gui_toggleMore();
}


/**
 *	Handles mouseover on props row.
 */
function gui_row_mouseover(e) {
	if (myimgmap.is_drawing) {return;}//exit if in drawing state
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	var obj = (myimgmap.isMSIE) ? window.event.srcElement : e.currentTarget;
	if (typeof obj.aid == 'undefined') {obj = obj.parentNode;}
	//console.log(obj.aid);
	myimgmap.highlightArea(obj.aid);
}

/**
 *	Handles mouseout on props row.
 */
function gui_row_mouseout(e) {
	if (myimgmap.is_drawing) {return;}//exit if in drawing state
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	var obj = (myimgmap.isMSIE) ? window.event.srcElement : e.currentTarget;
	if (typeof obj.aid == 'undefined') {obj = obj.parentNode;}
	myimgmap.blurArea(obj.aid);
}

/**
 *	Handles click on props row.
 */
function gui_row_click(e) {
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	var obj = (myimgmap.isMSIE) ? window.event.srcElement : e.currentTarget;
	//var multiple = (e.originalTarget.name == 'img_active');
	//myimgmap.log(e.originalTarget);
	if (typeof obj.aid == 'undefined') {obj = obj.parentNode;}
	//gui_row_select(obj.aid, false, multiple);
	gui_row_select(obj.aid, false, false);
	myimgmap.currentid = obj.aid;
}

/**
 *	Handles click on a property row.
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 *	@date	2006-06-06 16:55:29
 */
function gui_row_select(id, setfocus, multiple) {
	if (myimgmap.is_drawing) {return;}//exit if in drawing state
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	if (!document.getElementById('img_active_'+id)) {return;}
	//if (!multiple) 
	gui_cb_unselect_all();
	document.getElementById('img_active_'+id).checked = 1;
	if (setfocus) {
		//scroll only the list to the row, not the page away from the image
		document.getElementById('img_active_'+id).focus({preventScroll: true});
		var list = document.getElementById('form_container');
		var listrect = list.getBoundingClientRect();
		var rowrect  = props[id].getBoundingClientRect();
		if (rowrect.top < listrect.top) {
			list.scrollTop-= Math.ceil(listrect.top - rowrect.top);
		}
		else if (rowrect.bottom > listrect.top + list.clientHeight) {
			list.scrollTop+= Math.ceil(rowrect.bottom - listrect.top - list.clientHeight);
		}
	}
	//remove all background styles
	for (var i = 0; i < props.length; i++) {
		if (props[i]) {
			props[i].style.background = '';
		}
	}
	//put highlight on actual props row
	props[id].style.background = '#e7e7e7';
	if (myimgmap.areas[id] && myimgmap.areas[id].shape == 'undefined') {
		//not drawn yet, draw it with the shape its row shows
		myimgmap.nextShape = props[id].getElementsByTagName('select')[0].value;
	}
}

/**
 *	Handles delete keypress when focus is on the leading checkbox/radio.
 *	@author	adam 
 */
function gui_cb_keydown(e) {
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	var key = (myimgmap.isMSIE) ? event.keyCode : e.keyCode;
	//alert(key);
	if (key == 46) {
		//delete pressed
		myimgmap.removeArea(myimgmap.currentid);
	}
}

/**
 *	Unchecks all checboxes/radios.
 */
function gui_cb_unselect_all() {
	for (var i = 0; i < props.length; i++) {
		if (props[i]) {
			document.getElementById('img_active_'+i).checked = false;
		}
	}
}

/**
 *	Handles arrow keys on img_coords input field.
 *	Changes the coordinate values by +/- 1 and updates the corresponding canvas area.
 *	@author	adam
 *	@date	25-09-2007 17:12:43
 */
function gui_coords_keydown(e) {
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	var key = (myimgmap.isMSIE || myimgmap.isOpera) ? event.keyCode : e.keyCode;
	var obj = (myimgmap.isMSIE || myimgmap.isOpera) ? window.event.srcElement : e.originalTarget;
	//obj is the input field
	//this.log(key);
	//this.log(obj);
	if (key == 40 || key == 38) {
		//down or up pressed
		//get the coords
		var coords = obj.value.split(',');
		var s = getSelectionStart(obj);//helper function
		var j = 0;
		for (var i=0, le = coords.length; i<le; i++) {
			j+=coords[i].length;
			if (j > s) {
				//this is the coord we want
				if (key == 40 && coords[i] > 0) {coords[i]--;}
				if (key == 38) {coords[i]++;}
				break;
			}
			//jump one more because of comma
			j++;
		}
		obj.value = coords.join(',');
		if (obj.value != myimgmap.areas[obj.parentNode.aid].lastInput) {
			myimgmap._recalculate(obj.parentNode.aid, obj.value);//contains repaint
			gui_changed();
		}
		//set cursor back to its original position
		setSelectionRange(obj, s);
		return true;
	}
}

/**
 *	Gets the position of the cursor in the input box.
 *	@author	Diego Perlini
 *	@url	http://javascript.nwbox.com/cursor_position/
 */
function getSelectionStart(obj) {
	if (obj.createTextRange) {
		var r = document.selection.createRange().duplicate();
		r.moveEnd('character', obj.value.length);
		if (r.text === '') {return obj.value.length;}
		return obj.value.lastIndexOf(r.text);
	}
	else {
		return obj.selectionStart;
	}
}

/**
 *	Sets the position of the cursor in the input box.
 *	@link	http://www.codingforums.com/archive/index.php/t-90176.html
 */
function setSelectionRange(obj, start, end) {
	if (typeof end == "undefined") {end = start;}
	if (obj.setSelectionRange) {
		obj.focus(); // to make behaviour consistent with IE
		obj.setSelectionRange(start, end);
	}
	else if (obj.createTextRange) {
		var range = obj.createTextRange();
		range.collapse(true);
		range.moveEnd('character', end);
		range.moveStart('character', start);
		range.select();
	}
}


/**
 *	Called when one of the properties change, and the recalculate function
 *	must be called.
 *	@date	2006.10.24. 22:42:02
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 */
function gui_input_change(e) {
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	//console.log('blur');
	var obj = (myimgmap.isMSIE) ? window.event.srcElement : e.currentTarget;
	//console.log(obj);
	var id = obj.parentNode.aid;
	//console.log(this.areas[id]);
	if (obj.name == 'img_href')        {myimgmap.areas[id].ahref   = obj.value;}
	else if (obj.name == 'img_alt') {
		//title follows alt until it gets a value of its own
		var title = props[id].getElementsByTagName('input')[5];
		if (title.value == (myimgmap.areas[id].aalt || '')) {
			title.value = myimgmap.areas[id].atitle = obj.value;
		}
		myimgmap.areas[id].aalt = obj.value;
	}
	else if (obj.name == 'img_title')  {myimgmap.areas[id].atitle  = obj.value;}
	else if (obj.name == 'img_target') {myimgmap.areas[id].atarget = obj.value;}
	//clicking the image starts drawing before the change event of the input left behind
	//arrives, so exit only here: the attributes above can be stored while drawing
	if (myimgmap.is_drawing) {return;}
	if (obj.name == 'img_shape') {
		if (myimgmap.areas[id].shape != obj.value && myimgmap.areas[id].shape != 'undefined') {
			//shape changed, adjust coords intelligently inside _normCoords
			var coords = '';
			if (props[id]) {
				coords  =  props[id].getElementsByTagName('input')[2].value;
			}
			else {
				coords = myimgmap.areas[id].lastInput || '' ;
			}
			coords = myimgmap._normCoords(coords, obj.value, 'from'+myimgmap.areas[id].shape);
			if (props[id]) {
				props[id].getElementsByTagName('input')[2].value  = coords;
			}
			var oldshape = myimgmap.areas[id].shape;
			myimgmap.areas[id].shape = obj.value;
			myimgmap._recalculate(id, coords);
			myimgmap.areas[id].lastInput = coords;
			//the default shape can not be drawn, so it is nothing to continue with
			if (obj.value == 'default') {oldshape = null;}
			//continue drawing with the new shape, unless another one was chosen for the pending row
			for (var i = 0; i < props.length; i++) {
				if (props[i] && myimgmap.areas[i] && myimgmap.areas[i].shape == 'undefined') {
					var select = props[i].getElementsByTagName('select')[0];
					if (select.value == oldshape) {select.value = obj.value;}
				}
			}
			if (myimgmap.nextShape == oldshape) {myimgmap.nextShape = obj.value;}
		}
		else if (myimgmap.areas[id].shape == 'undefined') {
			myimgmap.nextShape = obj.value;
		}
	}
	if (myimgmap.areas[id] && myimgmap.areas[id].shape != 'undefined') {
		myimgmap._recalculate(id, props[id].getElementsByTagName('input')[2].value);
		myimgmap.fireEvent('onHtmlChanged', myimgmap.getMapHTML());//temp ## shouldnt be here
	}
}

/**
 *	Called from imgmap when a new area is added.
 */
function gui_addArea(id) {
	//var id = props.length;
	//id = 1;
	props[id] = document.createElement('DIV');
	document.getElementById('form_container').appendChild(props[id]);

	props[id].id        = 'img_area_' + id;
	props[id].aid       = id;
	props[id].className = 'img_area';
	//hook ROW event handlers
	myimgmap.addEvent(props[id], 'mouseover', gui_row_mouseover);
	myimgmap.addEvent(props[id], 'mouseout',  gui_row_mouseout);
	myimgmap.addEvent(props[id], 'click',     gui_row_click);
	var temp = '<input type="text"  name="img_id" class="img_id" value="' + id + '" readonly="1"/>';
	//temp+= '<input type="checkbox" name="img_active" class="img_active" id="img_active_'+id+'" value="'+id+'">';
	//could be checkbox in the future
	temp+= '<input type="radio" name="img_active" class="img_active" id="img_active_'+id+'" value="'+id+'">';
	temp+= '<select name="img_shape" class="img_shape">';
	temp+= '<option value="rect">rectangle</option>';
	if (document.getElementById('dd_output').value.indexOf('css') !== 0) {
		temp+= '<option value="circle">circle</option>';
		temp+= '<option value="poly">polygon</option>';
		temp+= '<option value="bezier1">bezier</option>';
	}
	temp+= '</select>';
	temp+= 'Coords: <input type="text" name="img_coords" class="img_coords" value="">';
	temp+= 'Href: <input type="text" name="img_href" class="img_href" value="">';
	temp+= 'Alt: <input type="text" name="img_alt" class="img_alt" value="">';
	temp+= 'Title: <input type="text" name="img_title" class="img_title" value="">';
	temp+= 'Target: <select name="img_target" class="img_target">';
	temp+= '<option value=""  >&lt;not set&gt;</option>';
	temp+= '<option value="_self"  >this window</option>';
	temp+= '<option value="_blank" >new window</option>';
	temp+= '<option value="_top"   >top window</option>';
	temp+= '</select>';
	props[id].innerHTML = temp;
	//hook more event handlers to individual inputs
	
	myimgmap.addEvent(props[id].getElementsByTagName('input')[1],  'keydown', gui_cb_keydown);
	myimgmap.addEvent(props[id].getElementsByTagName('input')[2],  'keydown', gui_coords_keydown);
	myimgmap.addEvent(props[id].getElementsByTagName('input')[2],  'change', gui_input_change);
	myimgmap.addEvent(props[id].getElementsByTagName('input')[3],  'change', gui_input_change);
	myimgmap.addEvent(props[id].getElementsByTagName('input')[4],  'change', gui_input_change);
	myimgmap.addEvent(props[id].getElementsByTagName('input')[5],  'change', gui_input_change);
	myimgmap.addEvent(props[id].getElementsByTagName('select')[0], 'change', gui_input_change);
	myimgmap.addEvent(props[id].getElementsByTagName('select')[1], 'change', gui_input_change);
	if (myimgmap.isSafari) {
		//need these for safari
		myimgmap.addEvent(props[id].getElementsByTagName('select')[0], 'change', gui_row_click);
		myimgmap.addEvent(props[id].getElementsByTagName('select')[1], 'change', gui_row_click);
	}
	//set shape as nextshape if set
	if (myimgmap.nextShape) {props[id].getElementsByTagName('select')[0].value = myimgmap.nextShape;}
	//alert(this.props[id].parentNode.innerHTML);
	gui_row_select(id, true);
}

/**
 *	Called from imgmap when an area was removed.
 */
function gui_removeArea(id) {
	if (props[id]) {
		//shall we leave the last one?
		var pprops = props[id].parentNode;
		pprops.removeChild(props[id]);
		var lastid = pprops.lastChild.aid;
		props[id] = null;
		try {
			gui_row_select(lastid, true);
			myimgmap.currentid = lastid;
		}
		catch (err) {
			//alert('noparent');
		}
	}
}

/**
 *	Called from imgmap when mode changed to a given value (preview or normal)
 */
function gui_modeChanged(mode) {
	var nodes, i;
	if (mode == 1) {
		//preview mode
		if (document.getElementById('html_container')) {
			document.getElementById('html_container').disabled = true;
		}
		//disable form elements (inputs and selects)
		nodes = document.getElementById('form_container').getElementsByTagName("input");
		for (i=0; i<nodes.length; i++) {
			nodes[i].disabled = true;
		}
		nodes = document.getElementById('form_container').getElementsByTagName("select");
		for (i=0; i<nodes.length; i++) {
			nodes[i].disabled = true;
		}
		document.getElementById('i_preview').src = imgroot + 'edit.gif';
		document.getElementById('dd_zoom').disabled = true;
		document.getElementById('dd_output').disabled = true;
	}
	else {
		//normal mode
		if (document.getElementById('html_container')) {
			document.getElementById('html_container').disabled = false;
		}
		//enable form elements (inputs and selects)
		nodes = document.getElementById('form_container').getElementsByTagName("input");
		for (i=0; i<nodes.length; i++) {
			nodes[i].disabled = false;
		}
		nodes = document.getElementById('form_container').getElementsByTagName("select");
		for (i=0; i<nodes.length; i++) {
			nodes[i].disabled = false;
		}
		document.getElementById('i_preview').src = imgroot + 'zoom.gif';
		document.getElementById('dd_zoom').disabled = false;
		document.getElementById('dd_output').disabled = false;
	}
}

/**
 *	Called from imgmap with the new html code when changed.
 */
function gui_htmlChanged(str) {
	var out = document.getElementById('dd_output').value;
	if (document.getElementById('html_container')) {
		if (out == 'css') {
			document.getElementById('html_container').value = output_css();
		}
		else if (out == 'css_percent') {
			document.getElementById('html_container').value = output_css(true);
		}
		else if (out == 'wiki') {
			document.getElementById('html_container').value = output_wiki();
		}
		else if (out == 'aspnet') {
			document.getElementById('html_container').value = output_aspnet();
		}
		else {
			document.getElementById('html_container').value = str;
		}
	}
	gui_changed();
}

/**
 *	Called from imgmap with new status string.
 */
function gui_statusMessage(str) {
	if (document.getElementById('status_container')) {
		document.getElementById('status_container').innerHTML = str;
	}
	window.defaultStatus = str;//for IE
}

function gui_areaChanged(area) {
	var id = area.aid;
	if (props[id]) {
		var select = props[id].getElementsByTagName('select')[0];
		if (area.shape == 'default' && select.options[select.options.length - 1].value != 'default') {
			//only offered where it is in use, as it can not be drawn
			select.options[select.options.length] = new Option('default', 'default');
		}
		if (area.shape)  {props[id].getElementsByTagName('select')[0].value = area.shape;}
		if (area.lastInput) {props[id].getElementsByTagName('input')[2].value  = area.lastInput;}
		if (area.ahref)   {props[id].getElementsByTagName('input')[3].value  = area.ahref;}
		if (area.aalt)    {props[id].getElementsByTagName('input')[4].value  = area.aalt;}
		if (area.atitle)  {props[id].getElementsByTagName('input')[5].value  = area.atitle;}
		if (area.atarget) {props[id].getElementsByTagName('select')[1].value = area.atarget;}
	}
}


/**
 *	Called when the grand HTML code loses focus, and the changes must be reflected.
 *	@date	2006.10.24. 22:51:20
 *	@author	Adam Maschek (adam.maschek(at)gmail.com)
 */
function gui_htmlBlur() {
	var elem = document.getElementById('html_container');
	var oldvalue = elem.getAttribute('oldvalue');
	if (oldvalue != elem.value && document.getElementById('dd_output').value == 'imagemap') {
		//dirty
		if (myimgmap.setMapHTML(elem.value) === false) {
			gui_statusMessage(myimgmap.pic ? 'No image map found in the code, the current areas were kept.' : 'Load an image before applying the code.');
		}
	}
}


/**
 *	Called when the optional html container gets focus.
 *	We need to memorize its old value in order to be able to
 *	detect changes in the code that needs to be reflected.
 *	@date	20-02-2007 17:51:16
 *	@author Adam Maschek (adam.maschek(at)gmail.com)
 */
function gui_htmlFocus() {
	var elem = document.getElementById('html_container');
	elem.setAttribute('oldvalue', elem.value);
	elem.select();
}

function gui_htmlShow() {
	toggleFieldset(document.getElementById('fieldset_html'), 1);
	document.getElementById('html_container').focus();
}

/**
 *	Change the labeling mode directly in imgmap config then repaint all areas.
 */
function changelabeling(obj) {
	myimgmap.config.label = obj.value;
	myimgmap._repaintAll();
}

/**
 *	Change the bounding box mode straight in imgmap config then relax all areas.
 *	(Relax just repaints the borders and opacity.)
 */
function toggleBoundingBox(obj) {
	obj.checked = !obj.checked;
	obj.innerHTML = '&nbsp; bounding box';
	if (obj.checked) {
		obj.innerHTML = '&raquo; bounding box';
	}
	myimgmap.config.bounding_box = obj.checked;
	myimgmap.relaxAllAreas();
	gui_toggleMore();
}

/**
 *	Toggles fieldset visibility by changing the className.
 *	External css needed with the appropriate classnames. 
 *	@date	2006.10.24. 22:13:34
 *	@author	Adam Maschek (maschek@freemail.hu)
 */
function toggleFieldset(fieldset, on) {
	if (fieldset) {
		if (fieldset.className == 'fieldset_off' || on == 1) {
			fieldset.className = '';
		}
		else {
			fieldset.className = 'fieldset_off';
		}
	}
}

function gui_selectArea(obj) {
	gui_row_select(obj.aid, true, false);
}

function gui_zoom() {
	var scale = document.getElementById('dd_zoom').value;
	var pic = document.getElementById('pic_container').getElementsByTagName('img')[0];
	if (typeof pic == 'undefined') {return false;}
	if (!pic.complete) {
		//size is not known yet, try again when it is
		myimgmap.addEvent(pic, 'load', gui_zoom);
		return false;
	}
	if (typeof pic.oldwidth == 'undefined' || !pic.oldwidth) {
		pic.oldwidth = pic.width;
	}
	if (typeof pic.oldheight == 'undefined' || !pic.oldheight) {
		pic.oldheight = pic.height;
	}
	pic.width  = pic.oldwidth * scale;
	pic.height = pic.oldheight * scale;
	myimgmap.scaleAllAreas(scale);
}

/**
 *	Load an image into the editor.
 *	@param	src	The url of the image.
 *	@param	file	The file name, if the image is a file of the user.
 */
function gui_loadImage(src, file) {
	//save pending changes while the old image is still there
	if (savetimer) {gui_save();}
	restoring = false;
	imgsrc = src;
	imgfile = file || '';
	chosenfile = null;
	//do not go on showing the name of a file that is not in use
	if (!imgfile) {document.getElementById('source_file').value = '';}
	//reset zoom dropdown
	document.getElementById('dd_zoom').value = '1';
	var pic = document.getElementById('pic_container').getElementsByTagName('img')[0];
	if (typeof pic != 'undefined') {
		//leave preview mode while the pic is still there
		if (myimgmap.viewmode === 1) {myimgmap.togglePreview();}
		//delete already existing pic
		pic.parentNode.removeChild(pic);
		delete myimgmap.pic;
	}
	myimgmap.loadImage(src);
}

/**
 *	Use an image file of the user. It is opened by the browser, not uploaded.
 *	If there is saved work waiting for this file, brings that back, too.
 *	@param	file	A File object.
 */
function gui_openFile(file) {
	if (!file) {return;}
	//never revoked, as undo can go back to it
	var url = URL.createObjectURL(file);
	var probe = new Image();
	chosenfile = file;
	probe.onload = function() {
		//another image may have been chosen meanwhile
		if (chosenfile !== file) {return;}
		if (savetimer) {gui_save();}
		var state = waitingstate;
		if (state && state.file === file.name) {
			waitingstate = null;
			document.getElementById('restore_file').style.display = 'none';
			document.getElementById('restore_text').style.display = '';
			state.image = url;
			gui_setState(state);
		}
		else {
			gui_loadImage(url, file.name);
		}
	};
	probe.onerror = function() {
		URL.revokeObjectURL(url);
		if (chosenfile !== file) {return;}
		chosenfile = null;
		document.getElementById('source_file').value = '';
		gui_statusMessage('This file could not be opened as an image: ' + myimgmap.escapeHTML(file.name));
	};
	probe.src = url;
}

function gui_outputChanged() {
	var temp, i;
	var clipboard_enabled = window.clipboardData;
	var output = document.getElementById('dd_output').value;
	if (output == 'css' || output == 'css_percent') {
		//css output selected
		for (i=0; i<myimgmap.areas.length; i++) {
			if (myimgmap.areas[i] && !/^(rect|default|undefined)$/.test(myimgmap.areas[i].shape)) {
				var others = true;
				break;
			}
		}
		if (others) {
			if (!confirm('CSS maps only support rectangles. Are you sure you want to transform all your areas to rectangles?')) {
				output = outputmode;
				return false;
			}
			else {
				//transform old areas
				for (i = 0; i < props.length; i++) {
					if (props[i] && !/^(rect|default|undefined)$/.test(myimgmap.areas[i].shape)) {
						var coords = props[i].getElementsByTagName('input')[2].value;
						coords = myimgmap._normCoords(coords, 'rect', 'from'+myimgmap.areas[i].shape);
						myimgmap.areas[i].shape = 'rect';
						myimgmap._recalculate(i, coords);
						myimgmap.areas[i].lastInput = coords;
						//dropdown and new coords will be set when gui_setAreas is called,see below
					}
				}
			}
		}
		else if (myimgmap.areas.length > 0 && !confirm('CSS maps only support rectangles. Are you sure you want to use this output mode?')) {
			output = outputmode;
			return false;
		}
		temp = 'This is the generated image map HTML + CSS code. ';
		temp+= 'Click into the textarea below and press Ctrl+C to copy the code to your clipboard. ';
		if (clipboard_enabled) {
			temp+= 'Alternatively you can use the clipboard icon on the right. ';
			temp+= '<img src="example1_files/clipboard.gif" onclick="gui_toClipBoard()" style="float: right; margin: 4px; cursor: pointer;"/>';
		}
		temp+= 'Please note, that you have to use a positioned container to make use of the absolute coordinates ';
		temp+= '(<a href="http://css-tricks.com/absolute-positioning-inside-relative-positioning/" target="_blank" rel="noopener">read more</a>).'; 
		if (output == 'css_percent') {
			temp+= ' The percentages are relative to that container, so it has to be exactly as large as the image.';
		}
	}
	else if (output == 'wiki') {
		temp = 'This is the generated image map Wiki code to use with MediaWiki ImageMap extension. ';
		temp+= 'Click into the textarea below and press Ctrl+C to copy the code to your clipboard. ';
		if (clipboard_enabled) {
			temp+= 'Alternatively you can use the clipboard icon on the right. ';
			temp+= '<img src="example1_files/clipboard.gif" onclick="gui_toClipBoard()" style="float: right; margin: 4px; cursor: pointer;"/>';
		}
		temp+= 'Please note, that you might need to change the Image url ';
		temp+= '(<a href="http://www.mediawiki.org/wiki/Extension:ImageMap" target="_blank" rel="noopener">read more</a>).'; 
	}
	else if (output == 'aspnet') {
		temp = 'This is the generated ASP.NET ImageMap control. ';
		temp+= 'Click into the textarea below and press Ctrl+C to copy the code to your clipboard. ';
		if (clipboard_enabled) {
			temp+= 'Alternatively you can use the clipboard icon on the right. ';
			temp+= '<img src="example1_files/clipboard.gif" onclick="gui_toClipBoard()" style="float: right; margin: 4px; cursor: pointer;"/>';
		}
		temp+= 'Please note, that you might need to change the ImageUrl ';
		temp+= '(<a href="https://learn.microsoft.com/en-us/dotnet/api/system.web.ui.webcontrols.imagemap" target="_blank" rel="noopener">read more</a>).'; 
	}
	else {
		temp = 'This is the generated image map HTML code. ';
		temp+= 'Click into the textarea below and press Ctrl+C to copy the code to your clipboard. ';
		if (clipboard_enabled) {
			temp+= 'Alternatively you can use the clipboard icon on the right. ';
			temp+= '<img src="example1_files/clipboard.gif" onclick="gui_toClipBoard()" style="float: right; margin: 4px; cursor: pointer;"/>';
		}
		temp+= 'Please note, that you have to attach this code to your image, via the usemap property ';
		temp+= '(<a href="https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/map" target="_blank" rel="noopener">read more</a>). '; 
	}
	document.getElementById('output_help').innerHTML = temp;
	//this will reload areas and sets dropdown restrictions
	gui_setAreas(gui_getState());
	outputmode = output;
	return true;
}


/**
 *	Tries to copy imagemap output or text parameter to the clipboard.
 *	@date	2006.10.24. 22:14:12
 *	@param	text	Text to copy, otherwise html_container will be used.
 */
function gui_toClipBoard(text) {
	if (typeof text == 'undefined') {text = document.getElementById('html_container').value;}
	try {
		if (window.clipboardData) {
			// IE send-to-clipboard method.
			window.clipboardData.setData('Text', text);
		}
	}
	catch (err) {
		myimgmap.log("Unable to set clipboard data", 1);
	}
}


/** AUTOSAVE SECTION **********************************************************/

/**
 *	Get the current work as a plain object.
 *	Unlike the map html it keeps bezier shapes, empty titles and quotes.
 */
function gui_getState() {
	var areas = [];
	for (var i = 0; i < myimgmap.areas.length; i++) {
		var area = myimgmap.areas[i];
		//the coords of areas that have none are empty, and undefined if the area is not drawn yet
		if (area && area.shape && area.shape != 'undefined' && typeof area.lastInput == 'string') {
			areas.push({
				shape:  area.shape,
				coords: area.lastInput,
				href:   area.ahref   || '',
				alt:    area.aalt    || '',
				title:  area.atitle  || '',
				target: area.atarget || '',
				handlers: area.ahandlers || {},
				attrs:  area.aattrs || {}
			});
		}
	}
	return {image: imgsrc, file: imgfile, name: myimgmap.getMapName(), id: myimgmap.getMapId(), areas: areas};
}

/**
 *	Replace the current areas with the ones from gui_getState.
 */
function gui_setAreas(state) {
	myimgmap.removeAllAreas();
	myimgmap.mapname = state.name;
	myimgmap.mapid   = state.id;
	for (var i = 0; i < state.areas.length; i++) {
		var id = myimgmap.addNewArea();
		myimgmap.initArea(id, state.areas[i].shape);
		var area = myimgmap.areas[id];
		area.ahref     = state.areas[i].href;
		area.aalt      = state.areas[i].alt;
		area.atitle    = state.areas[i].title;
		area.atarget   = state.areas[i].target;
		area.ahandlers = state.areas[i].handlers;
		area.aattrs    = state.areas[i].attrs || {};//not there if saved by version 2.3.0
		area.lastInput = state.areas[i].coords;
		myimgmap._recalculate(id, area.lastInput);//contains repaint
		myimgmap.relaxArea(id);
		myimgmap.fireEvent('onAreaChanged', area);
	}
	//have an area ready to draw, like after loading an image
	if (imgsrc) {myimgmap.addNewArea();}
	myimgmap.fireEvent('onHtmlChanged', myimgmap.getMapHTML());
}

/**
 *	Load the image of the given state if needed, then set its areas.
 */
function gui_setState(state) {
	var setAreas = function() {
		if (document.getElementById('dd_output').value.indexOf('css') === 0 && state.areas.some(function(area) {return area.shape != 'rect' && area.shape != 'default';})) {
			//css maps only support rectangles
			document.getElementById('dd_output').value = 'imagemap';
			gui_outputChanged();
		}
		gui_setAreas(state);
		//coords may have been normalized, that is not a change to undo
		if (undostates.length) {undostates[undostates.length - 1] = JSON.stringify(gui_getState());}
	};
	if (state.image === imgsrc) {
		setAreas();
		return;
	}
	gui_loadImage(state.image, state.file);
	//nothing to draw on until the areas are there
	myimgmap.removeAllAreas();
	restoring = true;
	var pic = myimgmap.pic;
	var ready = function() {
		//another image may have been loaded meanwhile
		if (!restoring || myimgmap.pic !== pic) {return;}
		restoring = false;
		setAreas();
	};
	//areas are positioned relative to the image, so it has to be there first
	myimgmap.addEvent(pic, 'load', ready);
	myimgmap.addEvent(pic, 'error', function() {
		ready();
		gui_statusMessage('The image could not be loaded: ' + state.image.replace(/&/g, '&amp;').replace(/</g, '&lt;'));
	});
}

/**
 *	Called on every change, saves when the changes pause and no drawing or
 *	dragging is going on.
 */
function gui_changed() {
	window.clearTimeout(savetimer);
	savetimer = window.setTimeout(function() {
		if (myimgmap.is_drawing) {gui_changed();}
		else {gui_save();}
	}, 100);
}

/**
 *	Call fn with the storage of this tab, then with the one shared by all tabs.
 *	The first keeps tabs from getting each other's map on reload, the second
 *	survives closing the tab. Either can be unavailable or full.
 */
function gui_eachStorage(fn) {
	try {fn(window.sessionStorage);} catch (err) {/* not available */}
	try {fn(window.localStorage);} catch (err) {/* not available */}
}

/**
 *	Save the current work in the browser, and as a step to undo.
 */
function gui_save() {
	window.clearTimeout(savetimer);
	savetimer = null;
	if (restoring || !imgsrc) {return;}
	var state = gui_getState();
	var json  = JSON.stringify(state);
	if (json !== undostates[undostates.length - 1]) {
		undostates.push(json);
		if (undostates.length > 100) {undostates.shift();}
	}
	//just opening another image must not replace the saved work
	if (!state.areas.length && state.image !== savedimage) {return;}
	savedimage = state.image;
	if (waitingstate) {
		//replaced by the new work
		waitingstate = null;
		document.getElementById('restore_notice').style.display = 'none';
	}
	gui_eachStorage(function(storage) {
		storage.setItem(savekey, json);
	});
}

/**
 *	Undo the last change, or cancel the drawing in progress.
 */
function gui_undo() {
	if (myimgmap.viewmode === 1) {return;}//exit if preview mode
	if (restoring || !undostates.length) {return;}
	if (myimgmap.is_drawing) {
		myimgmap.is_drawing = 0;
	}
	else {
		gui_save();//there may be a change that was not saved yet
		if (undostates.length < 2) {return;}
		undostates.pop();
	}
	myimgmap.draggedId  = null;
	myimgmap.selectedId = null;
	gui_setState(JSON.parse(undostates[undostates.length - 1]));
}

/**
 *	Check that a value read from the storage is something gui_setState can handle.
 */
function gui_isValidState(state) {
	if (!state || !state.image || !(state.areas instanceof Array) || !state.areas.length) {return false;}
	var strings = [state.image, state.file || '', state.name, state.id];
	for (var i = 0; i < state.areas.length; i++) {
		var area = state.areas[i];
		if (!area || !/^(rect|circle|poly|bezier1|default)$/.test(area.shape)) {return false;}
		strings.push(area.coords, area.href, area.alt, area.title, area.target);
		for (var name in area.handlers) {
			if (!/^on[a-z]+$/i.test(name)) {return false;}
			strings.push(area.handlers[name]);
		}
		for (name in area.attrs) {
			if (!myimgmap._isExtraAttribute(name)) {return false;}
			strings.push(area.attrs[name]);
		}
	}
	for (i = 0; i < strings.length; i++) {
		if (typeof strings[i] != 'string') {return false;}
	}
	return true;
}

/**
 *	Bring back the work saved in the browser, if there is any.
 */
function gui_restore() {
	var found = null;
	gui_eachStorage(function(storage) {
		var state = JSON.parse(storage.getItem(savekey));
		if (!found && gui_isValidState(state)) {found = state;}
	});
	if (!found) {return;}
	savedimage = found.image;
	document.getElementById('restore_notice').style.display = '';
	if (found.file) {
		//the url of a file is only valid until the page is left, so the user has to choose it again
		waitingstate = found;
		var text = document.getElementById('restore_file');
		text.appendChild(document.createTextNode('Your last map is saved in this browser. To continue with it, choose its image again: ' + found.file));
		text.style.display = '';
		document.getElementById('restore_text').style.display = 'none';
		return;
	}
	gui_setState(found);
}

/**
 *	Forget the saved work and start with an empty editor.
 */
function gui_discard() {
	if (!confirm('Are you sure you want to discard this map and start over?')) {return;}
	//nothing to save on leaving the page
	window.clearTimeout(savetimer);
	savetimer = null;
	gui_eachStorage(function(storage) {
		storage.removeItem(savekey);
	});
	window.location.reload();
}


/** INIT SECTION **************************************************************/

//instantiate the imgmap component, setting up some basic config values
myimgmap = new imgmap({
mode : "editor",
custom_callbacks : {
	'onStatusMessage' : function(str) {gui_statusMessage(str);},//to display status messages on gui
	'onHtmlChanged'   : function(str) {gui_htmlChanged(str);},//to display updated html on gui
	'onModeChanged'   : function(mode) {gui_modeChanged(mode);},//to switch normal and preview modes on gui
	'onAddArea'       : function(id)  {gui_addArea(id);},//to add new form element on gui
	'onRemoveArea'    : function(id)  {gui_removeArea(id);},//to remove form elements from gui
	'onAreaChanged'   : function(obj) {gui_areaChanged(obj);},
	'onSelectArea'    : function(obj) {gui_selectArea(obj);}//to select form element when an area is clicked
},
pic_container: document.getElementById('pic_container'),
bounding_box : false,
drag_draw : true//draw by dragging, too
});

//array of form elements
props = [];
imgroot = 'example1_files/';
outputmode = 'imgmap';
gui_outputChanged();

myimgmap.addEvent(document.getElementById('html_container'), 'blur',  gui_htmlBlur);
myimgmap.addEvent(document.getElementById('html_container'), 'focus', gui_htmlFocus);

$('#color1').colorPicker();

gui_restore();
myimgmap.addEvent(window, 'pagehide', function() {
	if (savetimer) {gui_save();}
});


/** OUTPUT FUNCTIONS **********************************************************/

/**
 *	Get the url of the current image, without the timestamp added by loadImage.
 *	For a file of the user it is the file name, its url only works in this page.
 */
function gui_getImageUrl() {
	if (imgfile) {return imgfile;}
	var src = myimgmap.pic.src;
	return myimgmap.config.cache_busting ? src.replace(/[?&]\d+$/, '') : src;
}

/**
 *	Just grab the areas array and do whatever you wish.
 *	@param	percent	True to use percentages of the image size instead of pixels.
 */
function output_css(percent) {
	var html, top, left, width, height;
	function toPercent(px, full) {
		return parseFloat((parseFloat(px) / full * 100).toFixed(4)) + '%';
	}
	html = '<div class="imgmap_css_container" id="'+myimgmap.escapeHTML(myimgmap.getMapId())+'">';
	
	//foreach areas, except the ones without coords
	for (var i=0; i<myimgmap.areas.length; i++) {
		if (myimgmap.areas[i]) {
			if (myimgmap.areas[i].shape && myimgmap.areas[i].shape != 'undefined' && myimgmap.areas[i].lastInput) {
				top = myimgmap.areas[i].style.top;
				left = myimgmap.areas[i].style.left;
				width = myimgmap.areas[i].style.width;
				height = myimgmap.areas[i].style.height;
				if (percent) {
					//areas and image are zoomed together
					top = toPercent(top, myimgmap.pic.height);
					left = toPercent(left, myimgmap.pic.width);
					width = toPercent(width, myimgmap.pic.width);
					height = toPercent(height, myimgmap.pic.height);
				}
				html+= '<a style="position: absolute; top: '+top+'; left: '+left+'; width: '+width+'; height: '+height+';" '+
					' alt="' + myimgmap.escapeHTML(myimgmap.areas[i].aalt) + '"' +
					' title="' + myimgmap.escapeHTML(myimgmap.areas[i].atitle) + '"' +
					' href="' +	myimgmap.escapeHTML(myimgmap.areas[i].ahref) + '"' +
					' target="' + myimgmap.escapeHTML(myimgmap.areas[i].atarget) + '" ><em>' + myimgmap.escapeHTML(myimgmap.areas[i].atitle) + '</em></a>';
			}
		}
	}
	html+= myimgmap.waterMark + '</div>';
	//alert(html);
	return html;

}

/**
 *	Grab the areas array and make wiki output.
 *	@link	http://www.mediawiki.org/wiki/Extension:ImageMap
 *	<imagemap>
Image:Foo.jpg|200px|picture of a foo
poly 131 45 213 41 210 110 127 109 [[Display]]
poly 104 126 105 171 269 162 267 124 [[Keyboard]]
rect 15 95 94 176   [[Foo type A]]
# A comment, this line is ignored
circle 57 57 20    [[Foo type B]]
desc bottom-left
</imagemap>
 
 */
function output_wiki() {
	var html, coords;
	html = '<imagemap>';
	if (typeof myimgmap.pic != 'undefined') {
		html+= 'Image:' + gui_getImageUrl() + '|' + myimgmap.pic.title + '\n';
	}
	
	//foreach areas
	for (var i=0; i<myimgmap.areas.length; i++) {
		if (myimgmap.areas[i]) {
			if (myimgmap.areas[i].shape && myimgmap.areas[i].shape != 'undefined' &&
				(myimgmap.areas[i].lastInput || myimgmap.areas[i].shape == 'default')) {
				coords = myimgmap.areas[i].lastInput ? ' ' + myimgmap.areas[i].lastInput.split(',').join(' ') : '';
				html+= myimgmap.areas[i].shape + coords + ' [[' + myimgmap.areas[i].ahref + '|' + myimgmap.areas[i].aalt + ']]\n';
			}
		}
	}
	html+= '#' + myimgmap.waterMark + '\n</imagemap>';
	//alert(html);
	return html;
}

/**
 *	Grab the areas array and make an ASP.NET ImageMap control with hot spots.
 *	Beziers are written as polygons. Areas without a href are inactive.
 *	@link	https://learn.microsoft.com/en-us/dotnet/api/system.web.ui.webcontrols.imagemap
 */
function output_aspnet() {
	var html, area, coords;
	//the control ID has to be a valid identifier
	html = '<asp:ImageMap ID="' + myimgmap.getMapId().replace(/\W/g, '_').replace(/^(?=\d)/, '_') + '" runat="server"';
	if (typeof myimgmap.pic != 'undefined') {
		html+= ' ImageUrl="' + myimgmap.escapeHTML(gui_getImageUrl()) + '"';
	}
	html+= '>\n';
	
	//foreach areas
	for (var i=0; i<myimgmap.areas.length; i++) {
		area = myimgmap.areas[i];
		if (area && area.shape && area.shape != 'undefined' && area.lastInput) {
			coords = area.lastInput.split(',');
			if (area.shape == 'rect') {
				html+= '\t<asp:RectangleHotSpot Left="' + coords[0] + '" Top="' + coords[1] + '" Right="' + coords[2] + '" Bottom="' + coords[3] + '"';
			}
			else if (area.shape == 'circle') {
				html+= '\t<asp:CircleHotSpot X="' + coords[0] + '" Y="' + coords[1] + '" Radius="' + coords[2] + '"';
			}
			else {
				html+= '\t<asp:PolygonHotSpot Coordinates="' + coords.join(',') + '"';
			}
			html+= area.ahref ? ' HotSpotMode="Navigate" NavigateUrl="' + myimgmap.escapeHTML(area.ahref) + '"' : ' HotSpotMode="Inactive"';
			html+= ' AlternateText="' + myimgmap.escapeHTML(area.aalt) + '"' +
				' Target="' + myimgmap.escapeHTML(area.atarget) + '" />\n';
		}
	}
	//only hot spots are allowed inside the control
	html+= '</asp:ImageMap>\n' + myimgmap.waterMark;
	return html;
}

/** BROWSERPLUS SECTION *******************************************************/

/*
myimgmap.loadScript("http://bp.yahooapis.com/2.1.6/browserplus-min.js");
window.setTimeout(bp_init, 2000);

function bp_init() {
	if (!myimgmap.loadedScripts["http://bp.yahooapis.com/2.1.6/browserplus-min.js"]) return;
	BrowserPlus.init(function(res) {
	  if (res.success) {  
	   BrowserPlus.require({  
	      services: [
		  	{service: 'DragAndDrop'},
		  	{service: "ImageAlter"}
			]},  
	      function(res) {
	        if (res.success) {
	          var dnd = BrowserPlus.DragAndDrop;
	          dnd.AddDropTarget(
	            {id: "pic_container"},
	            function(res) {
	            	document.getElementById("pic_container").innerHTML = '<em>Drag and drop an image here to start editing, or select source above.</em>';
	              dnd.AttachCallbacks({
	                id: "pic_container",
	                drop: bp_dropped
	              },
	              function(){});
	              
	          });
	        } else {
	          //alert("Error Loading Browserplus Services: " + res.error);
	        }
	      });
	  } else {
	    //alert("Failed to initialize BrowserPlus: " + res.error);
	  }
	});
}

function bp_dropped(arg) {  
	bp_renderImage(arg[0]);
}  


function bp_renderImage(img) {
	var params = {};
	params.file = img;
	BrowserPlus.ImageAlter.Alter(params,
		function (result) {
			if (result.success) {
				//remove em element first
				var ems = document.getElementById('pic_container').getElementsByTagName('em');
				if (ems[0]) {
					document.getElementById('pic_container').removeChild(ems[0]);
				}
				myimgmap.loadImage(result.value.url);
			}
	});
}
*/
