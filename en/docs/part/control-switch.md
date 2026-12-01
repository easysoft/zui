# Switch

## Examples

<example>
  <div class="row">
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch">
          <input type="checkbox" id="nightMode">
          <label for="nightMode">Night Mode</label>
        </div>
      </div>
    </div>
  </div>
</example>

```html
<div class="switch">
  <input type="checkbox" id="nightMode">
  <label for="nightMode">Night Mode</label>
</div>
```

## Align

`.text-left` and `.text-right` are used to define the alignment of texts.

<example>
  <div class="row">
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch text-left">
          <input type="checkbox" id="nightModeLeft">
          <label for="nightModeLeft">Night Mode</label>
        </div>
      </div>
    </div>
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch text-right">
          <input type="checkbox" id="nightModeRight">
          <label for="nightModeRight">Night Mode</label>
        </div>
      </div>
    </div>
  </div>
</example>

```html
<div class="switch text-left">
  <input type="checkbox" id="nightModeLeft">
  <label for="nightModeLeft">Night Mode</label>
</div>
```

```html
<div class="switch text-right">
  <input type="checkbox" id="nightModeRight">
  <label for="nightModeRight">Night Mode</label>
</div>
```

## Inline

`.switch-inline` enables `.switch` to display as `inline-block`.

<example>
  <div class="switch switch-inline hl-warning">
    <input type="checkbox" id="nightModeInline">
    <label for="nightModeInline">Night Mode</label>
  </div>
</example>

```html
<div class="switch switch-inline">
  <input type="checkbox" id="nightModeInline">
  <label for="nightModeInline">Night Mode</label>
</div>
```

## Disabled

Set `disabled` on the input to prevent both mouse and keyboard changes. The examples show switches locked on and off.

<example>
  <div class="row">
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch disabled">
          <input type="checkbox" id="nightModeLockedOn" checked disabled>
          <label for="nightModeLockedOn">Night Mode</label>
        </div>
      </div>
    </div>
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch">
          <input type="checkbox" id="nightModeLockedOff" disabled>
          <label for="nightModeLockedOff">Night Mode</label>
        </div>
      </div>
    </div>
  </div>
</example>

```html
<div class="switch disabled">
  <input type="checkbox" id="nightModeLockedOn" checked disabled>
  <label for="nightModeLockedOn">Night Mode</label>
</div>
```

```html
<div class="switch">
  <input type="checkbox" id="nightModeLockedOff" disabled>
  <label for="nightModeLockedOff">Night Mode</label>
</div>
```
