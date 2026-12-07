import {Component} from 'preact';
import type {ComponentChild, RenderableProps} from 'preact';
import {classes, CustomContent} from '@zui/core';
import {Collapsible} from '@zui/collapsible/react';
import type {ArraySchema, FieldSchemaInfo, FormGridWidth, ObjectSchema} from '../types';
import {SchemaFormItem} from './schema-form-item';
import {ObjectArray} from './object-array';

export interface SchemaRendererProps {
    infoGetter: (path?: string) => FieldSchemaInfo | undefined;
    onChangeField: (path: string, value: unknown) => void;
    errorsGetter: (path: string) => [code: string, error: string][];
    getRowKey: (row: object) => number;
    layout?: 'row' | 'cell';
    path?: string;
}

export class SchemaRenderer extends Component<SchemaRendererProps> {
    protected _renderField = (path: string, layout?: 'row' | 'cell', key?: string | number) => {
        const {infoGetter, errorsGetter, onChangeField, getRowKey} = this.props;
        return <SchemaRenderer key={key} path={path} layout={layout} infoGetter={infoGetter} errorsGetter={errorsGetter} onChangeField={onChangeField} getRowKey={getRowKey} />;
    };

    protected _renderObjectSchema(schemaInfo: FieldSchemaInfo) {
        const {path = '', layout} = this.props;
        const {schema, properties = []} = schemaInfo;
        const {title, description, displayType = 'vert', displayMode = 'grid'} = schema as ObjectSchema;
        const cells: ComponentChild[] = [];
        for (const key of properties) {
            const propertyPath = path.length ? `${path}.${key}` : key;
            cells.push(this._renderField(propertyPath, undefined, key));
        }
        const itemsClass = `form-builder-items form-${displayMode} form-${displayType}`;
        if (path.length && layout !== 'row') {
            return (
                <Collapsible
                    title={title}
                    caption={description}
                    className="form-builder-collapsible"
                    contentClass={itemsClass}
                >
                    {cells}
                </Collapsible>
            );
        }
        return <div className={itemsClass}>{cells}</div>;
    }

    protected _renderArraySchema(schemaInfo: FieldSchemaInfo) {
        const {path = '', getRowKey, onChangeField} = this.props;
        const schema = schemaInfo.schema as ArraySchema;
        const {title, description, items} = schema;
        if (items) {
            const values = Array.isArray(schemaInfo.value) ? schemaInfo.value : [];
            if (items.type === 'object') {
                return <ObjectArray path={path} rows={values} schema={schema} getRowKey={getRowKey} onChangeField={onChangeField} infoGetter={this.props.infoGetter} errorsGetter={this.props.errorsGetter} renderField={this._renderField} />;
            }
            return (
                <Collapsible
                    title={title}
                    caption={description}
                    disabled={schema.collapsed === 'disabled'}
                    collapsed={typeof schema.collapsed === 'boolean' ? schema.collapsed : !schema.title}
                    className="form-builder-collapsible"
                >
                    {values.map((_, index) => this._renderField(`${path}[${index}]`, undefined, index))}
                </Collapsible>
            );
        }
        return this._renderFormItem(schemaInfo);
    }

    protected _renderSchema(schemaInfo: FieldSchemaInfo) {
        const {type} = schemaInfo.schema;
        if (type === 'object') {
            return this._renderObjectSchema(schemaInfo);
        }
        if (type === 'array') {
            return this._renderArraySchema(schemaInfo);
        }
        return this._renderFormItem(schemaInfo);
    }

    protected _renderFormItem(schemaInfo: FieldSchemaInfo) {
        return <SchemaFormItem schemaInfo={schemaInfo} tableCell={this.props.layout === 'cell'} onChangeField={this.props.onChangeField} />;
    }

    protected _getWidthStyle(width?: FormGridWidth): string {
        if (typeof width !== 'string' && typeof width !== 'number') {
            return '';
        }
        if (typeof width === 'number') {
            return `${(width / 12) * 100}%`;
        }
        if (width === 'full') {
            return '100%';
        }
        if (/^\d+\/\d+$/.test(width)) {
            const [numerator, denominator] = width.split('/').map(Number);
            if (!denominator) {
                return '';
            }
            return `${(numerator / denominator) * 100}%`;
        }
        return width;
    }

    render(props: RenderableProps<SchemaRendererProps>) {
        const {infoGetter, errorsGetter, path = ''} = props;
        const schemaInfo = infoGetter(path);
        if (!schemaInfo) {
            console.warn('[ZUI] Schema not found:', path);
            return null;
        }
        const {schema} = schemaInfo;
        if (schema.hidden) {
            return null;
        }
        const errors = errorsGetter(path);
        const {extra, hint, width, type, disabled, readonly, required, className, wrapBefore, wrapAfter} = schema;
        const widthStyle = this._getWidthStyle(width);
        return [
            wrapBefore ? <div key="before" className="form-grid-wrap form-grid-wrap-before" z-wrap-before={path} /> : null,
            <div
                key="field"
                z-key={path}
                z-type={type}
                className={classes('form-builder-item', {
                    'is-root': !path.length,
                    'is-disabled': disabled,
                    'is-readonly': readonly,
                    'is-required': required,
                    'has-error': errors?.length,
                }, className)}
                style={widthStyle ? {'--form-item-width': widthStyle} : undefined}
            >
                {this._renderSchema(schemaInfo)}
                {errors?.length ? (
                    <div className="form-item-errors">
                        {errors.map(([code, error]) => (
                            <div key={code} className="form-item-error">{error}</div>
                        ))}
                    </div>
                ) : null}
                {hint ? <div className="form-hint">{hint}</div> : null}
                {extra ? <CustomContent className="form-builder-extra" content={extra} /> : null}
            </div>,
            wrapAfter ? <div key="after" className="form-grid-wrap form-grid-wrap-after" data-wrap-after={path} /> : null,
        ];
    }
}
