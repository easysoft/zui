# 滚动条

> 本参考描述 ZUI 3.1.0 源码快照，未经目标发布包验证。本技能内置运行版本为 3.0.0；即使版本号相同，也不能据此推定 API 一致。 workspace 示例需要源码工作区，不能直接推定 npm 或浏览器构建具有同名能力。

> [版本与来源清单](../../manifest.json)；在线源码引用随 main 分支更新，跨库使用参考可离线读取。

## meta

```json
{"schemaVersion":1,"library":"scrollbar","summary":"提供边缘悬停自动滚动容器、Preact 虚拟滚动条和原生滚动条样式。","keywords":["滚动条","边缘悬停","自动滚动","scrollbar","Scrollbar","AutoScrollContainer"]}
```

## overview

`AutoScrollContainer` 隐藏原生滚动条，鼠标悬停在边缘时直接移动容器内容。可用原生 JS 增强已有元素，也可用 Preact 包住子节点。

主入口和 /react 的 Scrollbar 都是 Preact 类，没有 vanilla wrapper，不支持 `new Scrollbar(element,options)`。必须提供 scrollSize（内容总长度）和 clientSize（视口长度），单位像素；默认竖向、size=12px、minBarSize=3×size、defaultScrollPos=0、wheelSpeed=1。使用显式 type='vert' 可同时获得方向状态类。

scrollPos 存在时为受控：scroll/scrollOffset 只发 onScroll(newPos,type)，父组件必须回传新 scrollPos；省略时内部保存。位置会钳制到 0..maxScrollPos；无效数值按零，尺寸不为正时安全回退。scroll 与 scrollOffset 返回是否有位置变化。组件只发位置变化，不替使用方滚动实际内容。wheelContainer 字符串在 document 委托并按 closest 匹配，ref 直接绑定其元素；仅挂载时绑定，卸载解除 document/mouse/wheel 监听并取消 RAF。

## setup

环境：`workspace`。需要 ZUI 源码工作区的 TypeScript、`@zui/*` 别名和 Vite/PostCSS 配置；涉及 JSX 时使用 Preact，不能使用 React 或 hooks。页面需要 DOM 和基础主题，示例统一先导入 `@zui/base` 与 `@zui/utilities`。

主入口提供原生 `AutoScrollContainer` 构造器、Preact `Scrollbar` 和类型。[主入口](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/main.ts>)

Preact 入口 [`@zui/scrollbar/react`](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/main-react.ts>)，其历史 `/react` 命名不表示 React 支持。为完整包含本库及依赖样式，JSX 示例同时导入主入口。

标准 npm 入口按目标包实际 `zui` / `zui/css` 导出核实，不能推导 `zui/scrollbar` 子路径。普通浏览器脚本只在构建包含该库时使用 `zui` 全局成员；本页示例不声称已发布版本与源码一致。

## vanilla

### vanilla-auto-scroll-container

```json
{"name":"AutoScrollContainer","summary":"给已有滚动容器添加边缘悬停滚动，保留子节点和原生滚轮、触控及键盘操作。"}
```

在源码工作区从 `@zui/scrollbar` 导入。为宿主设置可视宽度或高度。内容溢出时，鼠标在对应边缘停满 1 秒后平滑起步，越靠外缘越快。移回中间立即停止。角落可以同时沿两轴滚动，一轴到头后另一轴继续。鼠标换到对侧会重新等待，同一侧内移动保留计时。

默认在鼠标进入触发区后显示提示。等待期间，可滚动的边缘逐渐显现一层半透明灰色，沿 `edgeSize` 向内渐变至透明。滚动时提示保持可见，移开鼠标或到达该方向的尽头后淡出。角落的两个提示独立显示和消退。

设置 `alwaysShowHints: true` 可在鼠标移开时继续显示有内容可滚动的边缘。滚轮、触控或键盘滚动到尽头后，对应方向的提示会淡出。此模式也可与 `speed: 0` 配合使用，只提示手动滚动。

```ts
import {AutoScrollContainer} from '@zui/scrollbar';

const panel = document.createElement('div');
panel.style.height = '120px';
const list = document.createElement('ol');
for (let i = 1; i <= 40; i++) {
    list.appendChild(document.createElement('li')).textContent = `条目 ${i}`;
}
panel.append(list);
document.body.append(panel);
const scroller = new AutoScrollContainer(panel, {direction: 'vert', alwaysShowHints: true});
scroller.setOptions({edgeSize: '20%', speed: 1.5});
// 页面卸载时调用 scroller.destroy()。
```

`setOptions(options)` 更新传入的选项，`destroy()` 解除监听和计时，保留宿主及内容。宿主默认可聚焦，显式 `tabindex` 优先。[原生实现](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/vanilla/auto-scroll-container.ts>)

## preact

### preact-auto-scroll-container

```json
{"name":"AutoScrollContainer","summary":"在 JSX 中包住任意子节点，将悬停滚动应用于根 div。"}
```

源码工作区通过 `@zui/scrollbar/react` 导入。与原生入口共享所有选项。根 `div` 接收 `children`、`className`、`style`、ARIA 属性和 DOM 事件，组件在卸载时销毁原生实例。

```tsx
import {render} from 'preact';
import {AutoScrollContainer} from '@zui/scrollbar/react';

const host = document.createElement('div');
document.body.append(host);
render(<AutoScrollContainer direction="horz" edgeSize="15%" alwaysShowHints style={{width: 280}}>
    <div style={{width: 900}}>一条横向内容</div>
</AutoScrollContainer>, host);
// 页面卸载时调用 render(null, host)。
```

来源：[Preact 组件](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/component/auto-scroll-container.tsx>)。

### preact-scrollbar

```json
{"name":"Scrollbar","summary":"渲染 Scrollbar Preact 视图。"}
```

从 `@zui/scrollbar/react` 导入 `Scrollbar`，ref 指向 Preact 类实例。[ScrollbarProps](#types-scrollbar-props)

| 成员 | 签名与返回值 |
| --- | --- |
| `scrollPos` | `(): number` |
| `controlled` | `(): boolean` |
| `trackSize` | `(): number` |
| `contentSize` | `(): number` |
| `maxScrollPos` | `(): number` |
| `barSize` | `(): number` |
| `barTravel` | `(): number` |
| `scroll` | `(scrollPos: number): boolean` |
| `scrollOffset` | `(offset: number): boolean` |

环境：`workspace`，需 Preact JSX 编译；挂载前导入样式，所属页面卸载时调用返回的清理函数。

```tsx
import {h, render} from 'preact';
import '@zui/base';
import '@zui/utilities';
import '@zui/scrollbar';
import {Scrollbar} from '@zui/scrollbar/react';

function mountExample() {
    const host = document.createElement('div');
    document.body.append(host);
    render(<Scrollbar type="vert" scrollSize={1000} clientSize={200} onScroll={position => console.log(position)} />, host);
    return () => {render(null, host); host.remove();};
}
const dispose = mountExample();
// 所属页面卸载时：dispose();
```

来源：[Scrollbar](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/component/scrollbar.tsx>)。

## web-components

无。公开入口未提供本库的自定义元素标签；Preact 注册或 `z-use-*` 自动初始化不等于 Web Components。

## css

### css-structure

```json
{"name": "结构与部件", "summary": "定义根节点和内部部件的样式。", "role": "js-component"}
```

选择器保留父子和同节点条件；生成部件由组件维护，不能仅添加类获得 JavaScript 行为。下表中标记“内部样式”的 token 仅说明 CSS 实现，不是额外公开类。

| 选择器或部件 | 功能/样式契约 |
| --- | --- |
| `[z-use-autoscrollcontainer]` | 实例管理的宿主，启用原生 `overflow: auto` 并隐藏两轴滚动条 |
| `.scrollbar` | 绝对定位；`transition-opacity`（内部样式）；opacity: var(--scrollbar-opacity)；background: var(--scrollbar-bg)；box-shadow: var(--scrollbar-shadow)；transition-duration: var(--scrollbar-duration) |
| `.scrollbar-hover .scrollbar` | 透明 |
| `.scrollbar-hover:hover .scrollbar` | opacity: var(--scrollbar-opacity) |
| `.scrollbar-bar` | 绝对定位；background: var(--scrollbar-bar-bg)；border-radius: var(--scrollbar-radius) |
| `.scrollbar-bar:hover` | background: var(--scrollbar-hover-bg) |

最小结构由前面的组件示例生成。[容器样式](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/style/auto-scroll-container.css>)、[虚拟滚动条样式](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/component/scrollbar.css>)、[变量](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/style/vars.css>)、[原生滚动条样式](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/style/scrollbar.css>)

### css-modifiers

```json
{"name": "状态与尺寸辅助类", "summary": "在指定组件节点和上下文中修改显示或交互外观。", "role": "helper"}
```

这些选择器要求已有本库根/部件结构。尺寸类可按选项配置；显示、加载、选择、只读等状态通常由 JS 组件维护，不应与实例状态分开修改。

| 条件选择器 | 效果 |
| --- | --- |
| `.scrollbar:hover, .scrollbar.is-dragging` | opacity: 1 |
| `.is-dragging > .scrollbar-bar` | background: var(--scrollbar-drag-bg) |
| `.is-horz > .scrollbar-bar` | 全高；`z-20`（内部样式） |
| `.is-vert> .scrollbar-bar` | 全宽；`z-20`（内部样式） |

使用环境和组件最小示例见前文，需已加载基础样式及本库样式。
### css-native-scrollbar

```json
{"name":"scrollbar-thin / scrollbar-hover / scrollbar-light","summary":"调整原生滚动条细度、悬停显示和配色。","role":"utility"}
```

这些类可加在原生滚动容器上：thin 厚度为变量的一半，Firefox 使用 scrollbar-width:thin；hover 平时隐藏，hover 时显示；light 用 canvas 色系透明度。`.scrollbar-hover .scrollbar` 也会控制后代自定义滚动条显示。

原生 `::-webkit-scrollbar`、`::-webkit-scrollbar-track` 和 `::-webkit-scrollbar-thumb` 统一使用 `--scrollbar-radius` 控制圆角，可在滚动容器上覆盖该变量。

环境：`browser`，已加载 base、scrollbar、utilities CSS。

```html
<div class="overflow-auto h-16 scrollbar-thin scrollbar-hover"><div class="h-32">滚动内容</div></div>
```

## css-variables

### css-variables-config

```json
{"name":"CSS 变量","summary":"配置本库主题、尺寸和状态外观。"}
```

下表按实际声明节点列出默认表达式。主题颜色、圆角等上游变量见 [base](../base/ai.md) 与 [utilities](../utilities/ai.md#css-variables)；在表中所列实际节点覆盖，避免祖先值被组件同名声明盖过。长度按 CSS 单位、颜色按 CSS 颜色/渐变，opacity 为 0–1，duration/delay 为时间。

| 变量 | 默认表达式 | 含义及取值 | 声明位置 | 推荐覆盖节点 |
| --- | --- | --- | --- | --- |
| `--scrollbar-size` | `10px` | 尺寸/间距长度 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-opacity` | `.6` | 透明度数值 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-bg` | `rgba(var(--color-inverse-rgb), .15)` | 背景色或渐变 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-inset` | `inset 0 0 0 1px rgba(var(--color-inverse-rgb), .05)` | CSS 配置值 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-bar-bg` | `rgba(var(--color-inverse-rgb), .3)` | 背景色或渐变 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-hover-bg` | `rgba(var(--color-inverse-rgb), .4)` | 背景色或渐变 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-drag-bg` | `rgba(var(--color-inverse-rgb), .5)` | 背景色或渐变 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-radius` | `var(--radius)` | 圆角长度 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-duration` | `.7s` | 动画/过渡时间 | `:root, .scrollbar` | `:root, .scrollbar` 的实际匹配元素 |
| `--scrollbar-bg` | `rgba(var(--color-canvas-rgb), .05)` | 背景色或渐变 | `.scrollbar-light` | `.scrollbar-light` 的实际匹配元素 |
| `--scrollbar-inset` | `inset 0 0 0 1px rgba(var(--color-canvas-rgb), .05)` | CSS 配置值 | `.scrollbar-light` | `.scrollbar-light` 的实际匹配元素 |
| `--scrollbar-bar-bg` | `rgba(var(--color-canvas-rgb), .15)` | 背景色或渐变 | `.scrollbar-light` | `.scrollbar-light` 的实际匹配元素 |
| `--scrollbar-hover-bg` | `rgba(var(--color-canvas-rgb), .3)` | 背景色或渐变 | `.scrollbar-light` | `.scrollbar-light` 的实际匹配元素 |
| `--scrollbar-drag-bg` | `rgba(var(--color-canvas-rgb), .4)` | 背景色或渐变 | `.scrollbar-light` | `.scrollbar-light` 的实际匹配元素 |

`--scrollbar-shadow` 被原生 track 消费，但本库未声明默认值；可在滚动元素上设置合法 box-shadow。`--scrollbar-inset` 虽有声明，不能推断等价于 shadow；`--scrollbar-size` 的 CSS 默认 10px 与 Preact size 默认 12px 是不同入口。

## javascript

无。

## types

下列声明保留字段可选标记、完整参数/回调和联合类型；它们是 API 参考，不是可以单独粘贴执行的模块。跨库类型如 HElementProps、CustomContentType、MenuOptions 等分别遵循 [core](../core/ai.md#types)、[menu](../menu/ai.md#types)、[list](../list/ai.md#types)、[toolbar](../toolbar/ai.md#types) 的定义；DateLike 来自 [helpers](../helpers/ai.md#types)。未列默认值的可选项默认未设置，运行时明确默认值见对应组件条目与 overview。

### types-auto-scroll-container-options

```json
{"name":"AutoScrollContainerOptions / AutoScrollContainerProps","summary":"配置边缘范围、滚动速度、方向和渐变是否常显，Preact Props 额外接受根 div 属性。"}
```

两个入口都导出这两个类型。`AutoScrollContainerProps` 包含 `AutoScrollContainerOptions` 和 Preact `div` 的 HTML 属性。

| 选项 | 类型和默认值 | 行为 |
| --- | --- | --- |
| `edgeSize` | 数字或带 `px`、`%` 的长度，默认 `'40px'` | 数字按像素。百分比按各轴的可视尺寸计算，每侧最多占一半。 |
| `speed` | `number`，默认 `1` | `2` 为两倍速，`0` 暂停悬停滚动。默认最外沿每轴 480px/s，约 360ms 达到目标速度的 95%。 |
| `direction` | `'vert'`、`'horz'` 或 `'all'`，默认 `'all'` | 控制悬停滚动和渐变提示的轴。滚轮、触控和聚焦后的键盘滚动仍由浏览器处理。 |
| `alwaysShowHints` | `boolean`，默认 `false` | 开启后，在可继续滚动的边缘常显渐变。自动滚动仍需鼠标在边缘停满 1 秒。 |

来源：[选项](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/vanilla/auto-scroll-container.ts>)、[Preact Props](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/component/auto-scroll-container.tsx>)。

### types-on-scroll-listener

```json
{"name":"OnScrollListener","summary":"定义 OnScrollListener 的字段、参数或取值范围。"}
```

通过 主入口 使用 `import type` 导入。

```ts
export type OnScrollListener = (scrollPos: number, type: 'vert' | 'horz') => void;
```

来源：[OnScrollListener](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/component/scrollbar.tsx>)。

### types-scrollbar-props

```json
{"name":"ScrollbarProps","summary":"定义 ScrollbarProps 的字段、参数或取值范围。"}
```

通过 主入口 使用 `import type` 导入。

```ts
export interface ScrollbarProps {
    scrollSize: number;
    clientSize: number;
    type?: 'vert' | 'horz';
    defaultScrollPos?: number;
    minBarSize?: number;
    scrollPos?: number;
    size?: number;
    className?: ClassNameLike;
    onScroll?: OnScrollListener;
    left?: number;
    top?: number;
    right?: number;
    bottom?: number;
    style?: JSX.CSSProperties;
    wheelContainer?: string | RefObject<HTMLElement>;
    wheelSpeed?: number;
}
```

来源：[ScrollbarProps](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/component/scrollbar.tsx>)。

### types-scrollbar-state

```json
{"name":"ScrollbarState","summary":"定义 ScrollbarState 的字段、参数或取值范围。"}
```

通过 主入口 使用 `import type` 导入。

```ts
export interface ScrollbarState {
    scrollPos: number;
    dragStart: {x: number; y: number; offset: number} | false;
}
```

来源：[ScrollbarState](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/component/scrollbar.tsx>)。

## recipes

常规集成使用前面的最小示例。vanilla 更新选项前保留实例，页面卸载时 destroy；Preact 切换 Props 更新，卸载用 `render(null, host)`。由 Preact 生成的 DOM、弹层和状态类不应同时由外部代码维护。

## constraints

主入口和 /react 的 Scrollbar 都是 Preact 类，没有 vanilla wrapper，不支持 `new Scrollbar(element,options)`。必须提供 scrollSize（内容总长度）和 clientSize（视口长度），单位像素；默认竖向、size=12px、minBarSize=3×size、defaultScrollPos=0、wheelSpeed=1。使用显式 type='vert' 可同时获得方向状态类。

scrollPos 存在时为受控：scroll/scrollOffset 只发 onScroll(newPos,type)，父组件必须回传新 scrollPos；省略时内部保存。位置会钳制到 0..maxScrollPos；无效数值按零，尺寸不为正时安全回退。scroll 与 scrollOffset 返回是否有位置变化。组件只发位置变化，不替使用方滚动实际内容。wheelContainer 字符串在 document 委托并按 closest 匹配，ref 直接绑定其元素；仅挂载时绑定，卸载解除 document/mouse/wheel 监听并取消 RAF。

本页依据当前源码入口、类型和实际默认分支整理；结构检查不代表浏览器交互验收。不要推断未公开的深层入口、未导出的类型或未注册的自定义元素。

## references

- [包元信息](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/package.json>)
- [主入口](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/main.ts>)
- [Preact 入口](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/src/main-react.ts>)
- [正式文档](<https://github.com/easysoft/zui/blob/main/lib/scrollbar/docs/lib/components/index.md>)
- [组件生命周期](../core/ai.md#vanilla-component)
- [工作区与发布消费边界](<https://github.com/easysoft/zui/blob/main/.agents/skills/zui-standards/references/consumption.md>)
