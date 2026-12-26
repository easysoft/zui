const zh_cn = {
    map: '脑图', readonlyMap: '只读脑图', root: '中心主题', branch: '分支主题', node: '子主题', title: '节点标题',
    expand: '展开', collapse: '折叠', zoom: '缩放', zoomIn: '放大', zoomOut: '缩小', reset: '恢复 100%', center: '居中',
    removed: '已删除 {0} 个节点', undo: '撤销', addChild: '添加子节点', fit: '适应画布',
    search: '搜索节点', previous: '上一个结果', next: '下一个结果', closeSearch: '关闭搜索', noResults: '无匹配节点',
    focusBranch: '聚焦分支', exitFocus: '返回全图',
    nodeMenu: '节点操作', edit: '编辑标题', addBrother: '添加同级节点', copy: '复制', cut: '剪切', paste: '粘贴', remove: '删除',
    pasteHint: '无法读取剪贴板，请按 Ctrl 或 ⌘ + V 粘贴',
    levels: '显示层级', level: '展开到第 {0} 层', expandAll: '全部展开', collapseAll: '全部折叠',
    hiddenCount: '已隐藏 {0} 个节点',
    selectedCount: '已选 {0} 项',
    insertBefore: '在上方插入同级节点', insertParent: '插入父节点', parentTopic: '父主题',
    splitSiblings: '拆分为同级节点', splitChildren: '拆分为子节点',
    mergeNodes: '合并节点', merged: '已合并 {0} 个节点',
    keepChildren: '删除并保留子节点',
    moveTo: '移动到…', destination: '搜索目标节点', cancelMove: '取消移动',
    balanceBranches: '自动平衡左右分支', balanced: '左右分支无需调整',
};

const zh_tw: typeof zh_cn = {
    map: '心智圖', readonlyMap: '唯讀心智圖', root: '中心主題', branch: '分支主題', node: '子主題', title: '節點標題',
    expand: '展開', collapse: '收合', zoom: '縮放', zoomIn: '放大', zoomOut: '縮小', reset: '恢復 100%', center: '置中',
    removed: '已刪除 {0} 個節點', undo: '復原', addChild: '新增子節點', fit: '符合畫布',
    search: '搜尋節點', previous: '上一個結果', next: '下一個結果', closeSearch: '關閉搜尋', noResults: '沒有相符的節點',
    focusBranch: '聚焦分支', exitFocus: '返回全圖',
    nodeMenu: '節點操作', edit: '編輯標題', addBrother: '新增同層節點', copy: '複製', cut: '剪下', paste: '貼上', remove: '刪除',
    pasteHint: '無法讀取剪貼簿，請按 Ctrl 或 ⌘ + V 貼上',
    levels: '顯示層級', level: '展開至第 {0} 層', expandAll: '全部展開', collapseAll: '全部收合',
    hiddenCount: '已隱藏 {0} 個節點',
    selectedCount: '已選 {0} 項',
    insertBefore: '在上方插入同層節點', insertParent: '插入父節點', parentTopic: '父主題',
    splitSiblings: '拆分為同層節點', splitChildren: '拆分為子節點',
    mergeNodes: '合併節點', merged: '已合併 {0} 個節點',
    keepChildren: '刪除並保留子節點',
    moveTo: '移動到…', destination: '搜尋目標節點', cancelMove: '取消移動',
    balanceBranches: '自動平衡左右分支', balanced: '左右分支無需調整',
};

const en: typeof zh_cn = {
    map: 'Mind map', readonlyMap: 'Read-only mind map', root: 'Central topic', branch: 'Main topic', node: 'Subtopic', title: 'Node title',
    expand: 'Expand', collapse: 'Collapse', zoom: 'Zoom', zoomIn: 'Zoom in', zoomOut: 'Zoom out', reset: 'Reset zoom to 100%', center: 'Center',
    removed: '{0} deleted', undo: 'Undo', addChild: 'Add child', fit: 'Fit to canvas',
    search: 'Find nodes', previous: 'Previous result', next: 'Next result', closeSearch: 'Close search', noResults: 'No matches',
    focusBranch: 'Focus branch', exitFocus: 'Back to map',
    nodeMenu: 'Node actions', edit: 'Edit title', addBrother: 'Add sibling', copy: 'Copy', cut: 'Cut', paste: 'Paste', remove: 'Delete',
    pasteHint: 'Clipboard unavailable. Press Ctrl or ⌘ + V to paste.',
    levels: 'Show levels', level: 'Expand to level {0}', expandAll: 'Expand all', collapseAll: 'Collapse all',
    hiddenCount: 'Hidden nodes: {0}',
    selectedCount: '{0} selected',
    insertBefore: 'Insert sibling above', insertParent: 'Insert parent', parentTopic: 'Parent topic',
    splitSiblings: 'Split into siblings', splitChildren: 'Split into children',
    mergeNodes: 'Merge nodes', merged: '{0} nodes merged',
    keepChildren: 'Delete and keep children',
    moveTo: 'Move to…', destination: 'Find destination', cancelMove: 'Cancel move',
    balanceBranches: 'Balance branches', balanced: 'No adjustment needed',
};

export const mindmapI18n = {zh_cn, zh_tw, en, default: en};
export type Translate = (key: keyof typeof zh_cn, args?: (string | number)[]) => string;
