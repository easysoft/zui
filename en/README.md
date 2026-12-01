# ![ZUI](https://raw.githubusercontent.com/easysoft/zui/master/docs/img/zui-logo-48.png)

[![npm version](https://badge.fury.io/js/zui.svg)](https://badge.fury.io/js/zui)
[![Bower version](https://badge.fury.io/bo/zui.svg)](https://badge.fury.io/bo/zui)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/easysoft/zui/blob/master/LICENSE)

Language：[中文](https://github.com/easysoft/zui/blob/master/README.md) ｜ [English](https://github.com/easysoft/zui/blob/master/en/README.md)

An open source front-end customized solution based on Bootstrap and helps you quickly build modern multi-screen applications.

Learn more from the official website  https://openzui.com/en/

💎 &nbsp;Designed for mobile and based on Flex UI framework: [MZUI](https://openzui.com/m/)。

Official QQ group：**Group 2: 127535859**, Group 1: 384135104(Full)

## Characteristics

- Easy to use and quickly build beautiful modern Web application；
- Lightweight high performance, and only contains key features; High scalability to create your app faster;
- Responsive layouts include compatibility styles for older browsers. IE8 coverage for the build migration is static only. The standalone picker retains a `const` declaration that IE8 cannot parse.
- Complete solution with built-in third-party components to optimize features and fits for Web application development;
- Easy to be customized and multiple versions available. The major version contains most of the features, and extra content can be loaded on demand.

## Quick Start

Detailed instructions can be found here https://openzui.com/en/#basic/download.

### NPM

```
npm install zui@1
```

### Bower

```
bower install zui
```

### CDN

<a href="https://cdnjs.com/libraries/zui" target="_blank">cdnjs</a> is used to provide:

```html
<!-- ZUI Standard version compressed CSS files -->
<link rel="stylesheet" href="//cdnjs.cloudflare.com/ajax/libs/zui/1.10.0/css/zui.min.css">

<!-- ZUI Javascript depends on jQuery -->
<script src="//cdnjs.cloudflare.com/ajax/libs/zui/1.10.0/lib/jquery/jquery.js"></script>
<!-- ZUI Standard version compressed JavaScript file -->
<script src="//cdnjs.cloudflare.com/ajax/libs/zui/1.10.0/js/zui.min.js"></script>
```

Other CDN:

 - China <a href="http://www.bootcdn.cn/" target="_blank">BootCDN</a>

### Download

 - [v 1.10.0 Production package](https://github.com/easysoft/zui/releases/download/v1.10.0/zui-1.10.0-dist.zip)
 - [v 1.10.0 Source code](https://github.com/easysoft/zui/archive/v1.10.0.zip)

### Template

The background management template is located under `template/`, please refer to `template/README.md` for details.

### Build from source

Use Node.js 24 LTS in the root of the `zui1` checkout. The builder has its own npm dependencies and lockfile.

```sh
npm --prefix tools/builder ci
npm run build -- dist
```

Run `npm run build -- picker` to build the picker alone, or `npm run watch -- picker` while editing it. Existing `gulpfile.custom.js` tasks can still run with Node 10.13 and Gulp 3. See [Version and Customization](docs/part/basic-edition.md) for targets and configuration.

### Document

Please visit the official website directly https://openzui.com/en/ for the documentation.

Please visit https://easysoft.github.io/zui/ for documentation in development.

You can also deploy the documentation website yourself. After downloading the source code, use `http:` or `https:` to the root directory of the source code `index.html`.

To run the [mind map example](../docs/examples/mindmap.html), install the Node.js 24 builder dependencies as described above, then run `npm run build -- mindmap` to generate its standalone bundle.

To use the included documentation server, switch to Node 10.13 in the root of the checkout and run the following commands.

```sh
npm ci --ignore-scripts
npm start
```

Open `http://127.0.0.1:8088` in your browser.

## Project developed in ZUI

- [ZenTao ALM](https://www.zentao.pm)
- [ZSITE CMS](https://www.zsite.net)
- [ZDOO](https://www.zdoo.org)
- [Xuanxuan](https://xuanim.com)
