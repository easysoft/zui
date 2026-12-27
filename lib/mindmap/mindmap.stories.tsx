import {action} from 'storybook/actions';
import {Mindmap} from '@zui/mindmap';
import {Mindmap as MindmapView} from '@zui/mindmap/react';
import {createPreactRender, createZuiRender, type StoryApi} from '../../.storybook/zui';
import {project} from './example-data';

import type {Meta, StoryObj} from '@storybook/html-vite';
import type {MindmapOptions} from '@zui/mindmap';

type Args = Pick<MindmapOptions, 'view' | 'theme' | 'layout' | 'density' | 'animation' | 'autoFit' | 'readonly' | 'toolbar' | 'minimap' | 'draggable' | 'showToggleButton' | 'zoom'>;

const onChange = action('onChange');
const onToggle = action('onToggle');
const onSelect = action('onSelect');

function sceneOptions(args: Args, api: StoryApi<Args>): MindmapOptions {
    return {
        ...args,
        onChange: api.guard(onChange),
        onViewChange(view) {
            if (view !== args.view) {
                api.updateArgs({view});
            }
        },
        onMinimapChange(minimap) {
            if (minimap !== args.minimap) {
                api.updateArgs({minimap});
            }
        },
        onLayoutChange(layout) {
            api.updateArgs({layout});
        },
        onThemeChange(theme) {
            api.updateArgs({theme});
        },
        onAutoFitChange(autoFit) {
            if (autoFit !== args.autoFit) {
                api.updateArgs({autoFit});
            }
        },
    };
}

const meta = {
    title: '组件/Mindmap 脑图',
    args: {
        view: 'map', theme: 'default', layout: 'both', density: 'medium', animation: true, autoFit: false, readonly: false,
        toolbar: true, minimap: true, draggable: true, showToggleButton: true, zoom: 1,
    },
    argTypes: {
        view: {name: '视图', options: ['map', 'outline', 'split'], control: 'radio'},
        theme: {name: '主题', options: ['default', 'ink', 'forest', 'candy', 'midnight'], control: 'select'},
        layout: {name: '布局方向', options: ['both', 'left', 'right'], control: 'select'},
        density: {name: '布局密度', options: ['compact', 'medium', 'spacious'], control: 'select'},
        animation: {name: '布局动画', control: 'boolean'},
        autoFit: {name: '持续适应画布', control: 'boolean'},
        readonly: {name: '只读', control: 'boolean'},
        toolbar: {name: '工具栏', control: 'boolean'},
        minimap: {name: '缩略图', control: 'boolean'},
        draggable: {name: '拖动节点', control: 'boolean'},
        showToggleButton: {name: '折叠按钮', control: 'boolean'},
        zoom: {name: '缩放', control: {type: 'range', min: 0.2, max: 4, step: 0.1}},
    },
    render: createZuiRender(Mindmap, {
        host() {
            const root = document.createElement('div');
            root.className = 'border rounded';
            root.style.height = '560px';
            return {root, target: root};
        },
        options: (args: Args, api): MindmapOptions => ({
            ...sceneOptions(args, api), data: project, onToggle: api.guard(onToggle), onSelect: api.guard(onSelect),
        }),
        update: (instance, options) => instance.render(options),
    }),
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Editable: Story = {name: '旧数据与编辑'};
export const Outline: Story = {name: '大纲编辑', args: {view: 'outline'}};
export const Split: Story = {name: '列表与脑图并列', args: {view: 'split'}};
export const Readonly: Story = {name: '只读浏览', args: {readonly: true}};

export const Custom: Story = {
    name: 'Preact 自定义展示',
    args: {minimap: false},
    render: createPreactRender(MindmapView, {
        props: (args: Args, api): MindmapOptions => ({
            ...sceneOptions(args, api),
            style: {height: 380},
            data: {text: '版本计划', children: [
                {text: '一期', side: 'left', data: {owner: '张敏'}},
                {text: '二期', side: 'right', data: {owner: '李云'}},
            ]},
            nodeRender: node => node.data?.owner ? (
                <div>
                    {node.text}
                    <small className="block">{String(node.data.owner)}</small>
                </div>
            ) : undefined,
        }),
    }),
};
