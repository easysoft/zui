'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var $ = {fn: {}, zui: {uuid: function() { return 'root'; }}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/js/mindmap.js'), 'utf8'), {
    jQuery: $, window: {}, document: {}
});

function add(method, selected, parentID, cancel) {
    var map = Object.create($.fn.mindmap.Constructor.prototype);
    var nodes = {root: {id: 'root', type: 'root'}, branch: {id: 'branch', parent: 'root'}};
    var child = {id: 'new'};
    var trace = [];
    map.isActive = selected !== null;
    map.activedNode = {data: function() { return selected; }};
    map.getNodeData = function(id) { return nodes[id]; };
    map.createDefaultNodeData = function(parent) {
        assert.strictEqual(parent, nodes[parentID]);
        trace.push('create');
        return child;
    };
    map.callEvent = function(name, params) {
        assert.strictEqual(params.node, nodes[parentID]);
        assert.strictEqual(params.newNode, child);
        trace.push(name);
        return !cancel;
    };
    map.update = function(change) {
        assert.strictEqual(change.action, 'add');
        assert.strictEqual(change.data, nodes[parentID]);
        assert.strictEqual(change.newData, child);
        trace.push('update');
    };
    map.clearNodeStatus = function() { trace.push('clear'); };
    map.getNode = function(id) { return id; };
    map.activeNode = function(id) { assert.strictEqual(id, 'new'); trace.push('active'); };
    map.focusNode = function(id, selectAll) {
        assert.strictEqual(id, 'new');
        assert.strictEqual(selectAll, true);
        trace.push('focus');
    };
    map[method]();
    return trace;
}

var added = ['create', 'beforeAdd', 'update', 'clear', 'active', 'focus', 'afterAdd'];
assert.deepStrictEqual(add('addChildNode', 'branch', 'branch'), added);
assert.deepStrictEqual(add('addBrotherNode', 'branch', 'root'), added);
assert.deepStrictEqual(add('addBrotherNode', 'root', 'root'), added);
assert.deepStrictEqual(add('addChildNode', 'root', 'root', true), ['create', 'beforeAdd']);
assert.deepStrictEqual(add('addBrotherNode', null), []);
assert.deepStrictEqual(add('addChildNode', 'missing'), []);
