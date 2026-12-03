<template>
  <div class="zui-component-props overflow-auto shadow rounded vp-raw text-base" tabindex="0" role="group" aria-label="参数表">
    <table class="table">
      <thead>
        <tr>
          <th scope="col">名称</th>
          <th scope="col">类型</th>
          <th scope="col" class="text-center">默认值</th>
          <th scope="col">说明</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="child in propList.children" :key="child.ctx?.uid">
          <component :is="child" />
        </template>
        <PropItem
          v-for="item in propList.list"
          :key="item.name"
          v-bind="item"
        />
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import {computed, useSlots} from 'vue';
import PropItem from './prop-item.vue';

const slots = useSlots();
const propList = computed(() => {
    const children: unknown[] = [];
    const statementLines: string[] = [];
    (slots.default?.() || []).forEach((item) => {
        if (typeof item.children === 'string') {
            statementLines.push(item.children);
        } else {
            children.push(item);
        }
    });
    let tempComment = '';
    const split2Parts = (str: string, splitter: string): [string, string] | [string] => {
        const index = str.indexOf(splitter);
        if (index === -1) {
            return [str];
        }
        return [str.substring(0, index), str.substring(index + splitter.length)];
    };
    const list = statementLines.join('\n').split('\n').reduce<{comment: string, type: string, name: string, optional: boolean, defaultValue?: unknown, override: string}[]>((items, line) => {
        let text = line.trim();
        if (!text.length) {
            return items;
        }
        if (text.startsWith('/*')) {
            tempComment = text.slice(text.startsWith('/**') ? 3 : 2, -2).trim();
            return items;
        }
        let comment = '';
        let optional = false;
        let name = '';
        let type = '';
        let defaultValue: unknown;
        ([text, comment = tempComment] = split2Parts(text, '//'));
        text = text.trim();
        tempComment = '';
        if (text.endsWith(';')) {
            text = text.substring(0, text.length - 1);
        }
        if (text.startsWith('"') || text.startsWith("'")) {
            if (text.endsWith(',')) {
                text = text.slice(0, -1);
            }
            text = text.slice(1, -1);
        }
        ([name, text = ''] = split2Parts(text, ':'));

        if (name.endsWith('?')) {
            name = name.slice(0, -1);
            optional = true;
        }
        ([type, text = ''] = split2Parts(text, ' = '));
        text = text.trim();
        if (text.length) {
            try {
                defaultValue = JSON.parse(text);
            } catch (error) {
                defaultValue = text;
            }
        }

        const item = {
            comment: comment.trim(),
            optional,
            name: name.trim(),
            type: type.trim(),
            defaultValue,
            override: '',
        };
        items.push(item);
        return items;
    }, []);
    return {list, children};
});
</script>

<style>
.zui-component-props {
  container-type: inline-size;
}
.zui-component-props:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
.zui-component-props th {
  text-align: start;
}
.zui-component-props th.text-center {
  text-align: center;
}
.zui-component-props tr > :first-child {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  background-color: var(--color-canvas);
}
.zui-component-props thead tr > :first-child {
  background-color: var(--table-head-bg);
}
.zui-component-props code {
  @apply -inline-block -px-1 -my-0.5 -text-sm;
  color: var(--vp-c-text-1);
  background-color: var(--vp-c-bg-soft);
  white-space: normal;
}
.zui-component-props .prop-required {
  display: block;
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 400;
}
@container (max-width: 560px) {
  .zui-component-props .table {
    table-layout: fixed;
    min-inline-size: 21rem;
  }
  .zui-component-props .table > * > tr > * {
    padding-inline: 8px;
    vertical-align: top;
    overflow-wrap: anywhere;
  }
  .zui-component-props code {
    max-inline-size: 100%;
  }
  .zui-component-props tr > :first-child {
    inline-size: 25%;
    box-shadow: inset -1px 0 var(--vp-c-divider);
  }
  .zui-component-props thead th:nth-child(2) {
    inline-size: 32%;
  }
  .zui-component-props thead th:nth-child(3) {
    inline-size: 16%;
  }
  .zui-component-props .table tr > :nth-child(3) {
    padding-inline: 4px;
  }
}
</style>
