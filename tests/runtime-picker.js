'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

// Load the plugin without firing jQuery's document-ready callback.
var $ = function() {};
$.fn = {};
$.zui = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/js/picker.js'), 'utf8'), {
    jQuery: $, window: {}, document: {}
});

function createPicker(history, multi) {
    var picker = Object.create($.Picker.prototype);
    picker.multi = multi;
    picker.options = {history: history, multiValueSplitter: ','};
    picker.history = [];
    picker.historyIndex = -1;
    picker.$ = picker.$formItem = {val: function(value) { this.value = value; }};
    picker.$search = {is: function() { return true; }};
    picker.triggerEvent = function() {};
    picker.renderOptionsList = function() {};
    picker.setValue = function() {
        // Exercise the value/form/event path independently of DOM rendering.
        var args = Array.prototype.slice.call(arguments);
        args[2] = true;
        return $.Picker.prototype.setValue.apply(this, args);
    };
    return picker;
}

function checkValue(picker, value) {
    assert.deepStrictEqual(picker.getValue(), value);
    assert.deepStrictEqual(picker.$formItem.value, value);
}

var picker = createPicker(3, true);
picker.setValue([]);
picker.setValue(['a']);
picker.setValue(['b']);
picker.undo();
checkValue(picker, ['a']);
picker.setValue(['a']);
picker.reselect();
checkValue(picker, ['b']);

picker.undo();
picker.setValue(['c']);
picker.reselect();
checkValue(picker, ['c']);
picker.undo();
checkValue(picker, ['a']);
picker.triggerEvent = function(name) { return name !== 'beforeChange'; };
picker.undo();
checkValue(picker, ['a']);
picker.triggerEvent = function() {};
picker.undo();
checkValue(picker, []);
picker.undo();
checkValue(picker, []);

picker.reselect();
picker.reselect();
var input = ['d'];
picker.setValue(input);
input.push('mutated');
picker.undo();
checkValue(picker, ['c']);
picker.reselect();
checkValue(picker, ['d']);
picker.getValue().push('mutated');
picker.undo();
picker.reselect();
checkValue(picker, ['d']);
picker.undo();
picker.undo();
picker.undo();
checkValue(picker, ['a']);

var single = createPicker(true, false);
single.setValue('a');
single.setValue('b');
single.undo();
checkValue(single, 'b');

var disabled = createPicker(false, true);
disabled.setValue(['a']);
disabled.setValue(['b']);
disabled.undo();
checkValue(disabled, ['b']);
