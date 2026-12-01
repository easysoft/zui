'use strict';

// Exercise the two compiled page entries with a local ZenTao/jQuery/KindEditor host.
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

function checkPage(page, uid, ids) {
    var ready = [];
    var fields = {};
    var created = [];
    var hiddenInput;
    var submit = {
        length: 1,
        next: function (selector) {
            assert.strictEqual(selector, '#uid');
            return {remove: function () { hiddenInput = null; }};
        },
        after: function (html) { hiddenInput = html; }
    };

    function $(selector) {
        if (typeof selector === 'function') return ready.push(selector);
        if (selector === 'form :input[type=submit]') return submit;
        if (typeof selector !== 'string') return selector;
        if (!fields[selector]) {
            var data = {};
            var id = selector.slice(1) || undefined;
            fields[selector] = {
                attr: function (key, value) {
                    if (key === 'id') {
                        if (arguments.length > 1) id = value;
                        return id;
                    }
                },
                data: function (key, value) {
                    if (!key) return data;
                    if (arguments.length > 1) data[key] = value;
                    return data[key];
                },
                each: function (callback) { callback.call(this); return this; }
            };
        }
        return fields[selector];
    }
    $.fn = {};
    $.extend = Object.assign;
    $.zui = {uuid: function () { return 42; }};
    $.grep = function (values, predicate) { return values.filter(predicate); };
    $.isFunction = function (value) { return typeof value === 'function'; };
    $.each = function (values, callback) { values.forEach(function (v, i) { callback(i, v); }); };

    var editor = {
        create: function (selector, options) {
            if (selector === '#broken') throw new Error('host rejected this editor');
            created.push(selector);
            return {options: options};
        }
    };
    var host = {
        jQuery: $, KindEditor: editor, config: {onlybody: 'no'}, window: {},
        createLink: function (module, action, query) { return [module, action, query].join('/'); }
    };
    var bundle = path.join(__dirname, '../../template/dist', page, 'index.js');
    vm.runInNewContext(fs.readFileSync(bundle, 'utf8'), host, {filename: bundle});
    assert.strictEqual(created.length, 0);
    assert.strictEqual(typeof $.fn.kindeditor, 'function');
    ready[0]($);
    assert.deepStrictEqual(created, ids.map(function (id) { return '#' + id; }));
    assert(hiddenInput.includes('value=' + uid + '>'));
    ids.forEach(function (id) {
        var instance = host.window.editor[id];
        assert.strictEqual($('#' + id).data('keditor'), instance);
        assert.strictEqual(instance.options.uploadJson, 'file/ajaxUpload/uid=' + uid);
        assert.strictEqual(instance.options.pasteImage.postUrl, 'file/ajaxPasteImage/uid=' + uid);
        assert(instance.options.items.includes('table'));
    });
    assert.strictEqual(host.window.editor['#'], host.window.editor[ids[ids.length - 1]]);

    var extra = $('#extra');
    extra.data('tools', 'fullTools');
    assert.strictEqual($.fn.kindeditor.call(extra, {tools: 'bugTools'}), extra);
    assert(!extra.data('keditor').options.items.includes('table'));
    var anonymous = $('#');
    $.fn.kindeditor.call(anonymous);
    assert.strictEqual(anonymous.attr('id'), 'kindeditor-42');
    assert.strictEqual(created[created.length - 1], '#kindeditor-42');
    assert.strictEqual(anonymous.data('keditor'), host.window.editor['kindeditor-42']);

    var normalToolbar = host.window.editor[ids[0]].options.items;
    host.config.onlybody = 'yes';
    $.fn.kindeditor.call($('#dialog'));
    assert.deepStrictEqual(Array.from(host.window.editor.dialog.options.items),
        Array.from(normalToolbar).filter(function (tool) { return tool !== 'fullscreen'; }));
    assert(normalToolbar.includes('fullscreen'));
    host.config.onlybody = 'no';

    $.fn.kindeditor.call($('#broken'));
    assert.strictEqual(host.window.editor.broken, undefined);
}

checkPage('form', '5fa21fc96d0ae', ['desc']);
checkPage('detail', '5fa24ade36d6c', ['comment', 'lastComment']);
