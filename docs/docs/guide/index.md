# 指引

从接入 ZUI 到定制界面，按下面的路径开始；查找具体组件时，可以直接进入[组件总览](/lib/components/)或 [CSS 工具类](/utilities/)。

## 第一次使用

1. 阅读[介绍](/guide/start/intro.html)，了解 ZUI 的组成与适用方式。
2. 按[快速上手](/guide/start/)加载资源，运行第一个组件。
3. 对照[兼容性](/guide/start/compatibility.html)，确认项目的浏览器要求。

需要了解实例更新、销毁和自定义组件时，再阅读[教程](/guide/start/tutorial.html)。

## 组件使用与框架集成

只用 CSS 组件时，在应用中引入 ZUI 样式即可使用对应的 HTML 类名。下拉选择器等 JS 组件还需要随框架创建、更新和销毁实例。

| 需求 | 阅读入口 |
| --- | --- |
| 使用 CSS 类组织界面 | [CSS 组件](/guide/usage/core/css-component.html) |
| 在普通网页中创建、更新组件 | [组件实例与生命周期](/guide/usage/core/component.html)、[便捷组件声明](/guide/usage/core/zui-create.html) |
| 通过 HTML 声明事件和组件调用 | [便捷事件绑定](/guide/usage/core/zui-on.html)、[全局触发调用](/guide/usage/core/zui-toggle.html) |
| 在框架中绑定组件值、更新与销毁实例 | [Vue](/guide/integration/core/use-zui-in-vue.html) · [React](/guide/integration/core/use-zui-in-react.html) · [Angular](/guide/integration/core/use-zui-in-angular.html) · [Svelte](/guide/integration/core/use-zui-in-svelte.html) |

## 全局配置

通过统一配置调整界面风格：

- [颜色](/guide/config/base/color.html)、[字体](/guide/config/base/font.html)
- [间距](/guide/config/base/spacing.html)、[圆角](/guide/config/base/rounded.html)、[阴影](/guide/config/base/shadow.html)
- [屏幕断点](/guide/config/base/screens.html)

## 定制与扩展

- [JSON UI](/guide/customize/json-ui/)：通过配置组装界面。
- [Web Component 使用与开发](/guide/customize/core/web-component.html)：将应用组件封装为自定义 HTML 元素。
- [Preact 组件与原生包装层](/guide/customize/core/react.html)：开发 ZUI 内部组件。
- [开发调试](/guide/customize/dev.html)：运行源码开发环境。
- [自定义构建](/guide/customize/build.html)：按项目需要选择输出内容。
- [扩展库](/guide/customize/exts-lib.html)：接入外部扩展。

## JS 工具

- [Cash（jQuery）扩展](/guide/helpers/core/cash.html)：操作 DOM、调用组件及使用扩展方法。
- [远程查询](/guide/helpers/core/query.html)：管理请求、缓存和数据更新。
- [通用辅助方法](/guide/helpers/helpers/)：查找日期、字符串、对象等常用工具。

## 关于

- [发布日志](/guide/about/changelog.html)：查看各版本的变更和升级注意事项。
- [第三方依赖](/guide/about/dependencies.html)：查看依赖及许可证。
