---
category: guide/helpers
---

# 通用辅助方法

ZUI 源码工作区中的 `@zui/helpers` 提供一组与框架无关的纯函数、常量和通用类型，涵盖日期、字符串、对象和颜色处理。这些源码函数不依赖 DOM，在配置好 TypeScript 编译的工作区中可用于浏览器或 Node 环境。

页面已加载 ZUI 时，通过全局对象 `zui` 访问这些方法：

```js
zui.formatDate(Date.now(), 'yyyy-MM-dd hh:mm:ss.SSS');
zui.deepGet({tasks: [{estimate: 8}]}, 'tasks[0].estimate', 0);
```

## 方法分组

| 分组 | 说明 | 详细文档 |
| --- | --- | --- |
| 日期辅助方法 | 创建、计算、比较和格式化日期时间 | [查看](./date-helper.md) |
| 字符串辅助方法 | 格式化、转换、编码和字节单位处理 | [查看](./string-helper.md) |
| 对象辅助方法 | 按路径读取对象深层值和调用方法 | [查看](./object-helper.md) |
| 颜色辅助方法 | HEX/HSL 与 RGB 转换及对比色计算 | [查看](./color-helper.md) |

## 常用示例

```js
// 日期：格式化与相对日期判断
zui.formatDate('2026-09-24T09:30:00.005', 'yyyy-MM-dd hh:mm:ss.SSS'); // '2026-09-24 09:30:00.005'
zui.isSameWeek('2026-06-01', '2026-06-07');            // true（同一周，周一为周首）

// 字符串：字节单位与脱敏
zui.convertBytes('1.5MB');                              // 1572864
zui.convertString('12345678901', 'mask');              // '123****8901'

// 对象：按路径安全取值
zui.deepGet({tasks: [{estimate: 8}]}, 'tasks[0].estimate', 0); // 8

// 颜色：HSL 转 RGB（越界的 s/l 会夹取到 [0, 1]）
zui.hslToRgb(120, 1, 0.5);                              // [0, 255, 0]
```

## 源码工作区入口

以下入口用于 ZUI 源码工作区，需要解析 `@zui/*` 并编译 TypeScript，可按名导入所需方法：

```js
import {formatDate, convertBytes, deepGet, hslToRgb} from '@zui/helpers';
```

浏览器项目使用标准 npm 包时，从 `zui` 导入这些公开方法。聚合 `zui` 入口包含浏览器组件及 DOM 初始化逻辑；本库源码不依赖 DOM 的特性不代表聚合包可在无 DOM 的 Node 环境中直接加载。
