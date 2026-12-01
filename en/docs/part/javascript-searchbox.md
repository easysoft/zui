# Search box

Search box is  based on `.search-box` of [Input box](#component/inputcontrol) with enhanced JavaScript, including clear search button, delayed listening to text in the search box, etc.

## Example

### Quick Start

Call `$().searchBox()` in `<input>` to enable enhanced search box for a normal text box.

<div class="example">
  <div class="row">
    <div class="col-md-6">
      <input id="searchInputExample" aria-label="Search" type="search" class="form-control search-input search-example" placeholder="search for">
    </div>
  </div>
</div>

```html
<input id="searchInputExample" aria-label="Search" type="search" class="form-control search-input" placeholder="search for">
```

```js
$('#searchInputExample').searchBox({
    onSearchChange: function(searchKey, isEmpty) {
        console.log('Text change of a search box:', searchKey);
    }
});
```

### Input box components

Add `.search-box` class for `.input-control`, and add `.search-clear-btn` to get a trigger to clear the search box.

<div class="example">
  <div class="row">
    <div class="col-md-6">
      <div class="input-control search-box search-box-circle has-icon-left has-icon-right search-example" id="searchboxExample">
        <input id="inputSearchExample1" type="search" class="form-control search-input" placeholder="search">
        <label for="inputSearchExample1" class="input-control-icon-left search-icon"><i class="icon icon-search" aria-hidden="true"></i><span class="sr-only">Search</span></label>
        <button type="button" class="btn btn-link input-control-icon-right search-clear-btn" aria-label="Clear search"><i class="icon icon-remove" aria-hidden="true"></i></button>
      </div>
    </div>
  </div>
</div>

```html
<div class="input-control search-box search-box-circle has-icon-left has-icon-right" id="searchboxExample">
  <input id="inputSearchExample1" type="search" class="form-control search-input" placeholder="search">
  <label for="inputSearchExample1" class="input-control-icon-left search-icon"><i class="icon icon-search" aria-hidden="true"></i><span class="sr-only">Search</span></label>
  <button type="button" class="btn btn-link input-control-icon-right search-clear-btn" aria-label="Clear search"><i class="icon icon-remove" aria-hidden="true"></i></button>
</div>
```

```js
// Initialize the search box，And specify the search text change event callback function in the options，This will be notified when the search box text changes.。
$('#searchboxExample').searchBox({
    onSearchChange: function(searchKey, isEmpty) {
        console.log('Search box text change：', searchKey);
    }
});
```

### Filter documents with an input group

Search for “release” using the button or Enter to show matching documents. Submit an empty search to show the full list.

<div class="example">
  <form id="documentSearch">
    <label for="documentQuery">Search documents</label>
    <div class="input-group">
      <div class="input-control search-box">
        <input id="documentQuery" class="form-control search-input" type="search">
      </div>
      <span class="input-group-btn">
        <button class="btn btn-primary" type="submit">Search</button>
      </span>
    </div>
  </form>
  <ul id="documentResults">
    <li>Release notes</li>
    <li>Release checklist</li>
    <li>API reference</li>
  </ul>
  <p id="documentSearchEmpty" class="hidden" role="status">No matching documents.</p>
</div>

```html
<form id="documentSearch">
  <label for="documentQuery">Search documents</label>
  <div class="input-group">
    <div class="input-control search-box">
      <input id="documentQuery" class="form-control search-input" type="search">
    </div>
    <span class="input-group-btn">
      <button class="btn btn-primary" type="submit">Search</button>
    </span>
  </div>
</form>
<ul id="documentResults">
  <li>Release notes</li>
  <li>Release checklist</li>
  <li>API reference</li>
</ul>
<p id="documentSearchEmpty" class="hidden" role="status">No matching documents.</p>
```

```js
var $form = $('#documentSearch').searchBox();
$form.on('submit', function(event) {
    event.preventDefault();
    var query = $form.data('zui.searchBox').getSearch().toLowerCase();
    var matches = 0;
    $('#documentResults li').each(function() {
        var found = $(this).text().toLowerCase().indexOf(query) >= 0;
        $(this).toggle(found);
        if (found) matches++;
    });
    $('#documentSearchEmpty').toggleClass('hidden', matches > 0);
});
```

## Options

In addition `onSearchChange` which is used to set the callback function for event changes, you can set more options to customize the search box, including：

<table class="table table-bordered table-striped">
  <thead>
    <tr>
      <th style="width: 100px;">Option</th>
      <th style="width: 100px;">Name</th>
      <th style="width: 50px;">Default</th>
      <th>Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>inputSelector</code></td>
      <td> <code>input</code> selector for search boxes</td>
      <td><code>'input[type="search"],input[type="text"]'</code></td>
      <td>If multiple input elements in a search box, you might have to set one input that to be listened.</td>
    </tr>
    <tr>
      <td><code>listenEvent</code></td>
      <td>listen events for an input box</td>
      <td><code>'change input paste'</code></td>
      <td>If you don't want to be notified when users enter in the box, set it to <code>'change paste'</code>.</td>
    </tr>
    <tr>
      <td><code>changeDelay</code></td>
      <td>Listen event trigger delay(millisecond)</td>
      <td><code>500</code></td>
      <td>If set to <code>500</code>, <code>onSearchChange</code> is trigger only when no changes within 500 millisecond during the text of an input is changing.If set to <code>0</code>, trigger the event as soon as the text of the unput box changes.</td>
    </tr>
    <tr>
      <td><code>escToClear</code></td>
      <td>Whether enable <kbd>Esc</kbd> to clear the box</td>
      <td><code>false</code></td>
      <td>If set as <code>true</code>，press <kbd>Esc</kbd> to clear the text immediately.</td>
    </tr>
  </tbody>
</table>

## Methods

### `getSearch()`

Get the text in the search box.

```js
// Get the object of a search box.
var mySearchBox = $('#searchboxExample').data('zui.searchBox');

// Get the text in the search box.
var searchText = mySearchBox.getSearch();
```

### `setSearch(value)`

Set the text in the search box.

Parameters：

* `value`： set the text for the search box.

```js
// Get the object of a search box
var mySearchBox = $('#searchboxExample').data('zui.searchBox');

// Set the text in the search box as "search text"
mySearchBox.setSearch('search text');

// Clear search box
mySearchBox.setSearch('');
```

### `focus()`

Activate a search box.

```js
// Get the object of a search box.
var mySearchBox = $('#searchboxExample').data('zui.searchBox');

// Activate a search box.
mySearchBox.focus();
```

## Events

### `onSearchChange`

It is triggered when the text in the search box changes. Its callback function parameters include：

* `searchText`：texts in the search box；
* `isEmpty`：whether the search box contains anytext (Text is included in `""`)。

```js
// Set the event callback function when initiating
$('#searchBox').searchBox({
    onSearchChange: function(searchText, isEmpty) {
        // Deal with search box text changes
    }
});
```

```js
// use jquery $().on() to listen events
$('#searchBox').on('onSearchChange', function(event, searchText, isEmpty) {
    // Deal with search box text changes
});
```

### `onKeyDown`

It is triggered when the search box is activated and a button is clicked. Its callback function includes：

* `event`：jQuery event object.

Return `false` in the event callback function, and cancel the default button behavior. It is the same as calling `event.preventDefault()`.

```js
// Set the event callback function at when initiating
$('#searchBox').searchBox({
    onKeyDown: function(event) {
        // Deal with clicking Enter event
    }
})
```

```js
// use jquery $().on() to listen events
$('#searchBox').on('onKeyDown', function(e, event) {
    // Deal with clicking Enter events
});
```

### `onPressEnter`

When the search box is activated and <kbd>Enter</kbd> is clicked, it is triggered. Its callback function includes：

* `event`：jQuery Event object

```js
// Set the event callback function when initiating
$('#searchBox').searchBox({
    onPressEnter: function(event) {
        // Deal with clicking Enter event
    }
})
```

```js
// use jquery $().on() to listen events
$('#searchBox').on('onPressEnter', function(e, event) {
    // Deal with clicking Enter events
});
```

### `onFocus`

It is triggered when the search box is activated and gets focus. Its callback function includes：

* `event`：jQuery Event object

```js
// Set the event callback function when initiating
$('#searchBox').searchBox({
    onFocus: function(event) {
        // the search box to get the focus
    }
})
```

```js
// use jquery of $().on() Method listen event
$('#searchBox').on('onFocus', function(e, event) {
    // the search box to get the focus
});
```

### `onBlur`

It is triggered when the search box is activated and loses the focus. Its callback function includes：

* `event`：jQuery Event object。

```js
// Set the event callback function when initiating
$('#searchBox').searchBox({
    onBlur: function(event) {
        // the search box loses focus
    }
})
```

```js
// use jquery $().on() to listen events
$('#searchBox').on('onBlur', function(e, event) {
    // the search box loses focus
});
```

<script>
function afterPageLoad() {
    $('.search-example').searchBox({
        onSearchChange: function(searchKey) {
            console.log('Search:', searchKey);
        }
    });
    var $form = $('#documentSearch').searchBox();
    $form.on('submit', function(event) {
        event.preventDefault();
        var query = $form.data('zui.searchBox').getSearch().toLowerCase();
        var matches = 0;
        $('#documentResults li').each(function() {
            var found = $(this).text().toLowerCase().indexOf(query) >= 0;
            $(this).toggle(found);
            if (found) matches++;
        });
        $('#documentSearchEmpty').toggleClass('hidden', matches > 0);
    });
}
</script>
