'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var $ = function() {};
$.fn = {};
$.extend = Object.assign;
$.isPlainObject = function(value) { return value && typeof value === 'object'; };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/js/datagrid.js'), 'utf8'), {
    jQuery: $, navigator: {userAgent: ''}
});

function createGrid(source) {
    var grid = Object.create($.fn.datagrid.Constructor.prototype);
    grid.layout = {};
    grid.setPager = function(pager) { this.pager = pager; };
    grid.setDataSource(source);
    return grid;
}

var grid = createGrid({cache: true, cacheSize: 2});
grid.resetData('a', ['a1'], {page: 1});
grid.resetData('a', ['a2'], {page: 1});
assert.strictEqual(grid.dataSource.cache.length, 1);
grid.resetData('b', ['b'], {page: 2});
assert.deepStrictEqual(grid.getData('a'), ['a2']);
assert.strictEqual(grid.pager.page, 1);
grid.resetData('c', ['c'], {page: 3});
assert.strictEqual(grid.getData('a'), null);
assert.deepStrictEqual(grid.getData('b'), ['b']);
assert.strictEqual(grid.pager.page, 2);

function cacheLength(options) {
    var grid = createGrid(options);
    grid.resetData('a', []);
    grid.resetData('b', []);
    assert.deepStrictEqual(grid.getData(), []);
    return grid.dataSource.cache.length;
}

assert.strictEqual(cacheLength({}), 1);
assert.strictEqual(cacheLength({cacheSize: 2}), 2);
assert.strictEqual(cacheLength({cache: 1, cacheSize: 2}), 1);
assert.strictEqual(cacheLength({cache: 0}), 0);
assert.strictEqual(cacheLength({cache: -1}), 0);
assert.strictEqual(createGrid({cache: false}).dataSource.cache, false);
