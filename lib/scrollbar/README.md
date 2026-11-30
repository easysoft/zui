# 滚动条

## 边缘悬停滚动

将鼠标停在表格边缘，灰色渐变会逐渐显现，1 秒后开始滚动。越靠近边缘越快，停在角落可沿两轴滚动。到达尽头时，对应边缘的渐变会淡出。

```html:example
<div id="autoScrollExample"></div>
```

## JavaScript scrollbar

```html:example
<div id="scrollbarExample"></div>
```

```js
render(<Scrollbar clientSize={320} scrollSize={960} defaultScrollPos={160} />, document.querySelector('#scrollbarExample'));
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
