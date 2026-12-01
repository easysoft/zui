---
layout: home
markdownStyles: false
pageClass: zui-home-page
title: 回归 HTML，声明即界面
titleTemplate: 'ZUI 3 - :title'
description: 无需编译，无需搭建脚手架。引入 ZUI 的 CSS 和 JS，就能用 HTML 组合布局、表单与交互组件。
head:
  - - meta
    - property: og:title
      content: ZUI 3 · 回归 HTML，声明即界面
  - - meta
    - property: og:description
      content: 无需编译，无需搭建脚手架。引入 ZUI 的 CSS 和 JS，就能用 HTML 组合布局、表单与交互组件。
  - - meta
    - property: og:type
      content: website
  - - meta
    - name: twitter:card
      content: summary_large_image
  - - meta
    - name: twitter:title
      content: ZUI 3 · 回归 HTML，声明即界面
  - - meta
    - name: twitter:description
      content: 无需编译，无需搭建脚手架。引入 ZUI 的 CSS 和 JS，就能用 HTML 组合布局、表单与交互组件。
---

<script setup>
import HomeLanding from './.vitepress/theme/components/home-landing.vue';
import HomeDemoDeck from './.vitepress/theme/components/home-demo-deck.vue';
import HomeCode from './.vitepress/theme/components/home-code.vue';
</script>

<HomeLanding>
<template #demo>
<HomeDemoDeck>
<template #message>

<<< ./.vitepress/theme/home-demo-examples/message.html

</template>
<template #release-checklist>

<<< ./.vitepress/theme/home-demo-examples/release-checklist.html

</template>
<template #member-search>

<<< ./.vitepress/theme/home-demo-examples/member-search.html

</template>
<template #review-booking>

<<< ./.vitepress/theme/home-demo-examples/review-booking.html

</template>
</HomeDemoDeck>
</template>
<template #install-download>
<HomeCode label="下载构建">

```html
<link rel="stylesheet" href="./zui/zui.css">
<script src="./zui/zui.js"></script>

<nav id="nav"></nav>
<script>
  const nav = new zui.Nav('#nav', {
    type: 'pills',
    active: 'home',
    items: [
      {key: 'home', text: '首页'},
      {key: 'docs', text: '文档'},
      {key: 'blog', text: '博客'},
    ],
    onClickItem: ({item}) => nav.render({active: item.key}),
  });
</script>
```

</HomeCode>
</template>
<template #install-cdn>
<HomeCode label="CDN">

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/zui@3.1.0/dist/zui.css">
<script src="https://cdn.jsdelivr.net/npm/zui@3.1.0/dist/zui.js"></script>

<nav id="nav"></nav>
<script>
  const nav = new zui.Nav('#nav', {
    type: 'pills',
    active: 'home',
    items: [
      {key: 'home', text: '首页'},
      {key: 'docs', text: '文档'},
      {key: 'blog', text: '博客'},
    ],
    onClickItem: ({item}) => nav.render({active: item.key}),
  });
</script>
```

</HomeCode>
</template>
<template #install-npm>
<HomeCode label="npm 安装">

```sh
npm install zui@3.1.0
```

</HomeCode>
<HomeCode label="入口模块">

```js
import {Nav} from 'zui';
import 'zui/css';

const container = document.createElement('nav');
document.body.append(container);
const nav = new Nav(container, {
  type: 'pills',
  active: 'home',
  items: [
    {key: 'home', text: '首页'},
    {key: 'docs', text: '文档'},
    {key: 'blog', text: '博客'},
  ],
  onClickItem: ({item}) => nav.render({active: item.key}),
});
```

</HomeCode>
</template>
</HomeLanding>
