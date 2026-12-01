<script setup lang="ts">
import {nextTick, ref} from 'vue';
import HomeCode from './home-code.vue';
import message from '../home-demo-examples/message.html?raw';
import checklist from '../home-demo-examples/release-checklist.html?raw';
import members from '../home-demo-examples/member-search.html?raw';
import booking from '../home-demo-examples/review-booking.html?raw';

const demos = [
    {id: 'message', title: '消息提示', icon: 'comment-line', html: message},
    {id: 'release-checklist', title: '发布清单', icon: 'tasks', html: checklist},
    {id: 'member-search', title: '成员检索', icon: 'group', html: members},
    {id: 'review-booking', title: '评审预约', icon: 'calendar', html: booking},
];
const order = ref(demos.map(demo => demo.id));
const lifting = ref('');

const vInitDemo = {
    mounted(host: HTMLElement) {
        if (!host.querySelector('[zui-create]')) return;
        const win = window as Window & {
            onZUIReady?: (callback: () => void) => void;
            zui?: {$: (node: HTMLElement) => {zuiInit: () => void}};
        };
        win.onZUIReady?.(() => {
            if (host.isConnected) win.zui?.$(host).zuiInit();
        });
    },
};

async function select(id: string, event: MouseEvent) {
    const card = (event.currentTarget as HTMLElement).closest<HTMLElement>('.home-demo-card')!;
    lifting.value = id;
    await nextTick();
    // Change stacking order at the outward turn. Reduced motion has no transition to await.
    await Promise.allSettled(card.getAnimations().map(animation => animation.finished));
    if (lifting.value !== id || !card.isConnected) return;
    order.value = [id, ...order.value.filter(item => item !== id)];
    lifting.value = '';
    await nextTick();
    card.focus({preventScroll: true});
}
</script>

<template>
    <div class="home-demo-deck" role="group" aria-label="HTML 交互示例">
        <article v-for="demo in demos" :key="demo.id" class="home-demo-card"
            :class="{'is-lifting': lifting === demo.id}" :data-demo="demo.id"
            :data-depth="order.indexOf(demo.id)" :style="{'--depth': order.indexOf(demo.id)}"
            :aria-label="demo.title" tabindex="-1">
            <button v-if="order[0] !== demo.id" type="button" class="home-demo-select"
                :aria-label="`查看${demo.title}`" @click="select(demo.id, $event)"></button>
            <div :inert="order[0] !== demo.id" class="home-demo">
                <HomeCode label="HTML">
                    <template #label>
                        <span class="home-demo-title"><i :class="`icon icon-${demo.icon}`" aria-hidden="true"></i>{{ demo.title }}</span>
                        <span class="home-demo-language">HTML</span>
                    </template>
                    <slot :name="demo.id" />
                </HomeCode>
                <div class="home-demo-preview">
                    <span :id="`demo-result-${demo.id}`" class="home-demo-label">运行效果<span class="vpi-arrow-down" aria-hidden="true"></span></span>
                    <div v-init-demo class="home-demo-result vp-raw text-base" role="group" :aria-labelledby="`demo-result-${demo.id}`" v-html="demo.html"></div>
                </div>
            </div>
        </article>
    </div>
</template>
