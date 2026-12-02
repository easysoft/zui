---
category: lib/forms
---

# 表单

## 基本用法

为 `<form>` 元素使用`.form` 类来获得表单外观，将[表单控件](/lib/forms/form-control/)放置在表单控件组 `.form-group` 内，将表单操作按钮放置在表单操作栏 `.form-actions` 中。

::: tabs

== 示例

<Example>
  <form class="form w-56" @submit.prevent="showSubmitFeedback">
    <div class="form-group">
      <label class="form-label" for="loginAccount">账号</label>
      <input type="text" id="loginAccount" autocomplete="username" class="form-control" />
    </div>
    <div class="form-group">
      <label class="form-label" for="loginPassword">密码</label>
      <input type="password" id="loginPassword" autocomplete="current-password" class="form-control" />
    </div>
    <div class="form-actions">
      <button type="submit" class="btn primary btn-wide">登录</button>
    </div>
  </form>
</Example>

== HTML

```html
<form class="form w-56">
  <div class="form-group">
    <label class="form-label" for="loginAccount">账号</label>
    <input type="text" id="loginAccount" autocomplete="username" class="form-control" />
  </div>
  <div class="form-group">
    <label class="form-label" for="loginPassword">密码</label>
    <input type="password" id="loginPassword" autocomplete="current-password" class="form-control" />
  </div>
  <div class="form-actions">
    <button type="submit" class="btn primary btn-wide">登录</button>
  </div>
</form>
```

:::

## 水平布局的表单

为 `<form>` 元素使用 `.form-horz` 类来让表单实现水平布局。

::: tabs

== 示例

<Example>
  <form class="form form-horz" @submit.prevent="showSubmitFeedback">
    <div class="form-group">
      <label class="form-label" for="horizontalAccount">账号</label>
      <input type="text" id="horizontalAccount" autocomplete="username" class="form-control" />
    </div>
    <div class="form-group">
      <label class="form-label" for="horizontalPassword">密码</label>
      <input type="password" id="horizontalPassword" autocomplete="current-password" class="form-control" />
    </div>
    <div class="form-actions">
      <button type="submit" class="btn primary btn-wide">登录</button>
    </div>
  </form>
</Example>

== HTML

```html
<form class="form form-horz">
  <div class="form-group">
    <label class="form-label" for="horizontalAccount">账号</label>
    <input type="text" id="horizontalAccount" autocomplete="username" class="form-control" />
  </div>
  <div class="form-group">
    <label class="form-label" for="horizontalPassword">密码</label>
    <input type="password" id="horizontalPassword" autocomplete="current-password" class="form-control" />
  </div>
  <div class="form-actions">
    <button type="submit" class="btn primary btn-wide">登录</button>
  </div>
</form>
```

:::

在水平布局表单中，如果需要在一行包含多个表单控件，可以使用 `.form-row` 类，下面是一个更复杂的例子：

::: tabs

== 示例

<Example>
  <form class="form form-horz project-form" @submit.prevent="showSubmitFeedback">
    <div class="form-row">
      <div class="w-1/2 form-group">
        <label class="form-label" for="smallInput">项目代号</label>
        <input class="form-control" type="text" id="smallInput" placeholder="例如 PORTAL">
        <div class="form-tip">项目代号用于编号，项目简称用于列表展示。</div>
      </div>
      <div class="w-1/2 form-group">
        <label class="form-label" for="middleInput">项目简称</label>
        <input class="form-control" type="text" id="middleInput">
      </div>
    </div>
    <div class="form-row">
      <div class="w-1/2 form-group">
        <label class="form-label" for="startDate">计划周期</label>
        <div class="input-group">
          <div class="input-control has-suffix-icon">
            <input id="startDate" type="text" class="rounded-r-none form-control" placeholder="开始时间">
            <label for="startDate" class="input-control-suffix"><i class="i-calendar"></i></label>
          </div>
          <span class="input-group-addon">至</span>
          <div class="input-control has-suffix-icon">
            <input id="endDate" type="text" class="rounded-l-none form-control" placeholder="结束时间">
            <label for="endDate" class="input-control-suffix"><i class="i-calendar"></i></label>
          </div>
        </div>
      </div>
      <div class="w-1/2 form-group no-label">
        <div class="check-list-inline">
          <div class="checkbox-primary">
            <input type="checkbox" name="scheduleUndecided" checked="checked" id="unset">
            <label for="unset">待定</label>
          </div>
        </div>
      </div>
    </div>
    <div class="form-row">
      <div class="w-1/2 form-group has-error">
        <label class="form-label" for="shortTitle">项目名称</label>
        <input id="shortTitle" type="text" class="form-control" placeholder="">
        <div class="form-tip">请填写项目名称，便于团队识别。</div>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label" for="longTitle">交付目标</label>
        <input id="longTitle" type="text" class="form-control" placeholder="">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label" for="projectDescription">项目说明</label>
        <textarea id="projectDescription" rows="5" class="form-control" placeholder="说明项目目标、交付范围和验收标准" >为客户提供工单进度查询、历史记录检索和附件下载功能。</textarea>
      </div>
    </div>
    <div class="form-row">
      <div class="w-1/2 form-group">
        <label class="form-label" for="linkProduct">关联产品</label>
        <select class="form-control" id="linkProduct">
          <option value="">选择产品</option>
          <option value="portal">客户门户</option>
          <option value="tickets">工单服务</option>
          <option value="knowledge">团队知识库</option>
          <option value="mobile">移动工作台</option>
        </select>
      </div>
      <div class="w-1/2 form-group">
        <label class="form-label" for="linkPlan">关联计划</label>
        <select class="rounded form-control" id="linkPlan">
          <option value="">选择计划</option>
          <option value="september">九月版本</option>
          <option value="october">十月版本</option>
          <option value="q4">第四季度优化</option>
          <option value="backlog">后续规划</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="w-1/2 form-group">
        <label class="form-label" for="manager">负责人</label>
        <div class="input-group">
          <select class="form-control" id="manager">
            <option value=""></option>
            <option value="linyue">林悦</option>
            <option value="chenchen">陈晨</option>
            <option value="wangning">王宁</option>
            <option value="lihang">李航</option>
          </select>
          <label class="input-group-addon" for="productManager">产品负责人</label>
          <select class="rounded-r-none form-control" id="productManager">
            <option value=""></option>
            <option value="linyue">林悦</option>
            <option value="chenchen">陈晨</option>
            <option value="wangning">王宁</option>
            <option value="lihang">李航</option>
          </select>
        </div>
      </div>
      <div class="w-1/2 form-group no-label">
        <div class="input-group project-owners">
          <label class="rounded-l-none input-group-addon" for="testManager">测试负责人</label>
          <select class="form-control" id="testManager">
            <option value=""></option>
            <option value="linyue">林悦</option>
            <option value="chenchen">陈晨</option>
            <option value="wangning">王宁</option>
            <option value="lihang">李航</option>
          </select>
          <label class="input-group-addon" for="releaseManager">发布负责人</label>
          <select class="form-control" id="releaseManager">
            <option value=""></option>
            <option value="linyue">林悦</option>
            <option value="chenchen">陈晨</option>
            <option value="wangning">王宁</option>
            <option value="lihang">李航</option>
          </select>
        </div>
        <div class="form-tip text-success">分别指定产品、测试与发布负责人，便于后续协作。</div>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="font-bold form-label required" for="taskTitle">任务标题</label>
        <div class="input-group">
          <input id="taskTitle" required type="text" class="form-control" placeholder="请输入任务标题">
          <label class="input-group-addon" for="priList">优先级</label>
          <select class="w-40 form-control" id="priList">
            <option value=""></option>
            <option value="1">紧急</option>
            <option value="2">高</option>
            <option value="3">中</option>
            <option value="4">低</option>
          </select>
          <label class="input-group-addon" for="taskEst">预计</label>
          <div class="input-control has-suffix-icon">
            <input id="taskEst" type="text" class="form-control" placeholder="工时">
            <label for="taskEst" class="text-right input-control-suffix text-danger">H</label>
          </div>
        </div>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <span class="form-label" id="createNextTaskLabel">保存后继续创建</span>
        <div class="check-list-inline" role="radiogroup" aria-labelledby="createNextTaskLabel">
          <div class="radio-primary">
            <input type="radio" name="primaryRadioGroup1" id="primaryradio1">
            <label for="primaryradio1">是</label>
          </div>
          <div class="radio-primary">
            <input type="radio" name="primaryRadioGroup1" checked="checked" id="primaryradio2">
            <label for="primaryradio2">否</label>
          </div>
        </div>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <span class="form-label" id="taskVisibilityLabel">是否公开</span>
        <div class="check-list" role="radiogroup" aria-labelledby="taskVisibilityLabel">
          <div class="radio-primary">
            <input type="radio" name="primaryRadioGroup2" id="primaryradio3">
            <label for="primaryradio3">默认公开 <span class="muted">（有项目视图权限即可访问）</span></label>
          </div>
          <div class="radio-primary">
            <input type="radio" name="primaryRadioGroup2" checked="checked" id="primaryradio4">
            <label for="primaryradio4">私有 <span class="muted">（只有项目负责人、团队成员和干系人可访问）</span></label>
          </div>
        </div>
      </div>
    </div>
    <div class="form-row">
      <div class="w-1/2 form-group">
        <label class="form-label" for="halfExample1">注入环节</label>
        <input class="form-control" type="text" id="halfExample1">
      </div>
      <div class="w-1/2 form-group">
        <label class="form-label" for="halfExample2">发现环节</label>
        <select class="form-control" id="halfExample2">
            <option value=""></option>
            <option value="review">需求评审</option>
            <option value="development">开发自测</option>
            <option value="test">系统测试</option>
            <option value="acceptance">用户验收</option>
          </select>
      </div>
    </div>
    <div class="form-row">
      <div class="gap-4 form-group">
        <button type="submit" class="btn primary">提交</button>
        <button type="reset" class="btn">重置</button>
      </div>
    </div>
  </form>
</Example>

== HTML

```html
<form class="form form-horz project-form">
  <div class="form-row">
    <div class="w-1/2 form-group">
      <label class="form-label" for="smallInput">项目代号</label>
      <input class="form-control" type="text" id="smallInput" placeholder="例如 PORTAL">
      <div class="form-tip">项目代号用于编号，项目简称用于列表展示。</div>
    </div>
    <div class="w-1/2 form-group">
      <label class="form-label" for="middleInput">项目简称</label>
      <input class="form-control" type="text" id="middleInput">
    </div>
  </div>
  <div class="form-row">
    <div class="w-1/2 form-group">
      <label class="form-label" for="startDate">计划周期</label>
      <div class="input-group">
        <div class="input-control has-suffix-icon">
          <input id="startDate" type="text" class="rounded-r-none form-control" placeholder="开始时间">
          <label for="startDate" class="input-control-suffix"><i class="i-calendar"></i></label>
        </div>
        <span class="input-group-addon">至</span>
        <div class="input-control has-suffix-icon">
          <input id="endDate" type="text" class="rounded-l-none form-control" placeholder="结束时间">
          <label for="endDate" class="input-control-suffix"><i class="i-calendar"></i></label>
        </div>
      </div>
    </div>
    <div class="w-1/2 form-group no-label">
      <div class="check-list-inline">
        <div class="checkbox-primary">
          <input type="checkbox" name="scheduleUndecided" checked="checked" id="unset">
          <label for="unset">待定</label>
        </div>
      </div>
    </div>
  </div>
  <div class="form-row">
    <div class="w-1/2 form-group has-error">
      <label class="form-label" for="shortTitle">项目名称</label>
      <input id="shortTitle" type="text" class="form-control" placeholder="">
      <div class="form-tip">请填写项目名称，便于团队识别。</div>
    </div>
  </div>
  <div class="form-row">
    <div class="form-group">
      <label class="form-label" for="longTitle">交付目标</label>
      <input id="longTitle" type="text" class="form-control" placeholder="">
    </div>
  </div>
  <div class="form-row">
    <div class="form-group">
      <label class="form-label" for="projectDescription">项目说明</label>
      <textarea id="projectDescription" rows="5" class="form-control" placeholder="说明项目目标、交付范围和验收标准" >为客户提供工单进度查询、历史记录检索和附件下载功能。</textarea>
    </div>
  </div>
  <div class="form-row">
    <div class="w-1/2 form-group">
      <label class="form-label" for="linkProduct">关联产品</label>
      <select class="form-control" id="linkProduct">
        <option value="">选择产品</option>
        <option value="portal">客户门户</option>
        <option value="tickets">工单服务</option>
        <option value="knowledge">团队知识库</option>
        <option value="mobile">移动工作台</option>
      </select>
    </div>
    <div class="w-1/2 form-group">
      <label class="form-label" for="linkPlan">关联计划</label>
      <select class="rounded form-control" id="linkPlan">
        <option value="">选择计划</option>
        <option value="september">九月版本</option>
        <option value="october">十月版本</option>
        <option value="q4">第四季度优化</option>
        <option value="backlog">后续规划</option>
      </select>
    </div>
  </div>
  <div class="form-row">
    <div class="w-1/2 form-group">
      <label class="form-label" for="manager">负责人</label>
      <div class="input-group">
        <select class="form-control" id="manager">
          <option value=""></option>
          <option value="linyue">林悦</option>
          <option value="chenchen">陈晨</option>
          <option value="wangning">王宁</option>
          <option value="lihang">李航</option>
        </select>
        <label class="input-group-addon" for="productManager">产品负责人</label>
        <select class="rounded-r-none form-control" id="productManager">
          <option value=""></option>
          <option value="linyue">林悦</option>
          <option value="chenchen">陈晨</option>
          <option value="wangning">王宁</option>
          <option value="lihang">李航</option>
        </select>
      </div>
    </div>
    <div class="w-1/2 form-group no-label">
      <div class="input-group project-owners">
        <label class="rounded-l-none input-group-addon" for="testManager">测试负责人</label>
        <select class="form-control" id="testManager">
          <option value=""></option>
          <option value="linyue">林悦</option>
          <option value="chenchen">陈晨</option>
          <option value="wangning">王宁</option>
          <option value="lihang">李航</option>
        </select>
        <label class="input-group-addon" for="releaseManager">发布负责人</label>
        <select class="form-control" id="releaseManager">
          <option value=""></option>
          <option value="linyue">林悦</option>
          <option value="chenchen">陈晨</option>
          <option value="wangning">王宁</option>
          <option value="lihang">李航</option>
        </select>
      </div>
      <div class="form-tip text-success">分别指定产品、测试与发布负责人，便于后续协作。</div>
    </div>
  </div>
  <div class="form-row">
    <div class="form-group">
      <label class="font-bold form-label required" for="taskTitle">任务标题</label>
      <div class="input-group">
        <input id="taskTitle" required type="text" class="form-control" placeholder="请输入任务标题">
        <label class="input-group-addon" for="priList">优先级</label>
        <select class="w-40 form-control" id="priList">
          <option value=""></option>
          <option value="1">紧急</option>
          <option value="2">高</option>
          <option value="3">中</option>
          <option value="4">低</option>
        </select>
        <label class="input-group-addon" for="taskEst">预计</label>
        <div class="input-control has-suffix-icon">
          <input id="taskEst" type="text" class="form-control" placeholder="工时">
          <label for="taskEst" class="text-right input-control-suffix text-danger">H</label>
        </div>
      </div>
    </div>
  </div>
  <div class="form-row">
    <div class="form-group">
      <span class="form-label" id="createNextTaskLabel">保存后继续创建</span>
      <div class="check-list-inline" role="radiogroup" aria-labelledby="createNextTaskLabel">
        <div class="radio-primary">
          <input type="radio" name="primaryRadioGroup1" id="primaryradio1">
          <label for="primaryradio1">是</label>
        </div>
        <div class="radio-primary">
          <input type="radio" name="primaryRadioGroup1" checked="checked" id="primaryradio2">
          <label for="primaryradio2">否</label>
        </div>
      </div>
    </div>
  </div>
  <div class="form-row">
    <div class="form-group">
      <span class="form-label" id="taskVisibilityLabel">是否公开</span>
      <div class="check-list" role="radiogroup" aria-labelledby="taskVisibilityLabel">
        <div class="radio-primary">
          <input type="radio" name="primaryRadioGroup2" id="primaryradio3">
          <label for="primaryradio3">默认公开 <span class="muted">（有项目视图权限即可访问）</span></label>
        </div>
        <div class="radio-primary">
          <input type="radio" name="primaryRadioGroup2" checked="checked" id="primaryradio4">
          <label for="primaryradio4">私有 <span class="muted">（只有项目负责人、团队成员和干系人可访问）</span></label>
        </div>
      </div>
    </div>
  </div>
  <div class="form-row">
    <div class="w-1/2 form-group">
      <label class="form-label" for="halfExample1">注入环节</label>
      <input class="form-control" type="text" id="halfExample1">
    </div>
    <div class="w-1/2 form-group">
      <label class="form-label" for="halfExample2">发现环节</label>
      <select class="form-control" id="halfExample2">
          <option value=""></option>
          <option value="review">需求评审</option>
          <option value="development">开发自测</option>
          <option value="test">系统测试</option>
          <option value="acceptance">用户验收</option>
        </select>
    </div>
  </div>
  <div class="form-row">
    <div class="gap-4 form-group">
      <button type="submit" class="btn primary">提交</button>
      <button type="reset" class="btn">重置</button>
    </div>
  </div>
</form>

<style>
@media (max-width: 639px) {
  .project-form .form-row { flex-direction: column; gap: 1rem; }
  .project-form .form-row > .form-group { width: 100%; padding-left: 0; }
  .project-owners { display: grid; grid-template-columns: max-content minmax(0, 1fr); }
  .project-form .form-label { position: static; width: 100%; padding: 0; justify-content: flex-start; }
}
</style>
```

:::

## 网格布局

为 `<form>` 添加 `.form-grid` 实现网格布局。使用 `.w-1/2` 让字段占半行，`.w-full` 占满一行；插入 `.form-grid-wrap` 可强制后续字段从新行开始。

::: tabs

== 示例

<Example>
  <form id="formGridExample" class="form form-grid" @submit.prevent="showSubmitFeedback">
    <div class="form-group w-1/2">
      <label class="form-label" for="formGridProgram">所属项目集 <i class="muted example-icon example-icon-question-sign" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M2%2012a10%2010%200%201%200%2020%200%2010%2010%200%201%200-20%200M9%208c0-4%207-4%207%200%200%203-4%203-4%206m0%203v1%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i></label>
      <select class="form-control" id="formGridProgram">
        <option>ZUI</option>
        <option>禅道</option>
      </select>
      <div class="form-tip">为 <code>.form-group</code> 添加 <code>w-*</code> 辅助类来设置宽度</div>
    </div>
    <div class="form-group w-1/2">
      <div class="form-label">项目类型</div>
      <div class="check-list-inline">
        <label class="radio">
          <input type="radio" name="type" checked> 产品型
        </label>
        <label class="radio">
          <input type="radio" name="type"> 项目型
        </label>
      </div>
    </div>
    <div class="form-group w-1/2">
      <div class="form-label required">
        <label for="formGridName">项目名称</label>
        <label class="checkbox">
          <input type="checkbox" name="iteration" checked> 启用迭代
        </label>
      </div>
      <input type="text" class="form-control" id="formGridName" required>
    </div>
    <div class="form-group w-1/2">
      <label class="form-label" for="formGridManager">
        负责人
      </label>
      <select class="form-control" id="formGridManager">
        <option value=""></option>
        <option value="linyue">林悦</option>
        <option value="chenchen">陈晨</option>
        <option value="wangning">王宁</option>
        <option value="lihang">李航</option>
      </select>
    </div>
    <div class="form-group w-1/2">
      <label class="form-label required" for="formGridStart">
        计划日期
      </label>
      <div class="center-row">
        <input type="date" class="form-control" id="formGridStart" required placeholder="选择日期" />
        <span class="px-2">-</span>
        <input type="date" class="form-control" id="formGridEnd" required aria-label="计划结束日期" placeholder="选择日期" />
      </div>
    </div>
    <div class="form-grid-wrap"></div>
    <div class="form-group w-1/2">
      <label class="form-label required" for="formGridDays">
        可用工作日（单位：天）
      </label>
      <input type="text" class="form-control" id="formGridDays" required>
    </div>
    <div class="form-group w-full">
      <label class="form-label required" for="formGridDescription">
        项目描述
      </label>
      <textarea id="formGridDescription" required rows="5" class="form-control" placeholder="说明项目目标、交付范围和验收标准">为客户提供工单进度查询、历史记录检索和附件下载功能。</textarea>
    </div>
    <div class="form-actions">
      <button type="submit" class="btn primary">提交</button>
      <button type="reset" class="btn">重置</button>
    </div>
  </form>
</Example>

== HTML

```html
<form id="formGridExample" class="form form-grid">
  <div class="form-group w-1/2">
    <label class="form-label" for="formGridProgram">所属项目集 <i class="muted example-icon example-icon-question-sign" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M2%2012a10%2010%200%201%200%2020%200%2010%2010%200%201%200-20%200M9%208c0-4%207-4%207%200%200%203-4%203-4%206m0%203v1%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i></label>
    <select class="form-control" id="formGridProgram">
      <option>ZUI</option>
      <option>禅道</option>
    </select>
    <div class="form-tip">为 <code>.form-group</code> 添加 <code>w-*</code> 辅助类来设置宽度</div>
  </div>
  <div class="form-group w-1/2">
    <div class="form-label">项目类型</div>
    <div class="check-list-inline">
      <label class="radio">
        <input type="radio" name="type" checked> 产品型
      </label>
      <label class="radio">
        <input type="radio" name="type"> 项目型
      </label>
    </div>
  </div>
  <div class="form-group w-1/2">
    <div class="form-label required">
      <label for="formGridName">项目名称</label>
      <label class="checkbox">
        <input type="checkbox" name="iteration" checked> 启用迭代
      </label>
    </div>
    <input type="text" class="form-control" id="formGridName" required>
  </div>
  <div class="form-group w-1/2">
    <label class="form-label" for="formGridManager">
      负责人
    </label>
    <select class="form-control" id="formGridManager">
      <option value=""></option>
      <option value="linyue">林悦</option>
      <option value="chenchen">陈晨</option>
      <option value="wangning">王宁</option>
      <option value="lihang">李航</option>
    </select>
  </div>
  <div class="form-group w-1/2">
    <label class="form-label required" for="formGridStart">
      计划日期
    </label>
    <div class="center-row">
      <input type="date" class="form-control" id="formGridStart" required placeholder="选择日期" />
      <span class="px-2">-</span>
      <input type="date" class="form-control" id="formGridEnd" required aria-label="计划结束日期" placeholder="选择日期" />
    </div>
  </div>
  <div class="form-grid-wrap"></div>
  <div class="form-group w-1/2">
    <label class="form-label required" for="formGridDays">
      可用工作日（单位：天）
    </label>
    <input type="text" class="form-control" id="formGridDays" required>
  </div>
  <div class="form-group w-full">
    <label class="form-label required" for="formGridDescription">
      项目描述
    </label>
    <textarea id="formGridDescription" required rows="5" class="form-control" placeholder="说明项目目标、交付范围和验收标准">为客户提供工单进度查询、历史记录检索和附件下载功能。</textarea>
  </div>
  <div class="form-actions">
    <button type="submit" class="btn primary">提交</button>
    <button type="reset" class="btn">重置</button>
  </div>
</form>
```

:::

## 帮助性文本

使用 `form-tip` 来显示帮助性的文本并添加到表单控件组中。

::: tabs

== 示例

<Example>
  <div class="form-group">
    <label class="form-label" for="exampleInputAccount2">账号</label>
    <input type="text" class="form-control" id="exampleInputAccount2" aria-describedby="accountHint" placeholder="输入用来注册的用户名">
    <div class="form-tip" id="accountHint">用户名可以包含特殊字符及汉字。</div>
  </div>
</Example>

== HTML

```html
<div class="form-group">
  <label class="form-label" for="exampleInputAccount2">账号</label>
  <input type="text" class="form-control" id="exampleInputAccount2" aria-describedby="accountHint" placeholder="输入用来注册的用户名">
  <div class="form-tip" id="accountHint">用户名可以包含特殊字符及汉字。</div>
</div>
```

:::

## 校验状态

通过为表单控件组添加 `has-warning`、`has-error`、`has-success` 类即可应用相应的校验状态样式。这些类会改变控件边框和帮助文本的颜色。

::: tabs

== 示例

<Example>
  <form class="form">
    <div class="form-group has-success">
      <label class="form-label" for="inputSuccess1">项目代号</label>
      <input type="text" class="form-control" id="inputSuccess1" aria-describedby="projectCodeStatus" value="PORTAL">
      <div class="form-tip" id="projectCodeStatus">项目代号可用。</div>
    </div>
    <div class="form-group has-warning">
      <label class="form-label" for="inputWarning1">交付目标</label>
      <input type="text" class="form-control" id="inputWarning1" value="优化客户服务" placeholder="建议补充可验收的目标">
    </div>
    <div class="form-group has-error">
      <label class="form-label" for="inputError1">项目名称</label>
      <input type="text" class="form-control" id="inputError1" aria-invalid="true" placeholder="项目名称不能为空">
    </div>
  </form>
</Example>

== HTML

```html
<form class="form">
  <div class="form-group has-success">
    <label class="form-label" for="inputSuccess1">项目代号</label>
    <input type="text" class="form-control" id="inputSuccess1" aria-describedby="projectCodeStatus" value="PORTAL">
    <div class="form-tip" id="projectCodeStatus">项目代号可用。</div>
  </div>
  <div class="form-group has-warning">
    <label class="form-label" for="inputWarning1">交付目标</label>
    <input type="text" class="form-control" id="inputWarning1" value="优化客户服务" placeholder="建议补充可验收的目标">
  </div>
  <div class="form-group has-error">
    <label class="form-label" for="inputError1">项目名称</label>
    <input type="text" class="form-control" id="inputError1" aria-invalid="true" placeholder="项目名称不能为空">
  </div>
</form>
```

:::

## 表单分组

用 `<fieldset>` 组合相关控件，用 `<legend>` 为每组命名。

::: tabs

== 示例

<Example>
  <form class="form" @submit.prevent="showSubmitFeedback">
    <fieldset>
      <legend><div class="form-title">账号信息</div></legend>
      <div class="form-group">
        <label class="form-label" for="exampleInputAccount3">账号</label>
        <input type="text" class="form-control" id="exampleInputAccount3" placeholder="电子邮件/手机号/用户名">
      </div>
      <div class="form-group">
        <label class="form-label" for="groupedPassword">密码</label>
        <input type="password" id="groupedPassword" autocomplete="current-password" class="form-control" />
      </div>
    </fieldset>
    <fieldset>
      <legend><div class="form-title">通知偏好</div></legend>
      <div class="check-list">
        <label class="radio">
          <input type="radio" name="exampleRadioOption2"> 接收全部项目通知
        </label>
        <label class="radio">
          <input type="radio" name="exampleRadioOption2"> 仅接收与我相关的通知
        </label>
      </div>
    </fieldset>
    <div class="form-actions">
      <button type="submit" class="btn primary btn-wide">提交</button>
    </div>
  </form>
</Example>

== HTML

```html
<form class="form">
  <fieldset>
    <legend><div class="form-title">账号信息</div></legend>
    <div class="form-group">
      <label class="form-label" for="exampleInputAccount3">账号</label>
      <input type="text" class="form-control" id="exampleInputAccount3" placeholder="电子邮件/手机号/用户名">
    </div>
    <div class="form-group">
      <label class="form-label" for="groupedPassword">密码</label>
      <input type="password" id="groupedPassword" autocomplete="current-password" class="form-control" />
    </div>
  </fieldset>
  <fieldset>
    <legend><div class="form-title">通知偏好</div></legend>
    <div class="check-list">
      <label class="radio">
        <input type="radio" name="exampleRadioOption2"> 接收全部项目通知
      </label>
      <label class="radio">
        <input type="radio" name="exampleRadioOption2"> 仅接收与我相关的通知
      </label>
    </div>
  </fieldset>
  <div class="form-actions">
    <button type="submit" class="btn primary btn-wide">提交</button>
  </div>
</form>
```

:::

## 标记必填项

在 `.form-label` 上添加 `required` 类显示星号，并在对应控件上添加 `required` 属性启用浏览器的必填校验。

::: tabs

== 示例

<Example>
  <form class="form w-56" @submit.prevent="showSubmitFeedback">
    <div class="form-group">
      <label for="exampleInputAccount8" class="form-label required">账号</label>
      <input type="text" class="form-control" id="exampleInputAccount8" required placeholder="电子邮件/手机号/用户名">
    </div>
    <div class="form-group">
      <label for="exampleInputPassword8" class="form-label required">密码</label>
      <input type="password" class="form-control" id="exampleInputPassword8" required>
    </div>
    <div class="form-actions">
      <button type="submit" class="btn primary btn-wide">提交</button>
    </div>
  </form>
</Example>

== HTML

```html
<form class="form w-56">
  <div class="form-group">
    <label for="exampleInputAccount8" class="form-label required">账号</label>
    <input type="text" class="form-control" id="exampleInputAccount8" required placeholder="电子邮件/手机号/用户名">
  </div>
  <div class="form-group">
    <label for="exampleInputPassword8" class="form-label required">密码</label>
    <input type="password" class="form-control" id="exampleInputPassword8" required>
  </div>
  <div class="form-actions">
    <button type="submit" class="btn primary btn-wide">提交</button>
  </div>
</form>
```

:::

水平布局的表单中也可以使用：

::: tabs

== 示例

<Example>
  <form class="form form-horz">
    <div class="form-group">
      <label for="requiredHorzAccount" class="form-label required">账号</label>
      <input type="text" class="form-control" id="requiredHorzAccount" required placeholder="电子邮件/手机号/用户名">
    </div>
    <div class="form-group">
      <label for="requiredHorzPassword" class="form-label required">密码</label>
      <input type="password" class="form-control" id="requiredHorzPassword" required>
    </div>
  </form>
</Example>

== HTML

```html
<form class="form form-horz">
  <div class="form-group">
    <label for="requiredHorzAccount" class="form-label required">账号</label>
    <input type="text" class="form-control" id="requiredHorzAccount" required placeholder="电子邮件/手机号/用户名">
  </div>
  <div class="form-group">
    <label for="requiredHorzPassword" class="form-label required">密码</label>
    <input type="password" class="form-control" id="requiredHorzPassword" required>
  </div>
</form>
```

:::

## CSS 类

表单提供了如下 CSS 类

  | 类        | 类型           | 作用  |
  | ------------- |:-------------:| ----- |
  | `form-group`      | 实体类 | 元素作为表单组件 |
  | `form-label`        | 实体类 | 元素作为表单组标签 |
  | `form-control`    | 实体类 | 元素作为表单控件组件 |
  | `form-tip`        | 实体类 | 元素作为表单控件的提示性文本 |
  | `form-actions` | 实体类 | 元素作为表单按钮容器 |
  | `form-grid` | 修饰类 | 将表单组按网格排列 |
  | `form-horz` | 修饰类 | 将标签排在控件左侧 |
  | `required`        | 修饰类 | 为表单控件启用必填标记样式 |
  | `has-error`       | 修饰类 | 为表单控件启用报错样式 |
  | `has-warning`     | 修饰类 | 为表单控件启用警告样式 |
  | `has-success`     | 修饰类 | 为表单控件启用成功样式 |

## CSS 变量

 | 变量名称 | 变量含义 |
 | -------- | -------- |
 | `--form-label-color`       | 表单组标签颜色 |
 | `--form-tip-color`   | 帮助性文本默认颜色  |
 | `--form-horz-label-width`    | 水平布局的标签宽度  |

<script setup>
function showSubmitFeedback() {
    window.zui.Messager.show('示例表单已通过校验');
}
</script>

<style scoped>
@media (max-width: 639px) {
  .project-form .form-row { flex-direction: column; gap: 1rem; }
  .project-form .form-row > .form-group { width: 100%; padding-left: 0; }
  .project-owners { display: grid; grid-template-columns: max-content minmax(0, 1fr); }
  .project-form .form-label { position: static; width: 100%; padding: 0; justify-content: flex-start; }
}
</style>
