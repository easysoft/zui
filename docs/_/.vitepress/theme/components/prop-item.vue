<template>
  <tr>
    <th scope="row">
      <code class="font-bold text-md"><template v-for="(part, index) in wrapParts(name)" :key="index"><wbr v-if="index">{{ part }}</template></code>
      <span v-if="optional === false" class="prop-required">必需</span>
    </th>
    <td><code><template v-for="(part, index) in wrapParts(type)" :key="index"><wbr v-if="index">{{ part }}</template></code></td>
    <td class="text-center break-words">
      <code v-if="defaultValue !== undefined">{{ defaultValue === null ? 'null' : defaultValue }}</code>
      <span v-else class="opacity-50">—</span>
    </td>
    <td>
      <slot><span v-html="commentHtml" /></slot>
      <span v-if="override">
        该属性重写了父部件 <a :href="`/wg/${override}/`"><code>{{ override }}</code></a> 定义。
      </span>
    </td>
  </tr>
</template>

<script setup lang="ts">
import {computed} from 'vue';

// Provide a visual break at identifier boundaries without inserting characters into copied types.
function wrapParts(value: string) {
    return value.replace(/([a-z0-9])([A-Z])/g, '$1\n$2').split('\n');
}

const props = withDefaults(defineProps<{
    name: string,
    type: string,
    optional?: boolean,
    defaultValue?: unknown,
    comment?: string,
    override?: string,
}>(), {optional: undefined});

const commentHtml = computed(() => {
    const html = props.comment?.replace(/`([^`]+)`/g, '<code>$1</code>');
    return html?.replace(/\n/g, '<br/>');
});
</script>
