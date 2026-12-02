interface DocCategory {
    id: string;
    text: string;
    collapsed?: boolean;
    hidden?: boolean;
}

/** The order here is the order of the sections within each sidebar. */
export const docCategories: readonly DocCategory[] = [
    {id: 'guide/start', text: '开始', collapsed: true},
    {id: 'guide/concepts', text: '设计理念', hidden: true},
    {id: 'guide/config', text: '全局配置', collapsed: true},
    {id: 'guide/usage', text: '组件使用', collapsed: true},
    {id: 'guide/integration', text: '框架集成', collapsed: true},
    {id: 'guide/customize', text: '定制与扩展', collapsed: true},
    {id: 'guide/helpers', text: 'JS 工具', collapsed: true},
    {id: 'guide/contributes', text: '贡献', hidden: true},
    {id: 'guide/about', text: '关于', collapsed: true},
    {id: 'lib/controls', text: '基础控件', collapsed: true},
    {id: 'lib/forms', text: '表单与输入', collapsed: true},
    {id: 'lib/navigation', text: '导航与菜单', collapsed: true},
    {id: 'lib/data', text: '数据展示', collapsed: true},
    {id: 'lib/interaction', text: '布局与交互', collapsed: true},
    {id: 'lib/feedback', text: '反馈与浮层', collapsed: true},
    {id: 'lib/components', text: '其他组件', collapsed: true},
    {id: 'utilities/skin', text: '外观', collapsed: false},
    {id: 'utilities/backgrounds', text: '背景', collapsed: true},
    {id: 'utilities/borders', text: '边框', collapsed: true},
    {id: 'utilities/layout', text: '布局', collapsed: true},
    {id: 'utilities/flex', text: 'Flex', collapsed: true},
    {id: 'utilities/spacing', text: '间距', collapsed: true},
    {id: 'utilities/sizing', text: '尺寸', collapsed: true},
    {id: 'utilities/typography', text: '排版', collapsed: true},
    {id: 'utilities/effects', text: '效果', collapsed: true},
    {id: 'utilities/interactivity', text: '交互', collapsed: true},
    {id: 'themes/official-themes', text: '官方主题'},
    {id: 'themes/community-themes', text: '社区主题'},
    {id: 'themes/create-theme', text: '主题制作'},
];

const ids = new Set(docCategories.map(category => category.id));

export function isDocCategory(value: string): boolean {
    return ids.has(value);
}
