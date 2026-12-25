import type {MindmapNodeInput} from './src/types';

/** The ZUI 1 “New project” example, including unassigned IDs and hidden descendants. */
export const project: MindmapNodeInput = {
    type: 'root',
    text: '新项目开发',
    children: [
        {
            type: 'sub', subSide: 'left', text: '产品设计',
            children: [
                {text: '任务看板', children: [{text: '待办'}, {text: '进行中'}, {text: '已完成'}]},
                {text: '任务详情页'},
            ],
        },
        {type: 'sub', subSide: 'left', text: '需求分析', children: [{text: '访谈团队成员'}, {text: '确定首版范围'}]},
        {
            type: 'sub', subSide: 'right', text: '功能开发',
            children: [
                {text: '拖拽排序'},
                {text: '按负责人筛选'},
                {text: '消息提醒', children: [{text: '分配任务时'}, {text: '截止前 1 天'}]},
            ],
        },
        {type: 'sub', subSide: 'right', text: '测试发布', children: [{text: '回归测试'}, {text: '小范围试用'}, {text: '发布 v1.0'}]},
        {
            id: 'backlog', type: 'sub', subSide: 'right', text: '后续迭代', collapesed: true,
            children: [
                {id: 'calendar', parent: 'backlog', type: 'node', text: '日历视图'},
                {id: 'batch-assign', parent: 'backlog', type: 'node', text: '批量修改负责人'},
            ],
        },
    ],
};

export function largeProject(collapsed = false): MindmapNodeInput {
    return {
        text: '项目组合',
        children: Array.from({length: 9}, (_, i) => ({
            text: `项目 ${i + 1}`, collapsed,
            children: Array.from({length: 10}, (_unused, j) => ({
                text: `迭代 ${j + 1}`,
                children: Array.from({length: 10}, (_item, k) => ({text: `任务 ${i + 1}.${j + 1}.${k + 1}`})),
            })),
        })),
    };
}
