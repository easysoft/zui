// @vitest-environment jsdom

import {act, fireEvent, render, waitFor, within} from '@testing-library/preact';
import {Component, createRef} from 'preact';
import {describe, expect, it, vi} from 'vitest';
import {i18n} from '@zui/core';
import {FormBuilder} from '@zui/form-builder/src/components/form-builder';
import type {FormSchema, FormWidgetMap, JSONSchema, ObjectSchema, TableFormProps} from '@zui/form-builder/src/types';

class InspectableFormBuilder extends FormBuilder {
    fieldSignal(path: string) {
        return this.getFieldSchemaInfo$(path);
    }
}

function createTrackedWidget() {
    const mount = vi.fn();
    const unmount = vi.fn();
    const renderWidget = vi.fn();
    class Widget extends Component<Record<string, unknown>> {
        protected _input = createRef<HTMLInputElement>();

        componentDidMount() {
            mount(this.props.name);
            // Like ZenEditor, this widget only reads its content/configuration on mount.
            this._input.current!.value = String(this.props.content ?? this.props.value ?? '');
            this._input.current!.placeholder = String(this.props.placeholder ?? '');
        }

        componentWillUnmount() {
            unmount(this.props.name);
        }

        render() {
            renderWidget(this.props.name);
            return <input ref={this._input} data-testid={String(this.props.name)} onInput={event => (this.props.onChange as (value: unknown) => void)?.(event.currentTarget.value)} />;
        }
    }
    const widgets: FormWidgetMap = {editor: [Widget]};
    return {Widget, widgets, mount, unmount, renderWidget};
}

describe('FormBuilder schema updates', () => {
    it('keeps equivalent fields and their validation/data state when schema objects are recreated', () => {
        const {widgets, mount, unmount, renderWidget} = createTrackedWidget();
        const ref = createRef<InspectableFormBuilder>();
        const onSchemaChange = vi.fn();
        const onDataChange = vi.fn();
        const makeSchema = (reverseProps = false): FormSchema => ({type: 'object', properties: {
            steps: {type: 'string', widget: 'editor', props: reverseProps ? {placeholder: 'Steps', style: {color: 'red'}} : {style: {color: 'red'}, placeholder: 'Steps'}},
        }});
        const view = render(<InspectableFormBuilder ref={ref} schema={makeSchema()} widgets={widgets} onSchemaChange={onSchemaChange} onDataChange={onDataChange} />);
        const input = view.getByTestId('steps') as HTMLInputElement;
        const fieldSignal = ref.current!.fieldSignal('steps');
        act(() => {
            fireEvent.input(input, {target: {value: 'Draft'}});
            ref.current!.setValidationErrors({steps: 'Server error'});
        });
        input.focus();
        renderWidget.mockClear();
        onDataChange.mockClear();

        view.rerender(<InspectableFormBuilder ref={ref} schema={makeSchema(true)} widgets={widgets} onSchemaChange={onSchemaChange} onDataChange={onDataChange} />);

        expect(view.getByTestId('steps')).toBe(input);
        expect(document.activeElement).toBe(input);
        expect(ref.current!.formData).toEqual({steps: 'Draft'});
        expect(view.getByText('Server error')).toBeInTheDocument();
        expect(mount).toHaveBeenCalledTimes(1);
        expect(unmount).not.toHaveBeenCalled();
        expect(renderWidget).not.toHaveBeenCalled();
        expect(onSchemaChange).not.toHaveBeenCalled();
        expect(onDataChange).not.toHaveBeenCalled();
        expect(ref.current!.fieldSignal('steps')).toBe(fieldSignal);
    });

    it('updates selection toolbars and unrelated fields without remounting editors', () => {
        const {widgets, mount, unmount} = createTrackedWidget();
        const onFocus = vi.fn();
        const makeSchema = (selected: string): FormSchema => ({type: 'object', properties: {
            steps: {type: 'string', widget: 'editor', props: {onFocus}, className: selected === 'steps' ? 'is-selected' : '', extra: selected === 'steps' ? <button>Steps toolbar</button> : undefined},
            browser: {type: 'string', title: selected, extra: selected === 'browser' ? <button>Browser toolbar</button> : undefined},
        }});
        const view = render(<FormBuilder schema={makeSchema('steps')} widgets={widgets} />);
        const input = view.getByTestId('steps');

        view.rerender(<FormBuilder schema={makeSchema('browser')} widgets={widgets} />);
        expect(view.getByText('Browser toolbar')).toBeInTheDocument();
        expect(view.queryByText('Steps toolbar')).not.toBeInTheDocument();
        expect(view.container.querySelector('[z-key="steps"]')).not.toHaveClass('is-selected');
        expect(view.getByTestId('steps')).toBe(input);

        view.rerender(<FormBuilder schema={makeSchema('steps')} widgets={widgets} />);
        expect(view.getByText('Steps toolbar')).toBeInTheDocument();
        expect(view.container.querySelector('[z-key="steps"]')).toHaveClass('is-selected');
        expect(view.getByTestId('steps')).toBe(input);
        expect(mount).toHaveBeenCalledTimes(1);
        expect(unmount).not.toHaveBeenCalled();
    });

    it('refreshes only the configured control when mount-only content/options or widget types change', () => {
        const {widgets, mount, unmount} = createTrackedWidget();
        const ref = createRef<FormBuilder>();
        const makeSchema = (content: string, placeholder: string): FormSchema => ({type: 'object', properties: {
            steps: {type: 'string', widget: 'editor', props: {content, placeholder}},
            other: {type: 'string', widget: 'editor'},
        }});
        const view = render(<FormBuilder ref={ref} schema={makeSchema('First', 'Old')} widgets={widgets} />);
        const first = view.getByTestId('steps');
        const other = view.getByTestId('other');

        view.rerender(<FormBuilder ref={ref} schema={makeSchema('Second', 'New')} widgets={widgets} />);
        expect(view.getByTestId('steps')).not.toBe(first);
        expect(view.getByTestId('steps')).toHaveValue('Second');
        expect(view.getByTestId('steps')).toHaveAttribute('placeholder', 'New');
        expect(view.getByTestId('other')).toBe(other);
        expect(mount.mock.calls).toEqual([['steps'], ['other'], ['steps']]);
        expect(unmount.mock.calls).toEqual([['steps']]);

        act(() => ref.current!.setSchemaByPath('steps', {widget: 'textarea'}));
        expect(view.queryByTestId('steps')).not.toBeInTheDocument();
        expect(view.container.querySelector('textarea')).toBeInTheDocument();
        expect(view.getByTestId('other')).toBe(other);
        expect(unmount.mock.calls).toEqual([['steps'], ['steps']]);
    });

    it('adds, removes, reorders and changes field types while retaining compatible values and signals', () => {
        const {widgets, mount, unmount} = createTrackedWidget();
        const ref = createRef<InspectableFormBuilder>();
        const first: FormSchema = {type: 'object', properties: {
            steps: {type: 'string', widget: 'editor', defaultValue: 'Start'},
            removed: {type: 'string', widget: 'editor'},
            count: {type: 'string', defaultValue: 'Old type'},
        }};
        const view = render(<InspectableFormBuilder ref={ref} schema={first} widgets={widgets} />);
        const input = view.getByTestId('steps');
        const fieldSignal = ref.current!.fieldSignal('steps');
        act(() => {
            fireEvent.input(input, {target: {value: 'Draft'}});
            ref.current!.setValidationErrors({steps: 'Keep', removed: 'Remove', count: 'Old validation'});
        });
        const next: FormSchema = {type: 'object', properties: {
            added: {type: 'string', widget: 'editor', defaultValue: 'New'},
            count: {type: 'integer', defaultValue: 3},
            steps: {...first.properties.steps, type: 'string', defaultValue: 'New default'},
        }};
        view.rerender(<InspectableFormBuilder ref={ref} schema={next} widgets={widgets} />);

        expect([...view.container.querySelectorAll('.form-group')].map(element => element.getAttribute('data-name'))).toEqual(['added', 'count', 'steps']);
        expect(view.getByTestId('steps')).toBe(input);
        expect(ref.current!.fieldSignal('steps')).toBe(fieldSignal);
        expect(ref.current!.fieldSignal('removed')).toBeUndefined();
        expect(ref.current!.formData).toEqual({added: 'New', count: 3, steps: 'Draft'});
        expect(ref.current!.validationErrors).toEqual({steps: [['steps_Error', 'Keep']]});
        expect(mount.mock.calls).toEqual([['steps'], ['removed'], ['added']]);
        expect(unmount.mock.calls).toEqual([['removed']]);
    });

    it('synchronizes patched structure, nested order and root presentation without stale child patches', () => {
        const {widgets} = createTrackedWidget();
        const ref = createRef<FormBuilder>();
        const fields: ObjectSchema['properties'] = {
            first: {type: 'string', widget: 'editor', order: 1},
            second: {type: 'string', widget: 'editor', order: 2},
        };
        const schema: FormSchema = {type: 'object', properties: {group: {type: 'object', properties: fields}}};
        const view = render(<FormBuilder ref={ref} schema={schema} widgets={widgets} />);
        const first = view.getByTestId('group.first');
        act(() => ref.current!.setSchemaByPath('group.second', {order: 0, className: 'patched'}));
        expect([...view.container.querySelectorAll('.form-group')].map(element => element.getAttribute('data-name'))).toEqual(['group.second', 'group.first']);
        expect(view.getByTestId('group.first')).toBe(first);

        act(() => ref.current!.setSchemaByPath('group', {properties: {first: fields.first, third: {type: 'string', defaultValue: 'Third'}}}, false));
        expect(ref.current!.getSchemaByPath('group.second')).toBeUndefined();
        expect(ref.current!.formData).toEqual({group: {first: '', third: 'Third'}});
        expect(view.getByTestId('group.first')).toBe(first);
        act(() => ref.current!.setSchemaByPath('group', {properties: fields}, false));
        expect(ref.current!.getSchemaByPath('group.second')!.className).toBeUndefined();
        act(() => ref.current!.setSchemaByPath('', {title: 'Patched form', displayType: 'horz'}));
        expect(view.getByText('Patched form')).toBeInTheDocument();
        expect(view.container.querySelector('.form-builder-body')).toHaveClass('form-horz');
        expect(schema.properties.group).toEqual({type: 'object', properties: fields});
    });

    it('propagates schema/value changes through cyclic dependencies and validates without recursion', () => {
        const ref = createRef<FormBuilder>();
        const schema: FormSchema = {type: 'object', required: ['source'], properties: {
            source: {type: 'string', title: 'Source', dependencies: ['dependent']},
            dependent: {type: 'string', title: 'Dependent', dependencies: ['source'], placeholder: '{{formData.source}}'},
            indirect: {type: 'string', dependencies: ['dependent'], hint: '{{formBuilder.getSchemaByPath("source").title}}'},
        }};
        const view = render(<FormBuilder ref={ref} schema={schema} autoValidate={{onChange: true}} />);
        act(() => ref.current!.setFieldValue('source', 'Changed'));
        expect(view.getByLabelText('Dependent')).toHaveAttribute('placeholder', 'Changed');
        act(() => ref.current!.setSchemaByPath('source', {title: 'Updated source'}));
        expect(view.getByText('Updated source', {selector: '.form-hint'})).toBeInTheDocument();
        act(() => ref.current!.setFieldValue('source', ''));
        expect(ref.current!.validationErrors.source[0][0]).toBe('required');
        expect(view.container.querySelector('[z-key="source"] .form-item-error')).toBeInTheDocument();
        act(() => ref.current!.setSchemaByPath('', {required: []}, false));
        expect(ref.current!.validationErrors.source).toEqual([]);
        expect(view.getByLabelText('Updated source')).not.toBeRequired();
    });

    it('keeps function closures distinct and updates VNode toolbar handlers', () => {
        const ref = createRef<FormBuilder>();
        const clicked = vi.fn();
        const makeSchema = (label: string): FormSchema => ({type: 'object', properties: {
            action: {type: 'string', extra: <button onClick={() => clicked(label)}>Toolbar</button>, props: {onFocus: () => clicked(label)}},
        }});
        const view = render(<FormBuilder ref={ref} schema={makeSchema('first')} />);
        view.rerender(<FormBuilder ref={ref} schema={makeSchema('second')} />);
        fireEvent.click(view.getByText('Toolbar'));
        fireEvent.focus(view.container.querySelector('input')!);
        expect(clicked.mock.calls).toEqual([['second'], ['second']]);
        act(() => ref.current!.setSchemaByPath('action', {extra: <button onClick={() => clicked('patched')}>Toolbar</button>}));
        fireEvent.click(view.getByText('Toolbar'));
        expect(clicked).toHaveBeenLastCalledWith('patched');
    });

    it('updates readonly/widget options and retains live widget content across value edits', () => {
        const {Widget, mount} = createTrackedWidget();
        const ref = createRef<FormBuilder>();
        const schema: FormSchema = {type: 'object', properties: {steps: {type: 'string', widget: 'editor'}}};
        const mappedWidgets: FormWidgetMap = {editor: ({value}) => [Widget, {content: value}]};
        const view = render(<FormBuilder ref={ref} schema={schema} widgets={mappedWidgets} />);
        const input = view.getByTestId('steps');
        fireEvent.input(input, {target: {value: 'Draft'}});
        expect(view.getByTestId('steps')).toBe(input);
        expect(ref.current!.formData).toEqual({steps: 'Draft'});
        expect(mount).toHaveBeenCalledTimes(1);
        view.rerender(<FormBuilder ref={ref} schema={{...schema, title: 'Readonly form'}} widgets={mappedWidgets} readonly />);
        expect(view.container.querySelector('[z-key="steps"]')).toHaveClass('is-readonly');
        expect(view.getByTestId('steps')).toHaveValue('Draft');
        view.rerender(<FormBuilder ref={ref} schema={schema} widgets={{editor: [Widget, {content: 'Configured'}]}} />);
        expect(view.getByTestId('steps')).toHaveValue('Configured');
    });

    it('preserves array item controls and evaluates schema patches for their template', () => {
        const {widgets, mount} = createTrackedWidget();
        const ref = createRef<FormBuilder>();
        const schema: FormSchema = {type: 'object', properties: {
            rows: {type: 'array', defaultValue: ['First', 'Second'], items: {type: 'string', widget: 'editor'}},
        }};
        const view = render(<FormBuilder ref={ref} schema={schema} widgets={widgets} />);
        const first = view.getByTestId('rows[0]');
        const second = view.getByTestId('rows[1]');
        act(() => ref.current!.setSchemaByPath('rows', {title: 'Rows'}));
        expect(view.getByTestId('rows[0]')).toBe(first);
        expect(view.getByTestId('rows[1]')).toBe(second);
        act(() => ref.current!.setSchemaByPath('rows[]', {props: {placeholder: 'Patched'}}));
        expect(view.getByTestId('rows[0]')).toHaveAttribute('placeholder', 'Patched');
        expect(view.getByTestId('rows[1]')).toHaveAttribute('placeholder', 'Patched');
        expect(ref.current!.formData).toEqual({rows: ['First', 'Second']});
        expect(mount).toHaveBeenCalledTimes(4);
    });

    it('synchronizes direct schema signal updates and disposes the subscription on unmount', () => {
        const {widgets} = createTrackedWidget();
        const ref = createRef<FormBuilder>();
        const onDataChange = vi.fn();
        const schema: FormSchema = {type: 'object', properties: {steps: {type: 'string', widget: 'editor'}}};
        const view = render(<FormBuilder ref={ref} schema={schema} widgets={widgets} onDataChange={onDataChange} />);
        const input = view.getByTestId('steps');
        const schema$ = ref.current!.schema$;
        act(() => {
            schema$.value = {type: 'object', properties: {...schema.properties, added: {type: 'string', defaultValue: 'Added'}}};
        });
        expect(view.getByTestId('steps')).toBe(input);
        expect(ref.current!.formData).toEqual({steps: '', added: 'Added'});
        view.unmount();
        onDataChange.mockClear();
        schema$.value = schema;
        expect(onDataChange).not.toHaveBeenCalled();
    });
});

describe('FormBuilder schema merging', () => {
    it('treats Preact nodes as atomic values while deep-merging schema patches', async () => {
        const originalExtra = <span>Original toolbar</span>;
        const originalProps = {style: {color: 'red'}};
        const schema: FormSchema = {
            type: 'object',
            properties: {
                product: {
                    type: 'string',
                    title: 'Product',
                    extra: originalExtra,
                    props: originalProps,
                },
            },
        };
        const formBuilderRef = createRef<FormBuilder>();
        const view = render(<FormBuilder ref={formBuilderRef} schema={schema} />);

        expect(view.getByText('Original toolbar')).toBeInTheDocument();
        expect(formBuilderRef.current!.getSchemaByPath('product')!.extra).toBe(originalExtra);

        const patchedExtra = <span>Patched toolbar</span>;
        formBuilderRef.current!.setSchemaByPath('product', {
            extra: patchedExtra,
            props: {style: {backgroundColor: 'blue'}},
        } as Partial<JSONSchema>);

        const mergedSchema = formBuilderRef.current!.getSchemaByPath('product')!;
        expect(mergedSchema.extra).toBe(patchedExtra);
        expect(mergedSchema.props).toEqual({
            style: {
                color: 'red',
                backgroundColor: 'blue',
            },
        });
        expect(schema.properties.product.props).toBe(originalProps);
        expect(originalProps).toEqual({style: {color: 'red'}});
        await waitFor(() => expect(view.getByText('Patched toolbar')).toBeInTheDocument());
    });
});

describe('FormBuilder object arrays', () => {
    const contact: ObjectSchema = {type: 'object', title: '联系人', required: ['name'], properties: {
        name: {type: 'string', title: '姓名', autoTrim: true},
        details: {type: 'object', properties: {
            tags: {type: 'array', widget: 'stringList', defaultValue: ['工作']},
        }},
    }};
    const schema: FormSchema = {type: 'object', properties: {
        contacts: {type: 'array', title: '联系人列表', items: contact},
    }};

    it('adds independent defaults to an empty array and applies count limits to the controls and validation', () => {
        const ref = createRef<FormBuilder>();
        const view = render(<FormBuilder ref={ref} schema={schema} />);
        const add = view.getByRole('button', {name: '添加联系人'});
        act(() => ref.current!.setSchemaByPath('contacts', {min: 1, max: 2}));
        expect(ref.current!.validateField('contacts')[0][0]).toBe('minCount');
        fireEvent.click(add);
        expect(view.getByRole('button', {name: '删除第 1 个联系人'})).toBeDisabled();
        expect(view.getByRole('button', {name: /^移动/})).toBeDisabled();
        fireEvent.click(add);
        const rows = ref.current!.formData.contacts as {name: string; details: {tags: string[]}}[];
        expect(rows).toEqual(Array(2).fill({name: '', details: {tags: ['工作']}}));
        expect(rows[0].details.tags).not.toBe(rows[1].details.tags);
        expect(add).toBeDisabled();
        act(() => expect(ref.current!.validate()).toBe(false));
        expect(Object.keys(ref.current!.validationErrors)).toEqual(['contacts[0].name', 'contacts[1].name']);
        expect(view.container.querySelector('[z-key="contacts[1].name"] .form-item-error')).toHaveTextContent('姓名');
        fireEvent.click(view.getByRole('button', {name: '删除第 1 个联系人'}));
        expect(ref.current!.formData.contacts).toHaveLength(1);
        expect(ref.current!.validationErrors['contacts[1].name']).toBeUndefined();
        act(() => ref.current!.setSchemaByPath('contacts', {min: 0, max: 0}));
        expect(ref.current!.validateField('contacts')[0][0]).toBe('maxCount');
        fireEvent.click(view.getByRole('button', {name: '删除第 1 个联系人'}));
        expect(ref.current!.formData.contacts).toEqual([]);
        expect(add).toBeDisabled();
    });

    it('shares indexed edits, dependent fields, nested arrays and submitted data with the parent', () => {
        const ref = createRef<FormBuilder>();
        const grouped: FormSchema = {type: 'object', properties: {
            groups: {type: 'array', items: {type: 'object', properties: {
                members: {type: 'array', items: {type: 'object', title: '成员', properties: {
                    name: {type: 'string', title: '姓名', autoTrim: true},
                    note: {type: 'string', title: '备注', dependencies: ['groups[].members[].name'], hint: '{{formData.groups[0].members[0].name}}'},
                }}},
            }}},
            summary: {type: 'string', title: '摘要', dependencies: ['groups[].members[].name'], hint: '{{formData.groups[0].members.map(member => member.name).join(",")}}'},
        }};
        const defaultData = {groups: [{id: 9, members: [{name: '原名', id: 17}]}]};
        const onFieldChange = vi.fn((path: string, value: unknown) => path.endsWith('.name') ? {[path.replace(/\.name$/, '.note')]: value} : undefined);
        const onDataChange = vi.fn();
        const onSubmit = vi.fn(() => false);
        const view = render(
            <FormBuilder
                ref={ref}
                schema={grouped}
                defaultData={defaultData}
                component="form"
                formName="json"
                onFieldChange={onFieldChange}
                onDataChange={onDataChange}
                onSubmit={onSubmit}
            />,
        );
        fireEvent.change(view.getByLabelText('姓名'), {target: {value: '  新名  '}});
        expect(onFieldChange).toHaveBeenLastCalledWith('groups[0].members[0].name', '新名', '原名');
        expect(view.getByLabelText('备注')).toHaveValue('新名');
        expect(view.container.querySelector('[z-key="groups[0].members[0].note"] .form-hint')).toHaveTextContent('新名');
        expect(view.container.querySelector('[z-key="summary"] .form-hint')).toHaveTextContent('新名');
        fireEvent.click(view.getByRole('button', {name: '添加成员'}));
        expect(view.container.querySelector('[z-key="summary"] .form-hint')).toHaveTextContent('新名,');
        const expected = {groups: [{id: 9, members: [{name: '新名', note: '新名', id: 17}, {name: '', note: ''}]}], summary: ''};
        expect(ref.current!.formData).toEqual(expected);
        expect(defaultData.groups[0].members).toEqual([{name: '原名', id: 17}]);
        expect(onDataChange.mock.lastCall?.[0]).toEqual(expected);
        expect(view.container.querySelector('[name="json"]')).toHaveValue(JSON.stringify(ref.current!.formData));
        fireEvent.submit(view.container.querySelector('form')!);
        expect(onSubmit).toHaveBeenCalledWith(expect.anything(), expected);
    });

    it('moves mounted widgets and server errors with the row, including after an immutable field edit', async () => {
        const {widgets, mount, unmount} = createTrackedWidget();
        const ref = createRef<FormBuilder>();
        const editors: FormSchema = {type: 'object', properties: {
            contacts: {type: 'array', items: {type: 'object', title: '联系人', properties: {
                name: {type: 'string', widget: 'editor', required: '{{value === "B"}}' as unknown as boolean},
            }}},
        }};
        let veto = false;
        const onFieldChange = vi.fn(() => !veto);
        const view = render(<FormBuilder ref={ref} schema={editors} widgets={widgets} defaultData={{contacts: [{name: 'A'}, {name: 'B'}]}} onFieldChange={onFieldChange} />);
        const first = view.getByTestId('contacts[0].name');
        const firstRow = first.closest('li')!;
        const handle = within(firstRow).getByRole('button', {name: /^移动/});
        fireEvent.input(first, {target: {value: 'Edited'}});
        act(() => ref.current!.setValidationErrors({'contacts[0].name': 'Server error'}));
        handle.focus();
        veto = true;
        fireEvent.keyDown(handle, {key: 'ArrowDown'});
        fireEvent.click(within(firstRow).getByRole('button', {name: /^删除/}));
        fireEvent.click(view.getByRole('button', {name: '添加联系人'}));
        expect(view.getByTestId('contacts[0].name')).toBe(first);
        const before = [{name: 'Edited'}, {name: 'B'}];
        expect(ref.current!.formData.contacts).toEqual(before);
        veto = false;
        fireEvent.keyDown(handle, {key: 'ArrowDown'});
        await Promise.resolve();
        expect(document.activeElement === handle).toBe(true);
        expect(onFieldChange).toHaveBeenLastCalledWith('contacts', [before[1], before[0]], before);
        expect(view.getByTestId('contacts[1].name')).toBe(first);
        expect(view.container.querySelector('[z-key="contacts[1].name"] .form-item-error')).toHaveTextContent('Server error');
        expect(mount).toHaveBeenCalledTimes(2);
        expect(unmount).not.toHaveBeenCalled();
        fireEvent.click(view.getByRole('button', {name: '删除第 1 个联系人'}));
        expect(view.getByTestId('contacts[0].name')).toBe(first);
        expect(ref.current!.getFieldValidationErrors('contacts[0].name')[0][1]).toBe('Server error');
        expect(unmount).toHaveBeenCalledTimes(1);
    });

    it('applies template patches and inherited readonly/disabled state to actual rows', () => {
        const ref = createRef<FormBuilder>();
        const initial = {contacts: [{name: 'A'}, {name: 'B'}]};
        const view = render(<FormBuilder ref={ref} schema={schema} defaultData={initial} />);
        act(() => ref.current!.setSchemaByPath('contacts[].name', {title: '新姓名', placeholder: '填入姓名'}));
        expect(view.getAllByLabelText('新姓名')).toHaveLength(2);
        expect(view.getAllByPlaceholderText('填入姓名')).toHaveLength(2);
        act(() => ref.current!.setSchemaByPath('contacts', {disabled: true}));
        for (const input of view.getAllByLabelText('新姓名')) {
            expect(input).toBeDisabled();
        }
        expect(view.getByRole('button', {name: '添加联系人'})).toBeDisabled();
        expect(view.getByRole('button', {name: /移动第 1/})).toBeDisabled();
        act(() => ref.current!.setSchemaByPath('contacts', {disabled: false}));
        view.rerender(<FormBuilder ref={ref} schema={schema} defaultData={initial} readonly />);
        expect(view.getAllByLabelText('新姓名')[0]).toHaveAttribute('readonly');
        expect(view.getByRole('button', {name: /删除第 2/})).toBeDisabled();
    });

    it('opens a collapsed array to reveal the first invalid field', () => {
        const ref = createRef<FormBuilder>();
        const collapsed: FormSchema = {type: 'object', properties: {
            contacts: {type: 'array', title: '联系人列表', items: contact, collapsed: true},
        }};
        const view = render(<FormBuilder ref={ref} schema={collapsed} defaultData={{contacts: [{}]}} />);
        const group = view.container.querySelector('[z-key="contacts"] > details')!;
        expect(group).not.toHaveAttribute('open');
        act(() => expect(ref.current!.validate()).toBe(false));
        expect(group).toHaveAttribute('open');
        expect(view.container.querySelector('[z-key="contacts[0].name"] .form-item-error')).toHaveTextContent('姓名');
    });

    it('accepts whole-array updates and keeps concrete indexed values in the submitted object', () => {
        const ref = createRef<FormBuilder>();
        const view = render(<FormBuilder ref={ref} schema={schema} />);
        const duplicate = {name: '相同'};
        act(() => ref.current!.setFieldValue('contacts[]', [duplicate, duplicate]));
        const names = view.getAllByLabelText('姓名', {exact: false});
        expect(names).toHaveLength(2);
        act(() => {
            ref.current!.setFieldValue('contacts[1]', {name: '替换'});
            ref.current!.setFieldValue('contacts[8].name', '越界');
        });
        expect(view.getAllByLabelText('姓名', {exact: false})[0]).toBe(names[0]);
        expect(view.getAllByLabelText('姓名', {exact: false})[1]).toHaveValue('替换');
        expect(ref.current!.formData).toEqual({contacts: [
            {name: '相同', details: {tags: ['工作']}},
            {name: '替换', details: {tags: ['工作']}},
        ]});
        act(() => ref.current!.setFieldValue('contacts', []));
        expect(view.queryByLabelText(/姓名/)).not.toBeInTheDocument();
    });

    it('uses the array title or the localized add-item label when the item has no title', () => {
        const language = i18n.getCode();
        const unnamed: FormSchema = {type: 'object', properties: {rows: {type: 'array', items: {type: 'object', properties: {}}}}};
        try {
            for (const [code, label] of [['zh_cn', '添加一项'], ['zh_tw', '新增一項'], ['en', 'Add item']]) {
                i18n.setCode(code);
                const view = render(<FormBuilder schema={unnamed} />);
                expect(view.getByRole('button', {name: label})).toBeEnabled();
                view.unmount();
            }
            const view = render(<FormBuilder schema={{type: 'object', properties: {rows: {...unnamed.properties.rows, title: 'Contact'}}}} />);
            expect(view.getByRole('button', {name: 'Add Contact'})).toBeEnabled();
        } finally {
            i18n.setCode(language);
        }
    });
});

describe('FormBuilder tableform', () => {
    const items: ObjectSchema = {type: 'object', title: '条件', properties: {
        threshold: {type: 'integer', title: '阈值', widget: 'input', defaultValue: 2, order: 2},
        code: {type: 'string', order: 1},
        id: {type: 'string', hidden: true, order: 0},
    }};
    const schema: FormSchema = {type: 'object', properties: {
        conditions: {type: 'array', title: '通过条件', widget: 'tableform', items},
    }};

    it('uses the configured Button props and action icons only in table mode', () => {
        const ref = createRef<FormBuilder>();
        const props: TableFormProps = {
            addBtn: {text: '追加规则', icon: 'plus', type: 'primary', size: 'lg', hint: '增加一行'},
            removeBtnIcon: 'i-minus',
            moveUpBtnIcon: {className: 'chevron-up'},
            moveDownBtnIcon: 'chevron-down',
        };
        const tableSchema: FormSchema = {type: 'object', properties: {
            conditions: {type: 'array', widget: 'tableform', items, props},
        }};
        const view = render(<FormBuilder ref={ref} schema={tableSchema} />);
        const button = (name: string) => view.getByRole('button', {name});
        const add = button('追加规则');
        expect(add).toHaveClass('primary', 'size-lg');
        expect(add).toHaveAttribute('title', '增加一行');
        expect(add.querySelector('i')).toHaveClass('icon-plus');
        fireEvent.click(add);
        expect(button('删除第 1 个条件').querySelector('i')).toHaveClass('i-minus');
        expect(button('上移第 1 个条件').querySelector('i')).toHaveClass('chevron-up');
        expect(button('下移第 1 个条件').querySelector('i')).toHaveClass('icon-chevron-down');
        expect(button('下移第 1 个条件').querySelector('i')).toHaveAttribute('aria-hidden', 'true');

        act(() => ref.current!.setSchemaByPath('conditions', {props: {removeBtnIcon: 'i-minus'}}, false));
        expect(button('添加条件').querySelector('i')).toHaveClass('i-plus');
        expect(button('上移第 1 个条件').querySelector('i')).toHaveClass('i-arrow-up');
        expect(button('下移第 1 个条件').querySelector('i')).toHaveClass('i-arrow-down');
        act(() => ref.current!.setSchemaByPath('conditions', {widget: undefined, props}));
        expect(button('添加条件').querySelector('i')).toHaveClass('i-plus');
        expect(button('删除第 1 个条件').querySelector('i')).toHaveClass('i-trash');
    });

    it('composes a custom add button with the array limits and read-only state', () => {
        const ref = createRef<FormBuilder>();
        const onClick = vi.fn().mockImplementationOnce((event: MouseEvent) => event.preventDefault());
        const props: TableFormProps = {addBtn: {text: '', icon: 'i-plus', onClick, disabled: true}};
        const tableSchema: FormSchema = {type: 'object', properties: {
            conditions: {type: 'array', widget: 'tableform', items, props, max: 1},
        }};
        const view = render(<FormBuilder ref={ref} schema={tableSchema} />);
        const add = view.getByRole('button', {name: '添加条件'});
        expect(add).toBeDisabled();
        act(() => ref.current!.setSchemaByPath('conditions', {props: {addBtn: {disabled: false}}}));
        fireEvent.click(add);
        expect(ref.current!.formData.conditions).toHaveLength(0);
        fireEvent.click(add);
        expect(onClick).toHaveBeenCalledTimes(2);
        expect(ref.current!.formData.conditions).toHaveLength(1);
        expect(add).toBeDisabled();
        act(() => ref.current!.setSchemaByPath('conditions', {max: 3, readonly: true}));
        expect(add).toBeDisabled();
    });

    it('marks required columns consistently with the fields in each row', () => {
        const ref = createRef<FormBuilder>();
        const columns: ObjectSchema = {type: 'object', required: ['name', 'note'], properties: {
            name: {type: 'string'},
            note: {type: 'string', required: false},
            details: {type: 'object', required: ['city'], properties: {city: {type: 'string'}}},
            code: {type: 'string', required: '{{value === "yes"}}' as unknown as boolean},
        }};
        const view = render(<FormBuilder ref={ref} schema={{type: 'object', properties: {rows: {type: 'array', widget: 'tableform', items: columns}}}} />);
        const table = within(view.getByRole('table'));
        const header = (name: string) => table.getByRole('columnheader', {name});

        expect(header('name')).toHaveTextContent('*');
        expect(header('note')).not.toHaveTextContent('*');
        expect(header('details')).not.toHaveTextContent('*');
        expect(header('code')).not.toHaveTextContent('*');
        act(() => ref.current!.setFieldValue('rows', [{code: 'yes'}, {code: ''}]));
        const [first, second] = table.getAllByRole('textbox', {name: 'code'});
        expect(first).toBeRequired();
        expect(second).not.toBeRequired();
        expect(header('code')).not.toHaveTextContent('*');
        fireEvent.change(second, {target: {value: 'yes'}});
        expect(header('code')).toHaveTextContent('*');
        expect(table.getAllByRole('textbox', {name: 'code'})[1]).toBeRequired();
    });

    it('renders schema columns in order for empty arrays and applies defaults, limits and read-only state', () => {
        const ref = createRef<FormBuilder>();
        const view = render(<FormBuilder ref={ref} schema={schema} />);
        const table = within(view.getByRole('table', {name: '通过条件'}));
        const add = view.getByRole('button', {name: '添加条件'});
        expect(table.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['code', '阈值', '操作']);
        expect(table.getAllByRole('row')).toHaveLength(1);
        act(() => ref.current!.setSchemaByPath('conditions', {min: 1, max: 2}));
        fireEvent.click(add);
        expect(table.getByRole('textbox', {name: 'code'})).toHaveValue('');
        expect(table.getByRole('spinbutton', {name: '阈值'})).toHaveValue(2);
        expect(table.getAllByRole('cell')).toHaveLength(3);
        expect(table.getAllByRole('button').every(button => button.matches(':disabled'))).toBe(true);
        fireEvent.click(add);
        expect(add).toBeDisabled();
        expect(table.getByRole('button', {name: '上移第 1 个条件'})).toBeDisabled();
        expect(table.getByRole('button', {name: '下移第 2 个条件'})).toBeDisabled();
        expect(table.getByRole('button', {name: '上移第 2 个条件'})).toBeEnabled();
        act(() => ref.current!.setSchemaByPath('conditions', {readonly: true, max: 3}));
        expect(table.getAllByRole('spinbutton')[0]).toHaveAttribute('readonly');
        expect(table.getAllByRole('button').every(button => button.matches(':disabled'))).toBe(true);
        expect(add).toBeDisabled();
    });

    it('preserves the edited control, row error and keyboard focus across cancelled and accepted row actions', async () => {
        const ref = createRef<FormBuilder>();
        let veto = false;
        const onFieldChange = vi.fn(() => !veto);
        const onSubmit = vi.fn(() => false);
        const defaultData = {conditions: [{code: 'A'}, {code: 'B'}]};
        const view = render(
            <FormBuilder ref={ref} component="form" schema={schema} defaultData={defaultData} onFieldChange={onFieldChange} onSubmit={onSubmit} />,
        );
        const table = within(view.getByRole('table'));
        const first = table.getAllByRole('textbox', {name: 'code'})[0];
        fireEvent.change(first, {target: {value: 'Edited'}});
        expect(onFieldChange).toHaveBeenLastCalledWith('conditions[0].code', 'Edited', 'A');
        act(() => ref.current!.setValidationErrors({'conditions[0].code': '校验失败'}));
        const down = table.getByRole('button', {name: '下移第 1 个条件'});
        down.focus();
        veto = true;
        fireEvent.click(down);
        fireEvent.click(table.getByRole('button', {name: '删除第 1 个条件'}));
        expect(table.getAllByRole('textbox', {name: 'code'})[0]).toBe(first);
        expect(ref.current!.formData.conditions).toHaveLength(2);
        veto = false;
        const before = ref.current!.formData.conditions as object[];
        fireEvent.click(down);
        await Promise.resolve();
        expect(onFieldChange).toHaveBeenLastCalledWith('conditions', [before[1], before[0]], before);
        expect(document.activeElement === table.getByRole('button', {name: '上移第 2 个条件'})).toBe(true);
        expect(table.getAllByRole('textbox', {name: 'code'})[1]).toBe(first);
        expect(within(first.closest('tr')!).getByText('校验失败')).toBeVisible();
        fireEvent.click(table.getByRole('button', {name: '上移第 2 个条件'}));
        expect(table.getAllByRole('textbox', {name: 'code'})[0]).toBe(first);
        const remove = table.getByRole('button', {name: '删除第 2 个条件'});
        remove.focus();
        fireEvent.click(remove);
        await Promise.resolve();
        expect(document.activeElement === table.getByRole('button', {name: '删除第 1 个条件'})).toBe(true);
        fireEvent.submit(view.container.querySelector('form')!);
        expect(onSubmit).toHaveBeenCalledWith(expect.anything(), {conditions: [before[0]]});
    });
});
