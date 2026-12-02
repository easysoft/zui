import {readFileSync} from 'node:fs';
import Path from 'node:path';
import ts from 'typescript';
import {expect, test} from 'vitest';

const root = Path.resolve(import.meta.dirname, '../..');

function source(file: string) {
    const text = readFileSync(Path.join(root, file), 'utf8');
    return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

function props(lib: string) {
    const doc = readFileSync(Path.join(root, `lib/${lib}/docs/index.md`), 'utf8');
    const block = doc.match(/<Props>([\s\S]*?)<\/Props>/)![1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
    return new Map([...block.matchAll(/^(\w+)\??:\s*(.+?);/gm)].map(([, name, declaration]) => {
        const [type, defaultValue] = declaration.split(' = ');
        return [name, {type, defaultValue}];
    }));
}

function defaultValue(file: string, name: string) {
    const ast = source(file);
    const component = ast.statements.find(ts.isClassDeclaration)!;
    const defaults = component.members.find(member => ts.isPropertyDeclaration(member) && member.name.getText(ast) === 'defaultProps') as ts.PropertyDeclaration;
    const property = (defaults.initializer as ts.ObjectLiteralExpression).properties.find(member => member.name?.getText(ast) === name) as ts.PropertyAssignment;
    return property.initializer.getText(ast);
}

test('SearchBox documents every public option and the exact callback signatures', () => {
    const ast = source('lib/search-box/src/types/search-box-options.ts');
    const options = ast.statements.find(ts.isTypeAliasDeclaration)!.type as ts.TypeLiteralNode;
    const documented = props('search-box');
    const normalize = (value: string) => value.replace(/\s+/g, '');
    for (const member of options.members) {
        const field = member as ts.PropertySignature;
        const name = field.name.getText(ast);
        expect(documented.get(name), name).toBeDefined();
        expect(normalize(documented.get(name)!.type), name).toBe(normalize(field.type!.getText(ast)));
    }
    for (const name of ['delay', 'hotkeys', 'clearIcon', 'searchIcon']) {
        expect(documented.get(name)!.defaultValue).toBe(defaultValue('lib/search-box/src/components/search-box.tsx', name));
    }
});

test('Tree indentation and FileList thumbnail API match the implementation', () => {
    expect(props('tree').get('indent')!.defaultValue).toBe(defaultValue('lib/tree/src/components/tree.tsx', 'indent'));
    const ast = source('lib/file-list/src/types/file-list-props.ts');
    const options = ast.statements.find(ts.isInterfaceDeclaration)!;
    const thumbnail = options.members.find(member => member.name?.getText(ast) === 'thumbnail') as ts.PropertySignature;
    const documented = props('file-list');
    expect(documented.get('thumbnail')!.type).toBe(thumbnail.type!.getText(ast));
    for (const name of ['thumbnail', 'fileIcon', 'fileSizeFormat']) {
        expect(JSON.parse(documented.get(name)!.defaultValue!)).toBe(JSON.parse(defaultValue('lib/file-list/src/component/file-list.tsx', name).replaceAll('\'', '"')));
    }
});
