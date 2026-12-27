import {expect, openPreview, openStory, switchToLabel, test} from './fixtures';

for (const theme of ['light', 'dark'] as const) {
    test(`Mindmap retains edits across Controls changes and releases the scene in ${theme} mode`, async ({page}) => {
        const canvas = await openStory(page, 'mindmap', 'editable', theme);
        const tree = canvas.getByRole('tree');
        await expect(tree.getByRole('treeitem')).toHaveCount(21);
        await tree.getByText('任务看板', {exact: true}).dblclick();
        const editor = tree.getByRole('textbox');
        await editor.fill('事项看板');
        await editor.press('Enter');
        const density = page.locator('#control-density');
        await density.selectOption('compact');
        await expect(tree.getByRole('treeitem', {name: '事项看板'})).toHaveCSS('padding-left', '6px');
        await density.selectOption('spacious');
        await expect(tree.getByRole('treeitem', {name: '事项看板'})).toHaveCSS('padding-left', '10px');
        const autoFit = page.locator('#control-autoFit');
        await autoFit.press('Space');
        await expect(autoFit).toBeChecked();
        await canvas.getByRole('button', {name: '放大'}).click();
        await expect(autoFit).not.toBeChecked();
        await canvas.getByRole('button', {name: '更多操作'}).click();
        await canvas.getByRole('menuitem', {name: '适应画布'}).click();
        await page.locator('#control-toolbar').focus();
        await page.keyboard.press('Space');
        await expect(canvas.locator('.mindmap-toolbar')).toHaveCount(0);
        await expect(tree.getByText('事项看板', {exact: true})).toBeVisible();
        await page.locator('#control-readonly').focus();
        await page.keyboard.press('Space');
        await expect(tree).toHaveAccessibleName('只读脑图');
        await tree.locator('[data-id="backlog"] .mindmap-toggle').click();
        await expect(tree.getByRole('treeitem')).toHaveCount(23);
        await page.locator('#control-readonly').focus();
        await page.keyboard.press('Space');
        await expect(tree.getByRole('treeitem')).toHaveCount(21);
        await page.getByRole('tab', {name: /^Actions/}).click();
        await expect(page.getByText('onChange', {exact: true})).toHaveCount(1);
        await switchToLabel(page);
        await expect(tree).toHaveCount(0);
    });

    test(`Mindmap Preact scene edits a title without replacing the owner in ${theme} mode`, async ({page}) => {
        await openPreview(page, 'mindmap', 'custom', theme);
        const team = page.getByRole('treeitem').filter({hasText: '张敏'});
        await team.dblclick();
        const editor = page.getByRole('textbox');
        await expect(editor).toHaveValue('一期');
        await editor.fill('第一阶段');
        await editor.press('Enter');
        await expect(team).toContainText('第一阶段');
        await expect(team.locator('small')).toHaveText('张敏');
    });
}
