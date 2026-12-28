import type {MindmapTag, MindmapTagInput} from './types';

export const tagColors = ['#2563eb', '#0d9488', '#16a34a', '#d97706', '#e11d48', '#9333ea', '#64748b'];

export function readTag(input: MindmapTagInput): MindmapTag | undefined {
    const name = typeof input === 'string' ? input.trim() : typeof input?.name === 'string' && input.name.trim();
    const color = typeof input === 'string' ? undefined : input?.color;
    if (!name || /[\r\n]/.test(name) || (color !== undefined && (typeof color !== 'string' || !/^#[a-f\d]{6}$/i.test(color)))) {
        return;
    }
    return {name, color: color?.toLowerCase() ?? tagColors[name.charCodeAt(0) % tagColors.length]};
}

/** Keep branch snapshots self-contained while reusing the color already assigned to each name. */
export function readTags(input: readonly MindmapTagInput[], catalog: Map<string, MindmapTag>) {
    if (!Array.isArray(input)) {
        return;
    }
    const tags = new Map<string, MindmapTag>();
    for (const value of input) {
        const tag = readTag(value);
        if (!tag) {
            return;
        }
        const existing = catalog.get(tag.name) ?? tag;
        catalog.set(tag.name, existing);
        tags.set(tag.name, {...existing});
    }
    return [...tags.values()];
}
