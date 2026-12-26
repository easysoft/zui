import type {CustomContentProps, HElementProps} from '@zui/core';

export type MindmapSide = 'left' | 'right';

interface NodeFields {
    text: string;
    caption?: string;
    className?: string;
    readonly?: boolean;
    collapsed?: boolean;
    side?: MindmapSide;
    data?: Record<string, unknown>;
    [field: string]: unknown;
}

/** Input also accepts ZUI 1 tree data, including its original spelling of collapesed. */
export interface MindmapNodeInput extends NodeFields {
    id?: string | number;
    children?: readonly MindmapNodeInput[];
    color?: string | {h: number; s: number; l: number; a?: number} | {r: number; g: number; b: number; a?: number};
    subSide?: MindmapSide;
    collapesed?: boolean;
    index?: number;
}

/** A portable tree. Only immediate children of the root have a side. */
export interface MindmapNode extends NodeFields {
    id: string;
    children?: MindmapNode[];
    color?: string;
}

/** Structural fields are changed through dedicated commands. */
export type MindmapNodePatch = Partial<Pick<MindmapNode, 'text' | 'caption' | 'className' | 'color' | 'readonly' | 'data'>> & Record<string, unknown>;

export interface MindmapPosition {
    parentId: string;
    /** Zero based, in the destination array after removal. */
    index?: number;
    side?: MindmapSide;
}

export interface MindmapToggle {
    id: string;
    collapsed: boolean;
}

export type MindmapBranchChange = {id: string} & (
    | {type: 'add' | 'remove'; parentId: string; index: number; node: MindmapNode}
    | {type: 'move'; from: MindmapPosition; to: MindmapPosition}
);

export type MindmapChange = {id: string; history?: 'undo' | 'redo'} & (
    | MindmapBranchChange
    /** Each position refers to the tree before or after the whole edit. */
    | {type: 'batch'; changes: MindmapBranchChange[]}
    | {type: 'addMany' | 'removeMany'; parentId: string; index: number; nodes: MindmapNode[]}
    | {type: 'update'; previous: MindmapNodePatch; patch: MindmapNodePatch}
    | {type: 'toggle'; collapsed: boolean}
    | {type: 'toggleMany'; toggles: MindmapToggle[]}
);

export interface MindmapNodeRenderContext {
    depth: number;
    side?: MindmapSide;
    selected: boolean;
    collapsed: boolean;
}

export type MindmapAction = 'selectPrev' | 'selectNext' | 'selectLeft' | 'selectRight'
    | 'extendPrev' | 'extendNext'
    | 'moveUp' | 'moveDown' | 'moveLeft' | 'moveRight'
    | 'deleteNode' | 'addBrother' | 'addChild' | 'insertParent' | 'centerCanvas' | 'toggleNode'
    | 'undo' | 'redo' | 'zoomIn' | 'zoomOut' | 'zoomReset' | 'fitCanvas' | 'search' | 'focusBranch' | 'showMenu';

export type MindmapOptions = Omit<HElementProps, 'data' | 'onChange' | 'onSelect' | 'onToggle'> & {
    /** Read once at creation. Use setData() to replace an existing document. */
    data?: MindmapNodeInput;
    readonly?: boolean;
    draggable?: boolean;
    autoPan?: boolean;
    contextmenu?: boolean;
    hotkeys?: boolean | Partial<Record<MindmapAction, string | string[] | false>>;
    toolbar?: boolean;
    minimap?: boolean;
    showToggleButton?: boolean;
    showAddButton?: boolean;
    zoom?: number;
    zoomMin?: number;
    zoomMax?: number;
    wheelZoom?: boolean;
    trackpadPan?: boolean;
    hSpace?: number;
    vSpace?: number;
    nodeRender?: (node: Readonly<MindmapNode>, context: MindmapNodeRenderContext) => CustomContentProps['content'] | undefined;
    beforeChange?: (change: MindmapChange) => boolean | void;
    onChange?: (change: MindmapChange) => void;
    onToggle?: (info: MindmapToggle & {temporary: boolean}) => void;
    onSelect?: (id: string | null, ids: string[]) => void;
    onNodeClick?: (id: string, event: MouseEvent) => void;
};
