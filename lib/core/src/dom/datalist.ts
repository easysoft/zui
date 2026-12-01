export type DatalistRef = `#${string}`;

export interface DatalistItem {
    value: string;
    text: string;
    disabled?: boolean;
    selected?: boolean;
    [key: string]: unknown;
}

const booleanAttributes = new Set([
    'allowfullscreen', 'alpha', 'async', 'autofocus', 'autoplay', 'checked', 'controls', 'customelementregistry',
    'default', 'defer', 'disabled', 'disablepictureinpicture', 'disableremoteplayback', 'formnovalidate', 'headingreset', 'inert', 'ismap',
    'itemscope', 'loop', 'multiple', 'muted', 'nomodule', 'novalidate', 'open', 'playsinline',
    'readonly', 'required', 'reversed', 'selected', 'shadowrootclonable', 'shadowrootcustomelementregistry',
    'shadowrootdelegatesfocus', 'shadowrootserializable', 'switch',
]);

/** A fragment-only items setting refers to a datalist in the component's document. */
export function isDatalistRef(source: unknown): source is DatalistRef {
    return typeof source === 'string' && source.startsWith('#');
}

/** Read an ordered snapshot. A missing ID or a different element gives an empty list. */
export function getDatalistItems(ref: DatalistRef, doc = globalThis.document): DatalistItem[] {
    const element = ref.length > 1 ? doc?.getElementById(ref.slice(1)) : null;
    if (element?.localName !== 'datalist' || !('options' in element)) {
        return [];
    }
    return Array.from((element as HTMLDataListElement).options, (option) => {
        const other: Record<string, string | boolean> = Object.create(null);
        for (const {name, value} of option.attributes) {
            if (name !== 'label' && name !== 'value' && name !== 'text') {
                other[name] = booleanAttributes.has(name) ? true : value;
            }
        }
        const value = option.value;
        const text = option.getAttribute('label') ?? option.getAttribute('text') ?? (option.text || value);
        return {...other, value, text};
    });
}
