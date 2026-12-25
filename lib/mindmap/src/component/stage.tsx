import type {ComponentChildren} from 'preact';
import type {ReadonlySignal} from '@zui/core';
import type {Viewport} from '../viewport';

export function Stage({view, children}: {view: ReadonlySignal<Viewport>; children: ComponentChildren}) {
    const {x, y, zoom} = view.value;
    return <div className="mindmap-stage" style={{transform: `translate(${x}px, ${y}px) scale(${zoom})`}}>{children}</div>;
}
