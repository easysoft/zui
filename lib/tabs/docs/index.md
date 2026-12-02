---
category: lib/navigation
---

# 标签页

## 使用方法

标签页一般配合导航使用，通过 `.nav` 来定义切换的触发器，通过 `.tab-content` 来定义切换的内容。标签页内容使用 `.tab-pane` 作为容器元素，所有供切换显示的 `.tab-pane` 放置在 `.tab-content` 容器元素内。

::: tip 提示
为确保在页面显示的时候标签页能够指示正确的标签和显示正确的内容，在初始状态需要为当前选中的导航项目 `li.nav-item > a` 元素添加 `.active` 类，并且为当前显示的标签页内容元素 `.tab-pane` 添加 `.active` 类。
:::

为导航上每个用于切换标签内容的链接添加 `href` 或 `data-target` 属性指向当前标签页内容 `.tab-pane` 的 `id` ，并添加 `data-toggle="tab"` 属性。

::: tabs

== 示例

<Example>
  <ul class="nav nav-tabs">
    <li class="nav-item"><a class="active" data-toggle="tab" href="#tabContent1">项目概览</a></li>
    <li class="nav-item"><a data-toggle="tab" href="#tabContent2">团队成员</a></li>
    <li class="nav-item"><a data-toggle="tab" href="#tabContent3">活动记录</a></li>
  </ul>
  <div class="tab-content p-4 leading-relaxed">
    <div class="tab-pane active" id="tabContent1">
      <h3 class="text-md mb-2">客服工作台 · 本周交付</h3>
      <ul class="col gap-1">
        <li>按负责人和状态筛选工单，找出待跟进的请求。</li>
        <li>在工单详情中预览客户上传的截图和 PDF。</li>
        <li>转交工单时，给新负责人发送站内通知。</li>
      </ul>
    </div>
    <div class="tab-pane" id="tabContent2">
      <dl class="col gap-2">
        <div class="row gap-3"><dt class="flex-none">林悦</dt><dd class="pl-0">产品设计，和客服组确认筛选条件与通知规则。</dd></div>
        <div class="row gap-3"><dt class="flex-none">陈晨</dt><dd class="pl-0">开发，负责工单查询和附件预览。</dd></div>
        <div class="row gap-3"><dt class="flex-none">王宁</dt><dd class="pl-0">测试，验证权限和消息送达情况。</dd></div>
      </dl>
    </div>
    <div class="tab-pane" id="tabContent3">
      <ol class="col gap-2 list-unstyled">
        <li><strong>周三</strong>，林悦与客服组完成需求评审，确定本次交付范围。</li>
        <li><strong>周四</strong>，陈晨提交测试版本，开放附件预览。</li>
        <li><strong>周五</strong>，王宁完成回归测试并提交验收报告。</li>
      </ol>
    </div>
  </div>
</Example>

== HTML

```html
<ul class="nav nav-tabs">
  <li class="nav-item"><a class="active" data-toggle="tab" href="#tabContent1">项目概览</a></li>
  <li class="nav-item"><a data-toggle="tab" href="#tabContent2">团队成员</a></li>
  <li class="nav-item"><a data-toggle="tab" href="#tabContent3">活动记录</a></li>
</ul>
<div class="tab-content p-4 leading-relaxed">
  <div class="tab-pane active" id="tabContent1">
    <h3 class="text-md mb-2">客服工作台 · 本周交付</h3>
    <ul class="col gap-1">
      <li>按负责人和状态筛选工单，找出待跟进的请求。</li>
      <li>在工单详情中预览客户上传的截图和 PDF。</li>
      <li>转交工单时，给新负责人发送站内通知。</li>
    </ul>
  </div>
  <div class="tab-pane" id="tabContent2">
    <dl class="col gap-2">
      <div class="row gap-3"><dt class="flex-none">林悦</dt><dd class="pl-0">产品设计，和客服组确认筛选条件与通知规则。</dd></div>
      <div class="row gap-3"><dt class="flex-none">陈晨</dt><dd class="pl-0">开发，负责工单查询和附件预览。</dd></div>
      <div class="row gap-3"><dt class="flex-none">王宁</dt><dd class="pl-0">测试，验证权限和消息送达情况。</dd></div>
    </dl>
  </div>
  <div class="tab-pane" id="tabContent3">
    <ol class="col gap-2 list-unstyled">
      <li><strong>周三</strong>，林悦与客服组完成需求评审，确定本次交付范围。</li>
      <li><strong>周四</strong>，陈晨提交测试版本，开放附件预览。</li>
      <li><strong>周五</strong>，王宁完成回归测试并提交验收报告。</li>
    </ol>
  </div>
</div>
```

:::

## 动画效果

为每个 `.tab-pane` 添加 [`.fade` 类](/utilities/effects/utilities/transition.html)，可以使得标签内容在显示时获得渐变动画效果。在初始状态要显示的标签页内容 `.tab-pane` 不仅需要添加 `.active` 类，还需要添加 `.in` 类。

::: tabs

== 示例

<Example>
  <ul class="nav nav-tabs">
    <li class="nav-item"><a class="active" data-toggle="tab" href="#tab3Content10">项目概览</a></li>
    <li class="nav-item"><a data-toggle="tab" href="#tab3Content11">团队成员</a></li>
    <li class="nav-item"><a data-toggle="tab" href="#tab3Content12">活动记录</a></li>
  </ul>
  <div class="tab-content p-4 leading-relaxed">
    <div class="tab-pane fade duration-500 active in" id="tab3Content10">
      <h3 class="text-md mb-2">工单附件预览</h3>
      <p>客服可以在工单详情中翻阅多页 PDF，也可以放大客户上传的截图，核对报错信息。</p>
    </div>
    <div class="tab-pane fade duration-500" id="tab3Content11">
      <ul class="col gap-2">
        <li><strong>陈晨</strong>负责 PDF 翻页和图片缩放。</li>
        <li><strong>王宁</strong>用多页合同和手机截图验收预览效果。</li>
      </ul>
    </div>
    <div class="tab-pane fade duration-500" id="tab3Content12">
      <ol class="col gap-2 list-unstyled">
        <li><strong>周三</strong>，团队选定 PDF 和图片作为首批支持的格式。</li>
        <li><strong>周五</strong>，王宁复测了大图缩放和多页文档翻页。</li>
      </ol>
    </div>
  </div>
</Example>

== HTML

```html
<ul class="nav nav-tabs">
  <li class="nav-item"><a class="active" data-toggle="tab" href="#tab3Content10">项目概览</a></li>
  <li class="nav-item"><a data-toggle="tab" href="#tab3Content11">团队成员</a></li>
  <li class="nav-item"><a data-toggle="tab" href="#tab3Content12">活动记录</a></li>
</ul>
<div class="tab-content p-4 leading-relaxed">
  <div class="tab-pane fade duration-500 active in" id="tab3Content10">
    <h3 class="text-md mb-2">工单附件预览</h3>
    <p>客服可以在工单详情中翻阅多页 PDF，也可以放大客户上传的截图，核对报错信息。</p>
  </div>
  <div class="tab-pane fade duration-500" id="tab3Content11">
    <ul class="col gap-2">
      <li><strong>陈晨</strong>负责 PDF 翻页和图片缩放。</li>
      <li><strong>王宁</strong>用多页合同和手机截图验收预览效果。</li>
    </ul>
  </div>
  <div class="tab-pane fade duration-500" id="tab3Content12">
    <ol class="col gap-2 list-unstyled">
      <li><strong>周三</strong>，团队选定 PDF 和图片作为首批支持的格式。</li>
      <li><strong>周五</strong>，王宁复测了大图缩放和多页文档翻页。</li>
    </ol>
  </div>
</div>
```

:::

## 垂直标签页

使用 `.nav-tabs.nav-stacked` 获得垂直排列的标签导航，使用 `flex` 布局来使得导航和标签页内容水平排列。

::: tabs

== 示例

<Example>
  <div class="flex">
    <ul class="nav nav-tabs nav-stacked flex-none">
      <li class="nav-item"><a class="active" data-toggle="tab" href="#tab4Content13">项目概览</a></li>
      <li class="nav-item"><a data-toggle="tab" href="#tab4Content14">团队成员</a></li>
      <li class="nav-item"><a data-toggle="tab" href="#tab4Content15">活动记录</a></li>
    </ul>
    <div class="tab-content p-4 leading-relaxed flex-auto min-w-0">
      <div class="tab-pane fade active in" id="tab4Content13">
        <h3 class="text-md mb-2">工单消息通知</h3>
        <ul class="col gap-1">
          <li>转交工单时提醒新负责人。</li>
          <li>处理完成后通知工单提交人。</li>
        </ul>
      </div>
      <div class="tab-pane fade" id="tab4Content14">
        <ul class="col gap-2">
          <li><strong>林悦</strong>确定每种通知的接收人和文案。</li>
          <li><strong>陈晨</strong>把通知中的链接指向对应工单。</li>
        </ul>
      </div>
      <div class="tab-pane fade" id="tab4Content15">
        <ol class="col gap-2 list-unstyled">
          <li><strong>周三</strong>，客服组确认了工单转交提醒的文案。</li>
          <li><strong>周五</strong>，王宁验证新负责人能从通知进入工单。</li>
        </ol>
      </div>
    </div>
  </div>
</Example>

== HTML

```html
<div class="flex">
  <ul class="nav nav-tabs nav-stacked flex-none">
    <li class="nav-item"><a class="active" data-toggle="tab" href="#tab4Content13">项目概览</a></li>
    <li class="nav-item"><a data-toggle="tab" href="#tab4Content14">团队成员</a></li>
    <li class="nav-item"><a data-toggle="tab" href="#tab4Content15">活动记录</a></li>
  </ul>
  <div class="tab-content p-4 leading-relaxed flex-auto min-w-0">
    <div class="tab-pane fade active in" id="tab4Content13">
      <h3 class="text-md mb-2">工单消息通知</h3>
      <ul class="col gap-1">
        <li>转交工单时提醒新负责人。</li>
        <li>处理完成后通知工单提交人。</li>
      </ul>
    </div>
    <div class="tab-pane fade" id="tab4Content14">
      <ul class="col gap-2">
        <li><strong>林悦</strong>确定每种通知的接收人和文案。</li>
        <li><strong>陈晨</strong>把通知中的链接指向对应工单。</li>
      </ul>
    </div>
    <div class="tab-pane fade" id="tab4Content15">
      <ol class="col gap-2 list-unstyled">
        <li><strong>周三</strong>，客服组确认了工单转交提醒的文案。</li>
        <li><strong>周五</strong>，王宁验证新负责人能从通知进入工单。</li>
      </ol>
    </div>
  </div>
</div>
```

:::

## 事件

当显示一个新的标签页时，这些事件会被触发：

* `show`: 当前标签页在显示时触发；
* `shown`: 标签页添加 `.in` 类后触发；此时渐变动画可能仍在进行，不表示动画已经结束。

通过为 [data-toggle="tab"] 链接添加 `data-name` 属性，这样事件触发时会传递该属性值作为参数，如果不指定则使用 `[data-target]` 的值作为参数。

::: tabs

== 示例

<Example>
  <ul class="nav nav-tabs" id="tabsExample">
    <li class="nav-item"><a class="active" data-toggle="tab" data-name="tab1" href="#tabContent16">项目概览</a></li>
    <li class="nav-item"><a data-toggle="tab" data-name="tab2" href="#tabContent17">团队成员</a></li>
    <li class="nav-item"><a data-toggle="tab" href="#tabContent18">活动记录</a></li>
  </ul>
  <div class="tab-content p-4 leading-relaxed">
    <div class="tab-pane active" id="tabContent16">
      <h3 class="text-md mb-2">我的待办工单</h3>
      <p>将负责人设为「我」、状态设为「待处理」，就能从工单列表中找出下一批要跟进的请求。</p>
    </div>
    <div class="tab-pane" id="tabContent17">
      <ul class="col gap-2">
        <li><strong>林悦</strong>整理客服每天使用的查询条件。</li>
        <li><strong>王宁</strong>核对组合筛选后的工单数量。</li>
      </ul>
    </div>
    <div class="tab-pane" id="tabContent18">
      <ol class="col gap-2 list-unstyled">
        <li><strong>周三</strong>，需求评审确定支持负责人和状态组合筛选。</li>
        <li><strong>周五</strong>，客服组用待办工单清单核对了查询结果。</li>
      </ol>
    </div>
  </div>
</Example>

== HTML

```html
<ul class="nav nav-tabs" id="tabsExample">
  <li class="nav-item"><a class="active" data-toggle="tab" data-name="tab1" href="#tabContent16">项目概览</a></li>
  <li class="nav-item"><a data-toggle="tab" data-name="tab2" href="#tabContent17">团队成员</a></li>
  <li class="nav-item"><a data-toggle="tab" href="#tabContent18">活动记录</a></li>
</ul>
<div class="tab-content p-4 leading-relaxed">
  <div class="tab-pane active" id="tabContent16">
    <h3 class="text-md mb-2">我的待办工单</h3>
    <p>将负责人设为「我」、状态设为「待处理」，就能从工单列表中找出下一批要跟进的请求。</p>
  </div>
  <div class="tab-pane" id="tabContent17">
    <ul class="col gap-2">
      <li><strong>林悦</strong>整理客服每天使用的查询条件。</li>
      <li><strong>王宁</strong>核对组合筛选后的工单数量。</li>
    </ul>
  </div>
  <div class="tab-pane" id="tabContent18">
    <ol class="col gap-2 list-unstyled">
      <li><strong>周三</strong>，需求评审确定支持负责人和状态组合筛选。</li>
      <li><strong>周五</strong>，客服组用待办工单清单核对了查询结果。</li>
    </ol>
  </div>
</div>

<script>
$('#tabsExample').on('show shown', function(event, info) {
  console.log('>', event.type, info);
});
</script>
```

:::
