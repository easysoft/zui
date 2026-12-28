import type {Layout} from '../layout';
import type {MindmapPngOptions} from '../types';

const svgNS = 'http://www.w3.org/2000/svg';
const maxSide = 16384;
const maxPixels = 16_000_000;
const visualProperties = [
    'display', 'box-sizing', 'margin', 'padding', 'border', 'border-radius',
    'background-color', 'box-shadow', 'color', 'font-family', 'font-size', 'font-style', 'font-weight',
    'line-height', 'letter-spacing', 'text-align', 'text-decoration', 'white-space', 'overflow-wrap',
    'word-break', 'vertical-align', 'align-items', 'justify-content', 'flex-direction', 'flex-wrap', 'gap',
];

/** Rebuild static text and labels only. Never copy application attributes, handlers or external URLs. */
function copyContent(source: HTMLElement, styles: Map<string, string>, paper?: string): HTMLElement {
    const element = document.createElement(source.localName === 'br' ? 'br' : 'span');
    const css = getComputedStyle(source);
    const {style} = element;
    for (const property of visualProperties) {
        style.setProperty(property, css.getPropertyValue(property));
    }
    if (paper !== undefined) {
        // Use the theme underneath transient pointer and search highlights.
        if (source.matches('[data-match], .is-target')) {
            style.boxShadow = css.getPropertyValue('--mindmap-node-shadow') || 'none';
        }
        if (Number(source.dataset.depth) > 1) {
            const fill = css.getPropertyValue('--mindmap-node-bg').trim();
            if (source.matches(':hover') || (!fill && css.backgroundColor === paper)) {
                style.backgroundColor = fill || 'transparent';
            }
        }
        for (const child of source.querySelectorAll<HTMLElement>(':scope > .mindmap-task, :scope > .mindmap-priority, :scope > .mindmap-content, :scope > .mindmap-tags, :scope > .mindmap-progress')) {
            element.append(copyContent(child, styles));
        }
    } else {
        style.opacity = css.opacity;
        for (const child of source.childNodes) {
            if (child instanceof HTMLButtonElement && source.classList.contains('mindmap-progress')) {
                continue;
            }
            if (child.nodeType === Node.TEXT_NODE) {
                element.append(child.textContent!);
            } else if (child instanceof HTMLImageElement) {
                element.append(child.alt);
            } else if (child instanceof HTMLElement && !child.matches('script, style, template, iframe, object, embed')) {
                element.append(copyContent(child, styles));
            }
        }
    }
    // Avoid repeating the same font and theme rules thousands of times in the encoded image.
    const rule = style.cssText;
    const name = styles.get(rule) ?? `s${styles.size}`;
    styles.set(rule, name);
    element.className = name;
    style.cssText = '';
    style.width = css.width;
    style.height = css.height;
    return element;
}

/** Use the final world coordinates even during a layout transition or drag. */
function diagram(host: HTMLElement, layout: Layout, scale: number, padding: number, paper: string) {
    const {bounds, items} = layout;
    const left = bounds.x - padding;
    const top = bounds.y - padding;
    const w = bounds.width + 2 * padding;
    const h = bounds.height + 2 * padding;
    // Bound both dimensions and memory for very tall maps, preserving the entire layout.
    const ratio = Math.min(scale, maxSide / Math.max(w, h), Math.sqrt(maxPixels / (w * h)));
    const width = Math.min(maxSide, Math.ceil(w * ratio));
    const height = Math.min(maxSide, Math.ceil(h * ratio));
    if (!width || !height) {
        throw new RangeError('Invalid PNG dimensions.');
    }
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    const lines = document.createElementNS(svgNS, 'g');
    lines.setAttribute('transform', `scale(${ratio}) translate(${-left} ${-top})`);
    lines.setAttribute('fill', 'none');
    lines.setAttribute('stroke-linecap', 'round');
    for (const edge of host.querySelectorAll<SVGPathElement>('.mindmap-lines > .mindmap-edge')) {
        const item = items.get(edge.dataset.id!);
        if (!item?.path) {
            continue;
        }
        const css = getComputedStyle(edge);
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', item.path);
        path.setAttribute('stroke', css.stroke);
        path.setAttribute('stroke-width', css.strokeWidth);
        path.setAttribute('stroke-dasharray', css.strokeDasharray);
        lines.append(path);
    }
    const layer = document.createElementNS(svgNS, 'foreignObject');
    layer.setAttribute('width', String(width));
    layer.setAttribute('height', String(height));
    const nodes = document.createElement('div');
    const styles = new Map<string, string>();
    // WebKit ignores viewBox scaling on positioned HTML and clips transformed shadows.
    if (ratio >= 1 && CSS.supports('zoom', '1')) {
        nodes.style.zoom = String(ratio);
    } else {
        nodes.style.transformOrigin = '0 0';
        nodes.style.transform = `scale(${ratio})`;
    }
    for (const node of host.querySelectorAll<HTMLElement>('.mindmap-stage > .mindmap-node')) {
        const item = items.get(node.dataset.id!);
        if (item) {
            const copy = copyContent(node, styles, paper);
            Object.assign(copy.style, {
                position: 'absolute', left: `${item.x - item.width / 2 - left}px`, top: `${item.y - item.height / 2 - top}px`,
            });
            nodes.append(copy);
        }
    }
    const sheet = document.createElementNS(svgNS, 'style');
    sheet.textContent = [...styles].map(([rule, name]) => `.${name}{${rule}}`).join('\n');
    layer.append(nodes);
    svg.append(sheet, lines, layer);
    // Pasted text can contain isolated surrogates or control characters invalid in XML 1.0.
    return new XMLSerializer().serializeToString(svg).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '\uFFFD');
}

export async function renderPng(host: HTMLElement, layout: Layout, {scale = 2, padding = 24, background}: MindmapPngOptions = {}): Promise<Blob> {
    if (!Number.isFinite(scale) || scale <= 0 || !Number.isFinite(padding) || padding < 0) {
        throw new RangeError('PNG scale must be positive and padding must be non-negative.');
    }
    const paper = getComputedStyle(host.parentElement!).backgroundColor;
    const color = background ?? paper;
    if (!CSS.supports('color', color) || /\bvar\(/i.test(color)) {
        throw new TypeError('The PNG background must be a concrete CSS color.');
    }
    const source = diagram(host, layout, scale, padding, paper);
    const image = new Image();
    // A blob URL containing foreignObject would make this canvas unreadable in some browsers.
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('Canvas is unavailable for PNG export.');
    }
    context.fillStyle = color;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            canvas.width = 0;
            if (blob) {
                resolve(blob);
            } else {
                reject(new Error('Could not encode the mind map as PNG.'));
            }
        }, 'image/png');
    });
}
