# 开关

## 普通示例

<example>
  <div class="row">
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch">
          <input type="checkbox" id="nightMode">
          <label for="nightMode">夜间模式</label>
        </div>
      </div>
    </div>
  </div>
</example>

```html
<div class="switch">
  <input type="checkbox" id="nightMode">
  <label for="nightMode">夜间模式</label>
</div>
```

## 对齐

使用 `.text-left` 或 `.text-right` 来更改文字对齐方向。

<example>
  <div class="row">
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch text-left">
          <input type="checkbox" id="nightModeLeft">
          <label for="nightModeLeft">夜间模式</label>
        </div>
      </div>
    </div>
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch text-right">
          <input type="checkbox" id="nightModeRight">
          <label for="nightModeRight">夜间模式</label>
        </div>
      </div>
    </div>
  </div>
</example>

```html
<div class="switch text-left">
  <input type="checkbox" id="nightModeLeft">
  <label for="nightModeLeft">夜间模式</label>
</div>
```

```html
<div class="switch text-right">
  <input type="checkbox" id="nightModeRight">
  <label for="nightModeRight">夜间模式</label>
</div>
```

## 内联样式

使用 `.switch-inline` 让 `.switch` 作为 `inline-block` 展示。

<example>
  <div class="switch switch-inline hl-warning">
    <input type="checkbox" id="nightModeInline">
    <label for="nightModeInline">夜间模式</label>
  </div>
</example>

```html
<div class="switch switch-inline">
  <input type="checkbox" id="nightModeInline">
  <label for="nightModeInline">夜间模式</label>
</div>
```

## 禁用

给输入框添加 `disabled` 属性即可同时禁用鼠标和键盘操作。下面分别展示锁定在开启和关闭状态的开关。

<example>
  <div class="row">
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch disabled">
          <input type="checkbox" id="nightModeLockedOn" checked disabled>
          <label for="nightModeLockedOn">夜间模式</label>
        </div>
      </div>
    </div>
    <div class="col-sm-4">
      <div style="border: 1px solid #ddd; padding: 10px">
        <div class="switch">
          <input type="checkbox" id="nightModeLockedOff" disabled>
          <label for="nightModeLockedOff">夜间模式</label>
        </div>
      </div>
    </div>
  </div>
</example>

```html
<div class="switch disabled">
  <input type="checkbox" id="nightModeLockedOn" checked disabled>
  <label for="nightModeLockedOn">夜间模式</label>
</div>
```

```html
<div class="switch">
  <input type="checkbox" id="nightModeLockedOff" disabled>
  <label for="nightModeLockedOff">夜间模式</label>
</div>
```
