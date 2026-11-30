# 滚动条

## 边缘悬停滚动

将鼠标停在表格边缘，灰色渐变会逐渐显现，1 秒后开始滚动。越靠近边缘越快，停在角落可沿两轴滚动。到达尽头时，对应边缘的渐变会淡出。

```html:example
<div id="autoScrollExample"></div>
```

## JavaScript scrollbar

```html:example
<div id="scrollbarExample" class="flex w-96 max-w-full rounded border">
  <ol id="scrollbarContent" class="flex-auto h-80 overflow-y-auto pl-10 list-decimal leading-10"
      style="scrollbar-width: none; --scrollbar-size: 0px" tabindex="0" aria-label="组件目录">
    <li>按钮</li><li>按钮组</li><li>图标</li><li>头像</li>
    <li>面包屑</li><li>导航</li><li>菜单</li><li>标签页</li>
    <li>分页</li><li>树形菜单</li><li>列表</li><li>工具栏</li>
    <li>表单</li><li>选择和开关</li><li>搜索框</li><li>下拉选择器</li>
    <li>日历</li><li>文件选择器</li><li>进度条</li><li>消息框</li>
    <li>提示消息</li><li>下拉菜单</li><li>模态框</li><li>数据表格</li>
  </ol>
  <div id="scrollbarTrack" class="flex-none"></div>
</div>
```

```jsx
const list = document.getElementById('scrollbarContent');
const track = document.getElementById('scrollbarTrack');
const update = () => render(
    <Scrollbar style={{position: 'relative'}} wheelContainer={{current: track}}
        clientSize={list.clientHeight} scrollSize={list.scrollHeight} scrollPos={list.scrollTop}
        onScroll={position => {list.scrollTop = position;}} />,
    track);

list.scrollTop = 160;
list.addEventListener('scroll', update);
const resize = new ResizeObserver(update);
resize.observe(list);
update();
```

## CSS Scrollbar style

```html:example
<div style="width: 400px; height: 100px; overflow: scroll; white-space: nowrap">
  <p>Lorem ipsum dolor sit amet consectetur adipisicing elit. Veniam, accusamus.</p>
  <p>Explicabo asperiores recusandae qui? Aliquam similique eaque animi nemo? Fugiat.</p>
  <p>Pariatur sapiente laboriosam cumque itaque, id saepe commodi accusantium neque?</p>
  <p>Cupiditate eaque, doloribus magnam velit ipsum maiores voluptatum eveniet rem!</p>
  <p>Quidem eum, reiciendis iusto rem perspiciatis neque optio! Quae, sint!</p>
  <p>Maxime animi iure enim sint aperiam tempora non voluptatibus dolore.</p>
  <p>Suscipit cumque minus veritatis labore dolor corporis molestias. Rem, pariatur.</p>
  <p>Commodi omnis minus quo totam, ab aspernatur sequi vero cum?</p>
  <p>Repellendus rerum tempora eos praesentium at placeat, quas quibusdam sunt?</p>
  <p>Molestiae saepe deleniti voluptas excepturi nostrum. Consequatur eius non voluptates!</p>
</div>
```

## CSS Scrollbar thin size

```html:example
<div class="scrollbar-thin" style="width: 400px; height: 100px; overflow: scroll; white-space: nowrap">
  <p>Lorem ipsum dolor sit amet consectetur adipisicing elit. Veniam, accusamus.</p>
  <p>Explicabo asperiores recusandae qui? Aliquam similique eaque animi nemo? Fugiat.</p>
  <p>Pariatur sapiente laboriosam cumque itaque, id saepe commodi accusantium neque?</p>
  <p>Cupiditate eaque, doloribus magnam velit ipsum maiores voluptatum eveniet rem!</p>
  <p>Quidem eum, reiciendis iusto rem perspiciatis neque optio! Quae, sint!</p>
  <p>Maxime animi iure enim sint aperiam tempora non voluptatibus dolore.</p>
  <p>Suscipit cumque minus veritatis labore dolor corporis molestias. Rem, pariatur.</p>
  <p>Commodi omnis minus quo totam, ab aspernatur sequi vero cum?</p>
  <p>Repellendus rerum tempora eos praesentium at placeat, quas quibusdam sunt?</p>
  <p>Molestiae saepe deleniti voluptas excepturi nostrum. Consequatur eius non voluptates!</p>
</div>
```

## CSS scrollbar hover effection

```html:example
<div class="scrollbar-hover" style="width: 400px; height: 100px; overflow: scroll; white-space: nowrap">
  <p>Lorem ipsum dolor sit amet consectetur adipisicing elit. Veniam, accusamus.</p>
  <p>Explicabo asperiores recusandae qui? Aliquam similique eaque animi nemo? Fugiat.</p>
  <p>Pariatur sapiente laboriosam cumque itaque, id saepe commodi accusantium neque?</p>
  <p>Cupiditate eaque, doloribus magnam velit ipsum maiores voluptatum eveniet rem!</p>
  <p>Quidem eum, reiciendis iusto rem perspiciatis neque optio! Quae, sint!</p>
  <p>Maxime animi iure enim sint aperiam tempora non voluptatibus dolore.</p>
  <p>Suscipit cumque minus veritatis labore dolor corporis molestias. Rem, pariatur.</p>
  <p>Commodi omnis minus quo totam, ab aspernatur sequi vero cum?</p>
  <p>Repellendus rerum tempora eos praesentium at placeat, quas quibusdam sunt?</p>
  <p>Molestiae saepe deleniti voluptas excepturi nostrum. Consequatur eius non voluptates!</p>
</div>
```

## CSS scrollbar with overflow=overlay

```html:example
<div style="overflow: overlay; width: 400px; height: 100px; white-space: nowrap">
  <p>Lorem ipsum dolor sit amet consectetur adipisicing elit. Veniam, accusamus.</p>
  <p>Explicabo asperiores recusandae qui? Aliquam similique eaque animi nemo? Fugiat.</p>
  <p>Pariatur sapiente laboriosam cumque itaque, id saepe commodi accusantium neque?</p>
  <p>Cupiditate eaque, doloribus magnam velit ipsum maiores voluptatum eveniet rem!</p>
  <p>Quidem eum, reiciendis iusto rem perspiciatis neque optio! Quae, sint!</p>
  <p>Maxime animi iure enim sint aperiam tempora non voluptatibus dolore.</p>
  <p>Suscipit cumque minus veritatis labore dolor corporis molestias. Rem, pariatur.</p>
  <p>Commodi omnis minus quo totam, ab aspernatur sequi vero cum?</p>
  <p>Repellendus rerum tempora eos praesentium at placeat, quas quibusdam sunt?</p>
  <p>Molestiae saepe deleniti voluptas excepturi nostrum. Consequatur eius non voluptates!</p>
</div>
```
