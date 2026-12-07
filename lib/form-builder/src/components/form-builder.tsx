import {isValidElement, type ComponentType, type RenderableProps} from 'preact';
import {type ClassNameLike, type ComponentChildren, computed, CustomContent, HElement, mergeProps, ReadonlySignal, Signal, effect, $, signal, batch, untracked} from '@zui/core';
import {Toolbar} from '@zui/toolbar/react';
import {Picker} from '@zui/picker/react';
import type {FormBuilderOptions, FormSchema, FormWidgetMap, JSONSchema, FieldSchemaInfo, FormWidgetSetting, FormWidgetSettingDefinition, ObjectSchema, FormValidateRulePattern, StringSchema} from '../types';
import {SchemaRenderer} from './schema-renderer';
import {getLang} from '../i18n';
import {isSchemaEqual} from '../helpers/is-schema-equal';
import {createRow, fieldPaths, parentFieldPath, readFieldValue, schemaPath, writeFieldValue} from '../helpers/field-data';

function mergeSchema<T>(...sources: unknown[]): T {
    function mergeValue(target: unknown, source: unknown): unknown {
        if (isValidElement(source) || (!Array.isArray(source) && !$.isPlainObject(source))) {
            return source;
        }
        const result = Array.isArray(source)
            ? (Array.isArray(target) ? [...target] : [])
            : ($.isPlainObject(target) && !isValidElement(target) ? {...target} : {});
        const resultMap = result as unknown as Record<string, unknown>;
        const sourceMap = source as unknown as Record<string, unknown>;
        Object.keys(sourceMap).forEach((key) => {
            resultMap[key] = mergeValue(resultMap[key], sourceMap[key]);
        });
        return result;
    }

    return sources.reduce((result, source) => {
        return source === undefined || source === null ? result : mergeValue(result, source);
    }, {}) as T;
}

export class FormBuilder extends HElement<FormBuilderOptions> {
    static readonly NAME = 'FormBuilder';

    static defaultProps: Partial<FormBuilderOptions> = {
        autoValidate: {
            onChange: 'removeErrors',
            onSubmit: true,
        },
    };

    protected _schema$: Signal<FormSchema>;

    protected _dataMap$: Signal<Record<string, unknown>>;

    protected _validationErrors$: Signal<Record<string, [code: string, error: string][]>>;

    protected _schemaPatches$: Signal<Record<string, Partial<JSONSchema>>>;

    protected _formData$: ReadonlySignal<Record<string, unknown>>;

    protected _formDataEffect: () => void;

    protected _lastFormData: Record<string, unknown>;

    protected _schemaMap$: ReadonlySignal<Record<string, JSONSchema>>;

    protected _schemaEffect: () => void;

    protected _map = new Map<string, Signal<FieldSchemaInfo>>();

    private _rowKeys = new WeakMap<object, number>();

    private _nextRowKey = 0;

    private _getRowKey = (row: object) => {
        let key = this._rowKeys.get(row);
        if (key === undefined) {
            key = ++this._nextRowKey;
            this._rowKeys.set(row, key);
        }
        return key;
    };

    private _keepRowKey = (previous: object, next: object) => {
        const key = this._rowKeys.get(previous);
        if (key !== undefined) {
            this._rowKeys.set(next, key);
        }
    };

    constructor(props: FormBuilderOptions) {
        super(props);
        this._schema$ = signal(props.schema);

        const dataMap = FormBuilder.buildDataMap(props.schema, props.defaultData);
        this._dataMap$ = signal(dataMap);
        this._schemaPatches$ = signal({});
        this._validationErrors$ = signal({});

        this._formData$ = computed(() => {
            return FormBuilder.buildFormData(this._dataMap$.value);
        });
        this._lastFormData = FormBuilder.buildFormData(dataMap);

        this._schemaMap$ = computed(() => {
            const map: Record<string, JSONSchema> = {};
            const schemaPatches = this._schemaPatches$.value;
            const visit = (schema: JSONSchema, path: string): JSONSchema => {
                const merged = mergeSchema<JSONSchema>({...schema, ...schemaPatches[path]});
                map[path] = merged;
                if (merged.type === 'object') {
                    for (const key of Object.keys(merged.properties)) {
                        merged.properties[key] = visit(merged.properties[key], path ? `${path}.${key}` : key);
                    }
                } else if (merged.type === 'array' && merged.items) {
                    merged.items = visit(merged.items, `${path}[]`);
                }
                return merged;
            };
            visit(this.schema, '');
            return map;
        });

        let previousSchemaMap: Record<string, JSONSchema> = {};
        this._schemaEffect = effect(() => {
            const schemaMap = this.schemaMap;
            untracked(() => this._updateMap(previousSchemaMap));
            previousSchemaMap = schemaMap;
        });

        this._formDataEffect = effect(() => {
            const lastFormData = this._lastFormData;
            this._lastFormData = this._formData$.value;
            this.props.onDataChange?.call(this, this._formData$.value, lastFormData);
        });
    }

    get schema$() {
        return this._schema$;
    }

    get schema() {
        return this._schema$.value;
    }

    get formData() {
        return this._formData$.value;
    }

    get schemaMap() {
        return this._schemaMap$.value;
    }

    get validationErrors() {
        return this._validationErrors$.value;
    }

    componentDidMount(): void {
        super.componentDidMount();
        this.props.afterRender?.call(this, true);
    }

    componentDidUpdate(previousProps: Readonly<FormBuilderOptions>): void {
        if (!isSchemaEqual(previousProps.schema, this.props.schema)) {
            const oldSchema = this._schema$.value;
            batch(() => {
                this._schema$.value = this.props.schema;
                this._schemaPatches$.value = {};
            });
            this.props.onSchemaChange?.call(this, this.props.schema, oldSchema);
        }
        if (previousProps.readonly !== this.props.readonly || !isSchemaEqual(previousProps.widgets, this.props.widgets)) {
            batch(() => this._updateFieldInfos(this._map.keys()));
        }
        this.props.afterRender?.call(this, false);
    }

    componentWillUnmount(): void {
        this._schemaEffect();
        this._formDataEffect();
        super.componentWillUnmount();
    }

    getSchemaByPath(path: string): JSONSchema | undefined {
        return this.schemaMap[path];
    }

    setSchemaByPath(path: string, fieldSchema: Partial<JSONSchema>, deepMerge = true) {
        const schema = this.getSchemaByPath(path);
        if (!schema) {
            return;
        }
        const schemaPatches = this._schemaPatches$.value;
        const merged = deepMerge ? mergeSchema<JSONSchema>(schema, fieldSchema) : {...schema, ...fieldSchema};
        const patch = {...schemaPatches[path]};
        for (const key of Object.keys(fieldSchema)) {
            (patch as Record<string, unknown>)[key] = (merged as unknown as Record<string, unknown>)[key];
        }
        batch(() => {
            this._schemaPatches$.value = {...schemaPatches, [path]: patch};
            const paths = this.schemaMap;
            const patches = this._schemaPatches$.value;
            const retainedPatches = Object.fromEntries(Object.entries(patches).filter(([key]) => paths[key]));
            if (Object.keys(retainedPatches).length !== Object.keys(patches).length) {
                this._schemaPatches$.value = retainedPatches;
            }
        });
    }

    private _dataPath(path: string) {
        // Earlier structured arrays exposed their entire value under the template key.
        return path.endsWith('[]') && this.schemaMap[schemaPath(path.slice(0, -2))]?.type === 'array' ? path.slice(0, -2) : path;
    }

    private _prepareValue(path: string, schema: JSONSchema | undefined, value: unknown, previous: unknown) {
        if (schema?.type === 'object' && path.includes('[')) {
            return createRow(schema, value, FormBuilder.typeDefaultValueMap);
        }
        const items = schema?.type === 'array' ? schema.items : undefined;
        if (items?.type !== 'object' || !Array.isArray(value)) {
            return value;
        }
        const retained = new Set(Array.isArray(previous) ? previous : []);
        return value.map(row => retained.delete(row) ? row : createRow(items, row, FormBuilder.typeDefaultValueMap));
    }

    private _moveRowErrors(path: string, positions: (number | undefined)[]) {
        const errors = this.validationErrors;
        const next: typeof errors = {};
        let changed = false;
        for (const [field, messages] of Object.entries(errors)) {
            const match = field.startsWith(`${path}[`) && /^\[(\d+)\](.*)$/.exec(field.slice(path.length));
            if (!match) {
                next[field] = messages;
                continue;
            }
            const index = positions[Number(match[1])];
            if (index !== Number(match[1])) {
                changed = true;
            }
            if (index !== undefined) {
                const newField = `${path}[${index}]${match[2]}`;
                next[newField] = messages;
            }
        }
        if (changed) {
            this._validationErrors$.value = next;
        }
    }

    private _refreshArrayRows(path: string, items: JSONSchema, previous: unknown, value: unknown, refresh: Set<string>, changes: Set<string>) {
        const rows: unknown[] = Array.isArray(value) ? value : [];
        const oldRows: unknown[] = Array.isArray(previous) ? previous : [];
        const positions = new Map(rows.map((row, index) => [row, index]));
        this._moveRowErrors(path, oldRows.map((row, index) => items.type === 'object' ? positions.get(row) : (index < rows.length ? index : undefined)));

        const retained = new Set(oldRows);
        const active = new Set<string>();
        for (const [index, row] of rows.entries()) {
            if (index < oldRows.length && Object.is(oldRows[index], row)) {
                continue;
            }
            const isNew = items.type === 'object' ? !retained.has(row) : !Object.is(oldRows[index], row);
            for (const child of fieldPaths(items, row, `${path}[${index}]`)) {
                active.add(child);
                refresh.add(child);
                if (isNew) {
                    changes.add(child);
                }
            }
        }
        for (const [index, row] of oldRows.entries()) {
            if (index < rows.length && Object.is(rows[index], row)) {
                continue;
            }
            for (const child of fieldPaths(items, row, `${path}[${index}]`)) {
                if (!active.has(child)) {
                    this._map.delete(child);
                    refresh.add(child);
                }
            }
        }
    }

    setFieldValue = (path: string, value: unknown) => {
        const dataPath = this._dataPath(path);
        if (dataPath.includes('[]')) {
            return;
        }
        const info = this.getFieldSchemaInfo(dataPath);
        if (!info && dataPath !== schemaPath(dataPath)) {
            return;
        }
        const autoTrim = (info?.schema as StringSchema | undefined)?.autoTrim;
        if (autoTrim && typeof value === 'string') {
            if (autoTrim === 'start') {
                value = value.trimStart();
            } else if (autoTrim === 'end') {
                value = value.trimEnd();
            } else {
                value = value.trim();
            }
        }
        const dataMap = this._dataMap$.value;
        const oldValue = readFieldValue(dataMap, dataPath);
        if (oldValue === value) {
            return;
        }
        value = this._prepareValue(dataPath, info?.schema, value, oldValue);
        const result = this.props.onFieldChange?.call(this, path, value, oldValue);
        if (result === false) {
            return;
        }
        batch(() => {
            const changes = {
                [path]: value,
                ...(typeof result === 'object' ? result : {}),
            };
            const next = {...this._dataMap$.value};
            const previousErrors = this.validationErrors;
            const changedPaths = new Set<string>();
            const refreshPaths = new Set<string>();
            for (const [name, input] of Object.entries(changes)) {
                const field = this._dataPath(name);
                if (field.includes('[]')) {
                    continue;
                }
                const schema = this.schemaMap[schemaPath(field)];
                const previous = readFieldValue(next, field);
                const change = name === path && input === value ? value : this._prepareValue(field, schema, input, previous);
                writeFieldValue(next, field, change, this._keepRowKey);
                changedPaths.add(field);
                // Expressions can depend on the row or on the complete array.
                const ancestors: string[] = [];
                let parent = field;
                while (parent.includes('[')) {
                    parent = parentFieldPath(parent);
                    ancestors.push(parent);
                }
                for (const ancestor of ancestors.reverse()) {
                    refreshPaths.add(ancestor);
                }
                if (schema?.type === 'array' && schema.items) {
                    refreshPaths.add(field);
                    this._refreshArrayRows(field, schema.items, previous, change, refreshPaths, changedPaths);
                } else if (schema?.type === 'object' && field.includes('[')) {
                    const active = new Set(fieldPaths(schema, change, field));
                    for (const child of fieldPaths(schema, previous, field)) {
                        if (!active.has(child)) {
                            this._map.delete(child);
                            refreshPaths.add(child);
                        }
                    }
                    const errors = this.validationErrors;
                    const retained = Object.entries(errors).filter(([key]) => key !== field && !key.startsWith(`${field}.`));
                    if (retained.length !== Object.keys(errors).length) {
                        this._validationErrors$.value = Object.fromEntries(retained);
                    }
                    for (const child of active) {
                        changedPaths.add(child);
                    }
                }
            }
            this._dataMap$.value = next;
            const updatedPaths = this._updateFieldInfos([...refreshPaths, ...changedPaths], previousErrors);
            const {autoValidate} = this.props;
            if (autoValidate?.onChange) {
                for (const fieldPath of updatedPaths) {
                    // Moving rows refreshes their indexed fields without clearing their errors.
                    if (refreshPaths.has(fieldPath) && !changedPaths.has(fieldPath)) {
                        continue;
                    }
                    if (autoValidate.onChange === 'removeErrors') {
                        if (this.validationErrors[fieldPath]?.length) {
                            this._validationErrors$.value = {...this.validationErrors, [fieldPath]: []};
                        }
                    } else {
                        this.validateField(fieldPath);
                    }
                }
            }
        });
    };

    validateField(pathOrSchemaInfo: string | FieldSchemaInfo, options?: {skipUpdate?: boolean; value?: unknown}): [code: string, error: string][] {
        const info = typeof pathOrSchemaInfo === 'string' ? this.getFieldSchemaInfo(pathOrSchemaInfo) : pathOrSchemaInfo;
        const type = info?.schema.type;
        if (!type || type === 'object') {
            return [];
        }
        const {schema} = info;
        const value = options?.value ?? info.value;
        const formatError = (code: string): [code: string, error: string] => {
            return [code, getLang(`validate.${code}`, schema as unknown as Record<string, string | number>)!];
        };
        const validatePattern = (pattern: FormValidateRulePattern | undefined, val: string, code = 'pattern'): [code: string, error: string] | undefined => {
            if (!pattern) {
                return;
            }
            const patternConfig = typeof pattern === 'string' ? {pattern} : pattern;
            let regex: RegExp;
            try {
                regex = new RegExp(patternConfig.pattern);
            } catch (error) {
                console.warn('[ZUI] Invalid validation pattern:', patternConfig.pattern, error);
                return;
            }
            if (!regex.test(val)) {
                return patternConfig.message ? [code, patternConfig.message] : formatError(code);
            }
        };
        const errors: [code: string, error: string][] = [];
        if (info.required && (value === undefined || value === null || (type === 'string' && value === '') || (type === 'array' && (!Array.isArray(value) || value.length === 0)) || (type === 'map' && Object.keys(value).length === 0) || ((type === 'number' || type === 'integer') && Number.isNaN(value)))) {
            errors.push(formatError('required'));
        } else if (schema.type === 'string') {
            if (typeof schema.min === 'number' && schema.min > 0 && String(value ?? '').length < schema.min) {
                errors.push(formatError('minLength'));
            }
            if (typeof schema.max === 'number' && schema.max > 0 && String(value ?? '').length > schema.max) {
                errors.push(formatError('maxLength'));
            }

            const patterError = validatePattern(schema.pattern, String(value ?? ''));
            if (patterError) {
                errors.push(patterError);
            }
        } else if (schema.type === 'number' || schema.type === 'integer') {
            if (typeof schema.min === 'number' && schema.min > 0 && Number(value ?? 0) < schema.min) {
                errors.push(formatError('min'));
            }
            if (typeof schema.max === 'number' && schema.max > 0 && Number(value ?? 0) > schema.max) {
                errors.push(formatError('max'));
            }
            if (schema.type === 'integer' && !Number.isInteger(Number(value ?? 0))) {
                errors.push(formatError('integer'));
            }
        } else if (schema.type === 'array') {
            if (typeof schema.min === 'number' && schema.min > 0 && Array.isArray(value) && value.length < schema.min) {
                errors.push(formatError('minCount'));
            }
            if (typeof schema.max === 'number' && (schema.max > 0 || (schema.max === 0 && schema.items?.type === 'object')) && Array.isArray(value) && value.length > schema.max) {
                errors.push(formatError('maxCount'));
            }
        } else if (schema.type === 'map' && value && typeof value === 'object' && !Array.isArray(value) && (schema.keyPattern || schema.valuePattern)) {
            const map = value as Record<string, unknown>;
            const {keyPattern, valuePattern} = schema;
            for (const [key, val] of Object.entries(map)) {
                const keyError = validatePattern(keyPattern, key, 'keyPattern');
                const valueError = validatePattern(valuePattern, String(val ?? ''), 'valuePattern');
                if (keyError) {
                    errors.push(keyError);
                }
                if (valueError) {
                    errors.push(valueError);
                }
            }
        }
        if (!options?.skipUpdate) {
            const {validationErrors} = this;
            if (JSON.stringify(validationErrors[info.path]) === JSON.stringify(errors)) {
                return errors;
            }
            this._validationErrors$.value = {
                ...validationErrors,
                [info.path]: errors,
            };
        }
        return errors;
    }

    /**
     * 验证表单
     * @returns 是否验证通过
     * 如果验证不通过，则返回 false，并滚动到第一个错误所在的表单项
     * 如果验证通过，则返回 true
     */
    validate(): boolean {
        const errors: Record<string, [code: string, error: string][]> = {};
        const {validationErrors} = this;
        const validateOptions = {skipUpdate: true};
        let fieldErrorsChanged = false;
        let firstErrorPath = '';
        for (const path of fieldPaths(this.schemaMap[''], this.formData)) {
            const fieldErrors = this.validateField(path, validateOptions);
            if (!fieldErrorsChanged && JSON.stringify(validationErrors[path] || []) !== JSON.stringify(fieldErrors)) {
                fieldErrorsChanged = true;
            }
            if (fieldErrors.length > 0) {
                errors[path] = fieldErrors;
                if (!firstErrorPath.length) {
                    firstErrorPath = path;
                }
            }
        }
        if (fieldErrorsChanged) {
            this._validationErrors$.value = errors;
        }
        if (firstErrorPath.length) {
            const $field = $(this.element).find('[z-key]').filter((_index, element) => element.getAttribute('z-key') === firstErrorPath);
            if (firstErrorPath.includes('[')) {
                $field.parents('details').prop('open', true);
            }
            $field.scrollIntoView();
        }
        return Object.keys(errors).length === 0;
    }

    /**
     * 设置表单验证错误
     * @param errors 字段路径到错误的映射；每个字段可以是错误消息字符串、`{code, message}` 对象，或该对象的数组
     * @param reset 是否重置错误列表
     * 如果为 `true`，则重置错误列表；如果为 `false`，则合并错误列表
     */
    setValidationErrors(errors: Record<string, (string | {code: string; message: string} | {code: string; message: string}[])>, reset?: boolean) {
        const normalize = (path: string, fieldErrors: (string | {code: string; message: string} | {code: string; message: string}[])): [code: string, error: string][] => {
            if (typeof fieldErrors === 'string') {
                return [[`${path}_Error`, fieldErrors]];
            }
            if (Array.isArray(fieldErrors)) {
                return fieldErrors.map(x => [x.code, x.message]);
            }
            return [[fieldErrors.code, fieldErrors.message]];
        };
        const newValue = Object.fromEntries(Object.entries(errors).map(([path, fieldErrors]) => [path, normalize(path, fieldErrors)]));
        if (reset) {
            this._validationErrors$.value = newValue;
        } else {
            this._validationErrors$.value = {
                ...this._validationErrors$.value,
                ...newValue,
            };
        }
        this.forceUpdate();
    }

    getFieldValidationErrors = (path: string): [code: string, error: string][] => {
        return this.validationErrors[path] || [];
    };

    protected _updateMap(previousSchemaMap: Record<string, JSONSchema>) {
        const schemaMap = this.schemaMap;
        const previousData = this._dataMap$.peek();
        const dataMap = previousSchemaMap[''] ? FormBuilder.buildDataMap(schemaMap[''], this.props.defaultData) : previousData;
        for (const path of Object.keys(dataMap)) {
            if (path in previousData && (!previousSchemaMap[path] || previousSchemaMap[path].type === schemaMap[path]?.type)) {
                const previous = previousSchemaMap[path];
                const current = schemaMap[path];
                const value = previousData[path];
                if (path.endsWith('[]') && previous?.type === 'object' && current?.type === 'object' && Array.isArray(value) && !isSchemaEqual(previous, current)) {
                    dataMap[path] = value.map(row => createRow(current, row, FormBuilder.typeDefaultValueMap, previous, this._keepRowKey));
                } else {
                    dataMap[path] = value;
                }
            }
        }
        if (!isSchemaEqual(previousData, dataMap)) {
            this._dataMap$.value = dataMap;
        }

        const changedPaths = new Set<string>();
        const activePaths = new Set(fieldPaths(schemaMap[''], this.formData));
        for (const path of this._map.keys()) {
            if (!activePaths.has(path)) {
                this._map.delete(path);
                changedPaths.add(path);
            }
        }
        for (const path of activePaths) {
            const template = schemaPath(path);
            const parent = schemaPath(parentFieldPath(path));
            if (!this._map.has(path) || !isSchemaEqual(previousSchemaMap[template], schemaMap[template]) || (path && !isSchemaEqual(previousSchemaMap[parent]?.required, schemaMap[parent]?.required))) {
                changedPaths.add(path);
            }
        }
        this._updateFieldInfos([...changedPaths]);

        const errors = this._validationErrors$.peek();
        const retainedErrors = Object.fromEntries(Object.entries(errors).filter(([path]) => {
            const template = schemaPath(path);
            return activePaths.has(path) && previousSchemaMap[template]?.type === schemaMap[template]?.type;
        }));
        if (!isSchemaEqual(errors, retainedErrors)) {
            this._validationErrors$.value = retainedErrors;
        }
    }

    protected _updateFieldInfos(paths: Iterable<string>, previousErrors = this.validationErrors) {
        const handledDependencies = new Set(paths);
        const errors = this.validationErrors;
        // Index dependencies once per batch, including batches which reindex many rows.
        const dependents = new Map<string, string[]>();
        for (const info$ of this._map.values()) {
            const info = info$.peek();
            for (const dependency of info.dependenciesSet) {
                const fields = dependents.get(dependency);
                if (fields) {
                    fields.push(info.path);
                } else {
                    dependents.set(dependency, [info.path]);
                }
            }
        }
        for (const path of handledDependencies) {
            const previous = this._map.get(path)?.peek();
            // Reindexed errors belong to the incoming row, not the schema previously cached here.
            const info = this._updateFieldInfo(path, previousErrors[path] === errors[path]);
            if (previous && info && (previous.schema.readonly !== info.schema.readonly || previous.schema.disabled !== info.schema.disabled)
                && ((info.schema.type === 'array' && info.schema.items) || (path.includes('[') && info.schema.type === 'object'))) {
                for (const child of fieldPaths(info.schema, info.value, path)) {
                    handledDependencies.add(child);
                }
            }
            for (const dependent of dependents.get(path) || []) {
                handledDependencies.add(dependent);
            }
        }
        return handledDependencies;
    }

    protected _updateFieldInfo(path: string, validateErrors = true) {
        const newInfo = this._createFieldSchemaInfo(path);
        if (!newInfo) {
            return;
        }
        const map = this._map;
        let info$ = map.get(path);
        if (!info$) {
            info$ = signal(newInfo);
            this._map.set(path, info$);
        } else {
            const previous = info$.peek();
            if (isSchemaEqual(previous.schema, newInfo.schema)) {
                newInfo.schema = previous.schema;
            }
            if (previous.schema !== newInfo.schema || !Object.is(previous.value, newInfo.value) || previous.required !== newInfo.required || !isSchemaEqual(previous.widget, newInfo.widget)) {
                info$.value = newInfo;
            }
            const getValidation = (info: FieldSchemaInfo) => {
                const schema = info.schema as unknown as Record<string, unknown>;
                return [info.required, ...['type', 'min', 'max', 'pattern', 'keyPattern', 'valuePattern'].map(key => schema[key])];
            };
            if (validateErrors && this.validationErrors[path]?.length && !isSchemaEqual(getValidation(previous), getValidation(newInfo))) {
                this.validateField(newInfo);
            }
        }
        return newInfo;
    }

    protected getFieldSchemaInfo$(path = ''): Signal<FieldSchemaInfo> | undefined {
        let $info = this._map.get(path);
        if (!$info) {
            this._updateFieldInfo(path);
            $info = this._map.get(path);
        }
        return $info;
    }

    protected getFieldSchemaInfo = (path = ''): FieldSchemaInfo | undefined => {
        return this.getFieldSchemaInfo$(path)?.value;
    };

    protected _evaluateExpression(expression: string, ...args: [name: string, value: unknown][]): unknown {
        try {
            const code = expression.substring(2, expression.length - 2);
            const value = $.runJS(code, ...args);
            return value;
        } catch (error) {
            console.warn('[ZUI] Failed to evaluate expression:', expression, error);
        }
    }

    protected _createFieldSchemaInfo(path: string): FieldSchemaInfo | undefined {
        const template = schemaPath(path);
        const currentSchema = this.schemaMap[template];
        if (!currentSchema) {
            return;
        }

        const dataMap = this._dataMap$.peek();
        if (path !== template) {
            const lastIndex = path.lastIndexOf('[');
            const rows = readFieldValue(dataMap, path.slice(0, lastIndex));
            if (!Array.isArray(rows) || !Object.hasOwn(rows, path.slice(lastIndex + 1, path.indexOf(']', lastIndex)))) {
                return;
            }
        }
        const fieldValue = readFieldValue(dataMap, path);
        const keys = Object.keys(currentSchema) as (keyof JSONSchema)[];
        const finalSchema = {} as JSONSchema;
        for (const key of keys) {
            let value: unknown = currentSchema[key];
            if (typeof value === 'string' && value.startsWith('{{') && value.endsWith('}}')) {
                value = this._evaluateExpression(value, ['formBuilder', this], ['schema', currentSchema], ['formData', this.formData], ['value', fieldValue], ['path', path]);
            }
            (finalSchema as unknown as Record<string, unknown>)[key] = value;
        }
        const parent = path ? this.getFieldSchemaInfo(parentFieldPath(path))?.schema : undefined;
        if (this.props.readonly || (path !== template && parent?.readonly)) {
            finalSchema.readonly = true;
        }
        if (path !== template && parent?.disabled) {
            finalSchema.disabled = true;
        }

        const schemaType = finalSchema.type;
        const propertyKeys = (schemaType === 'object' && finalSchema.properties) ? Object.keys(finalSchema.properties) : undefined;
        if (propertyKeys) {
            const propertyOrderMap = new Map<string, number>();
            for (const key of propertyKeys) {
                const propertySchema = (finalSchema as unknown as ObjectSchema).properties[key];
                if (typeof propertySchema.order !== 'number') {
                    break;
                }
                propertyOrderMap.set(key, propertySchema.order);
            }
            if (propertyOrderMap.size === propertyKeys.length) {
                propertyKeys.sort((a, b) => propertyOrderMap.get(a)! - propertyOrderMap.get(b)!);
            }
        }
        let required = Array.isArray(finalSchema.required) ? false : !!finalSchema.required;
        if (schemaType !== 'object' && finalSchema.required === undefined && Array.isArray(parent?.required)) {
            required = parent.required.includes(path.slice(path.lastIndexOf('.') + 1));
        }

        const indices = path.match(/\[\d+\]/g) || [];
        const dependencies = currentSchema.dependencies?.map((dependency) => {
            let index = 0;
            const bound = dependency.replace(/\[\]/g, (brackets, offset: number) => template.startsWith(dependency.slice(0, offset + 2)) ? indices[index++] ?? brackets : brackets);
            // A dependency on all rows is refreshed whenever its containing array changes.
            return bound.split('[]', 1)[0];
        });
        const info = {
            required,
            path,
            schema: finalSchema as unknown as JSONSchema,
            properties: propertyKeys,
            value: fieldValue,
            dependenciesSet: new Set<string>(dependencies),
        };

        return {
            ...info,
            widget: this._getWidget(info),
        };
    }

    protected _getWidget(schemaInfo: Omit<FieldSchemaInfo, 'widget'>): FormWidgetSetting {
        const {widget: defaultWidgetName, readonlyWidget, props, readonly} = schemaInfo.schema;
        const widgetName = readonly ? (readonlyWidget || defaultWidgetName) : defaultWidgetName;
        const {widgetMap} = FormBuilder;
        const {widgets = {}} = this.props;
        let widget: FormWidgetSettingDefinition | undefined;
        if (widgetName) {
            widget = widgets[widgetName] || widgetMap[widgetName];
            while (typeof widget === 'string' && widget !== widgetName) {
                const refWidget: FormWidgetSettingDefinition = widgets[widget] || widgetMap[widget];
                if (!refWidget || widget === refWidget) {
                    break;
                }
                widget = refWidget;
            }
        }
        if (!widget) {
            widget = widgetName || widgets._ || widgetMap._;
        }
        if (typeof widget === 'function') {
            widget = widget.call(this, schemaInfo, this);
        }
        const widgetSetting = (Array.isArray(widget) ? [...widget] : [widget]) as FormWidgetSetting;
        if (props) {
            widgetSetting[1] = mergeProps({}, props, widgetSetting[1]);
        }
        return widgetSetting;
    }

    protected _handleSubmit = (event: Event) => {
        const {onSubmit, autoValidate} = this.props;
        if (autoValidate?.onSubmit && !this.validate()) {
            event.preventDefault();
            return;
        }
        const result = onSubmit?.call(this, event, this.formData);
        if (result === false) {
            event.preventDefault();
        }
    };

    protected _renderHeader(props: RenderableProps<FormBuilderOptions>) {
        const {header} = props;
        if (!header) {
            return null;
        }
        return <CustomContent key="header" className="form-builder-header" content={header} />;
    }

    protected _renderBody(props: RenderableProps<FormBuilderOptions>) {
        const {actions} = props;
        const schema = this.schemaMap[''] as FormSchema;
        const {title} = schema;
        return (
            <div key="body" className={`form-builder-body form-grid form-${schema.displayType || 'vert'}`}>
                {title ? <div className="form-builder-title">{title}</div> : null}
                <SchemaRenderer
                    key="schema"
                    infoGetter={this.getFieldSchemaInfo}
                    errorsGetter={this.getFieldValidationErrors}
                    onChangeField={this.setFieldValue}
                    getRowKey={this._getRowKey}
                />
                {actions ? Toolbar.render(actions, [], {className: 'form-actions'}) : null}
                {props.children}
            </div>
        );
    }

    protected _renderFooter(props: RenderableProps<FormBuilderOptions>) {
        const {footer} = props;
        if (!footer) {
            return null;
        }
        return <CustomContent key="footer" className="form-builder-footer" content={footer} />;
    }

    protected _getProps(props: RenderableProps<FormBuilderOptions>): Record<string, unknown> {
        return mergeProps({}, super._getProps(props), {
            action: props.formAction,
            onSubmit: this._handleSubmit,
        });
    }

    protected _getClassName(props: RenderableProps<FormBuilderOptions>): ClassNameLike {
        return ['form-builder', props.className];
    }

    protected _getChildren(props: RenderableProps<FormBuilderOptions>): ComponentChildren {
        return [
            this._renderHeader(props),
            this._renderBody(props),
            this._renderFooter(props),
            props.formName ? <input type="hidden" name={props.formName} value={JSON.stringify(this.formData)} /> : null,
        ];
    }

    static widgetMap: FormWidgetMap = {
        _: (info) => {
            if (info.schema.type === 'boolean') {
                return 'checkbox';
            }
            return 'input';
        },
        picker: ({schema}) => {
            const isArray = schema.type === 'array';
            const multiple = schema.props?.multiple ?? (schema.widget === 'multiPicker' ? true : isArray);
            return [Picker as ComponentType, {
                multiple,
            }, (value) => {
                if ((multiple && isArray)) {
                    if (!schema.required && !(value as string)?.length) {
                        return [];
                    }
                    return (value as string).split((schema.props as {valueSplitter?: string})?.valueSplitter ?? ',');
                }
                return (multiple && isArray) ? (value as string).split((schema.props as {valueSplitter?: string})?.valueSplitter ?? ',') : value;
            }];
        },
        multiPicker: 'picker',
        input: ({schema}) => {
            const {type = 'string'} = schema;
            if (type === 'number' || type === 'integer') {
                return ['input', {type: 'number'}];
            }
            return 'input';
        },
    };

    static typeDefaultValueMap: Record<string, unknown> = {
        string: '',
        number: 0,
        integer: 0,
        boolean: false,
        array: [],
        object: {},
        map: {},
    };

    static loopSchema(schema: JSONSchema, callback: (schema: JSONSchema, path: string) => void, currentPath = '') {
        callback(schema, currentPath);
        if (schema.type === 'object') {
            for (const key in schema.properties) {
                const fieldSchema = schema.properties[key];
                this.loopSchema(fieldSchema, callback, currentPath.length ? `${currentPath}.${key}` : key);
            }
        } else if (schema.type === 'array' && schema.items) {
            this.loopSchema(schema.items, callback, `${currentPath}[]`);
        }
    }

    static buildDataMap(schema: JSONSchema, data?: unknown, path = '', map: Record<string, unknown> = {}): Record<string, unknown> {
        if (schema.type === 'object' && 'properties' in schema) {
            for (const key in schema.properties) {
                const fieldSchema = schema.properties[key];
                const fieldData = (data && typeof data === 'object') ? (data as Record<string, unknown>)[key] : undefined;
                this.buildDataMap(fieldSchema, fieldData, path.length ? `${path}.${key}` : key, map);
            }
        } else {
            const key = (schema.type === 'array' && schema.items) ? `${path}[]` : path;
            const value = data ?? JSON.parse(JSON.stringify(schema.defaultValue ?? this.typeDefaultValueMap[schema.type] ?? ''));
            const items = schema.type === 'array' ? schema.items : undefined;
            map[key] = items?.type === 'object' && Array.isArray(value) ? value.map(row => createRow(items, row, this.typeDefaultValueMap)) : value;
        }
        return map;
    }

    static buildFormData(dataMap: Record<string, unknown>): Record<string, unknown> {
        return Object.keys(dataMap).reduce((formData, key) => {
            const value = dataMap[key];
            const pathList = key.split('.');
            let current = formData;
            pathList.forEach((path, index) => {
                if (index === pathList.length - 1) {
                    current[path.endsWith('[]') ? path.substring(0, path.length - 2) : path] = value;
                } else {
                    if (!current[path]) {
                        current[path] = {};
                    }
                    current = current[path] as Record<string, unknown>;
                }
            });
            return formData;
        }, {} as Record<string, unknown>);
    }
}
