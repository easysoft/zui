section: basic
id: file
description: 预编译文件和源码结构
icon: icon-sitemap
filter: wenjianmulujiegou wjmljg
---

# 文件目录结构

## 预编译的内容

下载预编译压缩包解压后将会得到以下目录结构：

```
dist/
├── css/
│   ├── zui.css
│   ├── zui.min.css
│   ├── zui.lite.css
│   ├── zui.lite.min.css
│   ├── zui-theme.css
│   └── zui-theme.min.css
├── js/
│   ├── zui.js
│   ├── zui.min.js
│   ├── zui.lite.js
│   └── zui.lite.min.js
├── fonts/
│   ├── zenicon.eot
│   ├── zenicon.svg
│   ├── zenicon.ttf
│   └── zenicon.woff
└── lib
```

css目录下提供了三种编译类型：‘zui’、‘zui.lite’、‘zui-theme’，其中‘zui.lite’为精简版样式（关于精简版请参考本文档后续章节），‘zui-theme’为zui的主题样式。每种编译类型均提供了压缩版本，对应的文件名为‘*.min.css’。js目录下提供对应的js文件。字体图标放在‘fonts’文件夹下。lib目录下存放一些可以独立使用的组件。

## 源码目录结构

可以随时从Github上下载ZUI的源码。不仅仅包含所有开发源码文件，而且包含完整的文档和示例。如果你需要定制的编译版本更应该下载源码。以下简要说明源码目录结构。

```
zui/
├── src/
│   ├── less/
│   ├── js/
│   └── fonts/
├── dist/                    编译好的 CSS、JavaScript、字体和独立组件
├── docs/
│   ├── part/                文档章节
│   └── examples/            可直接运行的示例
├── en/docs/                 英文文档和示例
├── assets/                  jQuery 等第三方资源
├── tools/builder/           Node 24 构建工具
├── gulpfile.js              Node 10.13 的 Gulp 3 任务
├── zui.json                 组件依赖与构建目标
└── index.html               文档首页
```
