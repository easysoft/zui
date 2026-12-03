import {i18n} from '@zui/core';

const zh_cn = {
    pickerSelect: '选择选项',
    pickerClear: '清除选择',
    pickerClearSearch: '清空搜索',
    pickerRemove: '移除 {0}',
    pickerSearch: '搜索选项',
    selectAll: '全选',
    cancelSelect: '取消选择',
    searchEmptyHint: '无匹配选项',
    createHint: '创建“{0}”',
    loadingHint: '正在加载...',
    exceedLimitHint: '还有 {0} 个选项没有显示，可尝试搜索来查找',
};

const zh_tw: typeof zh_cn = {
    pickerSelect: '選擇選項',
    pickerClear: '清除選擇',
    pickerClearSearch: '清空搜尋',
    pickerRemove: '移除 {0}',
    pickerSearch: '搜尋選項',
    selectAll: '全選',
    cancelSelect: '取消選擇',
    searchEmptyHint: '無匹配選項',
    createHint: '建立“{0}”',
    loadingHint: '正在載入...',
    exceedLimitHint: '還有 {0} 個選項沒有顯示，可嘗試搜索來查找',
};

const en: typeof zh_cn = {
    pickerSelect: 'Select an option',
    pickerClear: 'Clear selection',
    pickerClearSearch: 'Clear search',
    pickerRemove: 'Remove {0}',
    pickerSearch: 'Search options',
    selectAll: 'Select All',
    cancelSelect: 'Cancel Select',
    searchEmptyHint: 'No matching options',
    createHint: 'Create “{0}”',
    loadingHint: 'Loading...',
    exceedLimitHint: 'There are {0} items not displayed, try searching to find',
};

i18n.addLang({zh_cn, zh_tw, en});
