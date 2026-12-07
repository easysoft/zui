import type {JSONSchema, ObjectSchema} from '../types';

type DataMap = Record<string, unknown>;
type KeepRowKey = (previous: object, next: object) => void;

export function getObjectPropertyKeys({properties}: ObjectSchema): string[] {
    const keys = Object.keys(properties);
    if (keys.every(key => typeof properties[key].order === 'number')) {
        keys.sort((a, b) => properties[a].order! - properties[b].order!);
    }
    return keys;
}

export function schemaPath(path: string): string {
    return path.replace(/\[\d+\]/g, '[]');
}

export function parentFieldPath(path: string): string {
    return path.slice(0, Math.max(0, path.lastIndexOf('.'), path.lastIndexOf('[')));
}

/** Walk concrete fields in rendering order, including every actual array item. */
export function* fieldPaths(schema: JSONSchema, value: unknown, path = ''): Generator<string> {
    yield path;
    if (schema.type === 'object') {
        for (const [key, property] of Object.entries(schema.properties)) {
            yield* fieldPaths(property, (value as DataMap | undefined)?.[key], path ? `${path}.${key}` : key);
        }
    } else if (schema.type === 'array' && schema.items && Array.isArray(value)) {
        for (const [index, item] of value.entries()) {
            yield* fieldPaths(schema.items, item, `${path}[${index}]`);
        }
    }
}

/** The data map stores a structured array once, under its existing "field[]" key. */
function dataAddress(dataMap: DataMap, path: string) {
    const index = path.search(/\[\d+\]/);
    if (index < 0) {
        return {key: Object.hasOwn(dataMap, `${path}[]`) ? `${path}[]` : path, parts: []};
    }
    const parts = path.slice(index).replace(/\[(\d+)\]/g, '.$1').slice(1).split('.');
    return {key: `${path.slice(0, index)}[]`, parts};
}

export function readFieldValue(dataMap: DataMap, path: string): unknown {
    const {key, parts} = dataAddress(dataMap, path);
    let value = dataMap[key];
    for (const part of parts) {
        value = (value as DataMap | undefined)?.[part];
    }
    return value;
}

/** Copy only the edited branch, carrying the identity of any enclosing rows. */
export function writeFieldValue(dataMap: DataMap, path: string, value: unknown, keepRowKey: KeepRowKey) {
    const {key, parts} = dataAddress(dataMap, path);
    function replace(current: unknown, depth: number): unknown {
        if (depth === parts.length) {
            return value;
        }
        const part = parts[depth];
        if (!current || typeof current !== 'object' || (Array.isArray(current) && !Object.hasOwn(current, part))) {
            return current;
        }
        const previous = (current as DataMap)[part];
        const next = replace(previous, depth + 1);
        if (Object.is(previous, next)) {
            return current;
        }
        if (Array.isArray(current)) {
            const copy = [...current];
            copy[Number(part)] = next;
            return copy;
        }
        const copy = {...current, [part]: next};
        keepRowKey(current, copy);
        return copy;
    }
    dataMap[key] = replace(dataMap[key], 0);
}

/** Initialize one row, retaining business properties outside the form schema. */
export function createRow(schema: ObjectSchema, value: unknown, typeDefaults: DataMap, previousSchema?: ObjectSchema, keepRowKey?: KeepRowKey): DataMap {
    const defaults: DataMap = schema.defaultValue ? structuredClone(schema.defaultValue) : {};
    const data = value && typeof value === 'object' && !Array.isArray(value) ? value as DataMap : {};
    const row = {...defaults, ...data};
    if (previousSchema) {
        for (const key of Object.keys(previousSchema.properties)) {
            if (!Object.hasOwn(schema.properties, key)) {
                delete row[key];
            }
        }
    }
    for (const [key, property] of Object.entries(schema.properties)) {
        const previous = previousSchema?.properties[key];
        const compatible = !previous || previous.type === property.type;
        const current = (compatible ? row[key] : undefined) ?? defaults[key];
        if (property.type === 'object') {
            row[key] = createRow(property, current, typeDefaults, previous?.type === 'object' ? previous : undefined, keepRowKey);
        } else {
            const fieldValue = current ?? structuredClone(property.defaultValue ?? typeDefaults[property.type]);
            const items = property.type === 'array' ? property.items : undefined;
            if (items?.type === 'object' && Array.isArray(fieldValue)) {
                const previousItems = previous?.type === 'array' ? previous.items : undefined;
                row[key] = fieldValue.map(item => createRow(items, item, typeDefaults, previousItems?.type === 'object' ? previousItems : undefined, keepRowKey));
            } else {
                row[key] = fieldValue;
            }
        }
    }
    keepRowKey?.(data, row);
    return row;
}
