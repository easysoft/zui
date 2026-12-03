<template>
</template>

<script setup lang="ts">
import {onMounted} from 'vue';

const props = defineProps<{fn: () => void}>();

onMounted(() => {
  if (import.meta.env.SSR) {
    return;
  }
  onZUIReady(props.fn);
});
</script>

<script lang="ts">
import {withBase} from 'vitepress';
import type {GetLibOptions} from '@zui/core';

let timer = 0;
let prepared = false;
const callbacks: (() => void)[] = [];

function onZUIReady(callback?: () => void) {
    if (import.meta.env.SSR) {
      return;
    }
    if (timer) {
        cancelAnimationFrame(timer);
        timer = 0;
    }
    if (callback) {
        callbacks.push(callback);
    }

    if (typeof window === 'object' && 'zui' in window) {
        const runtime = window.zui as {$: {libMap?: Record<string, GetLibOptions>}, defineFn: () => void};
        if (!prepared) {
            // Resolve bundled assets once. Individual examples can still register their own URLs.
            const root = new URL(withBase('/zui/'), document.baseURI);
            const resolve = (src: string) => new URL(src, root).href;
            for (const lib of Object.values(runtime.$.libMap ?? {})) {
                if (lib.root !== undefined) continue;
                lib.src = typeof lib.src === 'string' ? resolve(lib.src) : lib.src.map(item =>
                    typeof item === 'string' ? resolve(item) : {...item, src: resolve(item.src)});
            }
            prepared = true;
        }
        callbacks.forEach(x => x());
        callbacks.length = 0;
        runtime.defineFn();
        return;
    }

    timer = requestAnimationFrame(() => onZUIReady());
}

if (!import.meta.env.SSR) {
    Object.assign(window, {onZUIReady});
}
onZUIReady();
</script>
