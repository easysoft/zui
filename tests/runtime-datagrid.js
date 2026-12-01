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

var requests = [];
var loaded = [];
var messages = [];
var indicators = [];
var page = 1;
var remote = createGrid({cache: 2, loader: function(params, finish) {
    requests.push(finish);
}});
remote.getFilterParams = function() { return {page: page, recPerPage: 1}; };
remote.$ = {callComEvent: function(grid, name, result) { loaded.push(result); }};
remote.renderLoading = function(value) { indicators.push(value); };
remote.showMessage = function(message) { messages.push(message); };

remote.loadData();
requests[0]({data: ['page one']});
page = 2;
remote.loadData();
page = 1;
remote.loadData();
assert.strictEqual(indicators[indicators.length - 1], false);
requests[1](false, 'stale error');
assert.deepStrictEqual(messages, []);
assert.deepStrictEqual(loaded, [['page one'], ['page one']]);

page = 2;
remote.loadData();
page = 3;
remote.loadData();
requests[2]({data: ['stale page two']});
assert.strictEqual(indicators[indicators.length - 1], true);
requests[3]({data: ['page three']});
assert.deepStrictEqual(remote.getData(), ['page three']);
assert.strictEqual(loaded.length, 3);
assert.strictEqual(indicators[indicators.length - 1], false);

page = 4;
remote.loadData();
page = 5;
requests[4]({data: ['stale before delayed render']});
assert.deepStrictEqual(remote.getData(), ['page three']);
assert.strictEqual(indicators[indicators.length - 1], false);
assert.strictEqual(loaded.length, 3);

remote.loadData();
remote.setDataSource({getByIndex: function() { return 'new source'; }});
assert.strictEqual(indicators[indicators.length - 1], false);
requests[5]({data: ['abandoned source']});
assert.strictEqual(remote.getData(), undefined);
assert.strictEqual(loaded.length, 3);

var navigation = createGrid({});
var renderedPages = [];
navigation.setPager = function(page) { this.page = page; return this; };
navigation.render = function() { renderedPages.push(this.page); return this; };
assert.strictEqual(navigation.gotoPage(2), navigation);
assert.strictEqual(navigation.goToPage(3), navigation);
assert.deepStrictEqual(renderedPages, [2, 3]);
