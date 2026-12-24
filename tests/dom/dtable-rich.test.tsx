import {render} from '@testing-library/preact';
import {describe, expect, it} from 'vitest';
import {DTable, type CellInfo} from '@zui/dtable/react';
import {rich} from '@zui/dtable/plugins';

const data = [{id: '8', project: 2, name: '售后服务的开发'}];
const project = {name: 'project', map: {2: '企业管理系统'}, link: '/project-view-{project}.html'};

describe('DTable rich cell hints', () => {
    it.each([
        {format: undefined, text: '企业管理系统'},
        {format: '项目：{0}', text: '项目：企业管理系统'},
    ])('uses the displayed link text "$text" for hint=true', ({format, text}) => {
        const cols = [{...project, format, hint: true}, {name: 'name', link: '/task-view-{id}.html', hint: true}];
        const {getByRole} = render(<DTable width={500} cols={cols} data={data} plugins={[rich]} />);
        const link = getByRole('link', {name: text});
        expect(link).toHaveAttribute('href', '/project-view-2.html');
        expect(link.parentElement).toHaveAttribute('title', text);
        expect(getByRole('link', {name: '售后服务的开发'}).parentElement).toHaveAttribute('title', '售后服务的开发');
    });

    it.each([
        {hint: '项目 #{project}', title: '项目 #2'},
        {hint: ({row, col}: CellInfo) => `${col.name} #${row.data?.project}`, title: 'project #2'},
    ])('keeps the custom hint "$title" based on the original row', ({hint, title}) => {
        const {getByRole} = render(<DTable width={300} cols={[{...project, hint}]} data={data} plugins={[rich]} />);
        expect(getByRole('link', {name: '企业管理系统'}).parentElement).toHaveAttribute('title', title);
    });

    it('keeps hints disabled on links and falls back to the original value for HTML', () => {
        const cols = [{...project, hint: false}, {name: 'name', format: '<b>{0}</b>', html: true, hint: true}];
        const {getByRole, getByText} = render(<DTable width={500} cols={cols} data={data} plugins={[rich]} />);
        expect(getByRole('link').parentElement).not.toHaveAttribute('title');
        expect(getByText('售后服务的开发').closest('.dtable-cell-content')).toHaveAttribute('title', '售后服务的开发');
    });
});
