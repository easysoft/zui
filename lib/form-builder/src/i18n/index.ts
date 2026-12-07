import {i18n} from '@zui/core';

const zh_cn = {
    item: '条目',
    addItem: '添加一项',
    addNamed: '添加{name}',
    actions: '操作',
    moveItemUp: '上移第 {index} 个{name}',
    moveItemDown: '下移第 {index} 个{name}',
    moveItem: '移动第 {index} 个{name}（可用上下方向键）',
    removeItem: '删除第 {index} 个{name}',
    validate: {
        required: '“{title}”不能为空',
        minLength: '“{title}”的长度不能少于{min}',
        maxLength: '“{title}”的长度不能超过{max}',
        minCount: '“{title}”的数目不能少于{min}',
        maxCount: '“{title}”的数目不能超过{max}',
        min: '“{title}”不能小于{min}',
        max: '“{title}”不能超过{max}',
        pattern: '“{title}”格式不正确',
        integer: '“{title}”必须是整数',
    },
};

const zh_tw: typeof zh_cn = {
    item: '項目',
    addItem: '新增一項',
    addNamed: '新增{name}',
    actions: '操作',
    moveItemUp: '上移第 {index} 個{name}',
    moveItemDown: '下移第 {index} 個{name}',
    moveItem: '移動第 {index} 個{name}（可用上下方向鍵）',
    removeItem: '刪除第 {index} 個{name}',
    validate: {
        required: '“{title}”不能為空',
        minLength: '“{title}”的長度不能少於{min}',
        maxLength: '“{title}”的長度不能超過{max}',
        minCount: '“{title}”的數目不能少於{min}',
        maxCount: '“{title}”的數目不能超過{max}',
        min: '“{title}”不能小於{min}',
        max: '“{title}”不能超過{max}',
        pattern: '“{title}”格式不正確',
        integer: '“{title}”必須是整數',
    },
};

const en: typeof zh_cn = {
    item: 'item',
    addItem: 'Add item',
    addNamed: 'Add {name}',
    actions: 'Actions',
    moveItemUp: 'Move {name} {index} up',
    moveItemDown: 'Move {name} {index} down',
    moveItem: 'Move {name} {index} (use Up or Down arrow)',
    removeItem: 'Delete {name} {index}',
    validate: {
        required: '"{title}" is required',
        minLength: '"{title}" length must be greater than {min}',
        maxLength: '"{title}" length must be less than {max}',
        minCount: '"{title}" count must be greater than {min}',
        maxCount: '"{title}" count must be less than {max}',
        min: '"{title}" must be greater than {min}',
        max: '"{title}" must be less than {max}',
        pattern: '"{title}" format is incorrect',
        integer: '"{title}" must be an integer',
    },
};

i18n.addLang({
    zh_cn: {
        formBuilder: zh_cn,
    },
    zh_tw: {
        formBuilder: zh_tw,
    },
    en: {
        formBuilder: en,
    },
});

export function getLang(key: string, args?: string | (string | number)[] | Record<string, string | number>, defaultValue?: string) {
    return i18n.getLang(`formBuilder.${key}`, args, defaultValue);
}
