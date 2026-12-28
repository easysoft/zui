import type {CustomContentProps, HElementProps} from '@zui/core';

export type MindmapSide = 'left' | 'right';

export type MindmapLayout = 'both' | MindmapSide;

export interface MindmapTag {
    name: string;
    /** A six-digit hexadecimal color. */
    color: string;
}

export type MindmapTagInput = string | {name: string; color?: string};

export type MindmapTaskState = 'todo' | 'done';

export type MindmapTaskPriority = 'high' | 'medium' | 'low';

export type MindmapPriorityFilter = MindmapTaskPriority | 'unset';

export type MindmapTaskFilter = 'all' | MindmapTaskState;

/** Counts all descendant tasks, including hidden ones, but not the branch itself. */
export interface MindmapTaskProgress {
    done: number;
    total: number;
}

export type MindmapView = 'map' | 'outline' | 'split';

export type MindmapDensity = 'compact' | 'medium' | 'spacious';

export interface MindmapSearchOptions {
    /** Restrict the search to this node and its descendants within the current view. */
    rootId?: string;
    /** Temporarily display only matching nodes and their ancestors while searching. */
    matchesOnly?: boolean;
}

export interface MindmapReplaceOptions {
    /** Limit replacements to this branch. Defaults to the focused branch or the entire tree. */
    rootId?: string;
    /** Replace every editable occurrence instead of the first one. */
    all?: boolean;
}

export interface MindmapMarkdownOptions {
    /** Start at this node, including all folded descendants. Defaults to the current view root. */
    rootId?: string;
    /** Headings switch to lists at task groups and after level six. Defaults to nested lists. */
    format?: 'list' | 'heading';
}

/** Replacement is explicit. The optional title wraps multiple top-level items. */
export type MindmapImportOptions = {mode: 'append'; parentId: string} | {mode: 'replace'; title?: string};

export interface MindmapPngOptions {
    /** Render this node as the center of the image. Defaults to the current view root. */
    rootId?: string;
    /** Include folded descendants in the image only. Defaults to false. */
    expandAll?: boolean;
    /** Requested pixels per layout pixel. Defaults to 2 and scales down to fit large maps. */
    scale?: number;
    /** Space around the layout before scaling, in pixels. Defaults to 24. */
    padding?: number;
    /** A concrete CSS color, or 'transparent'. Defaults to the current theme background. */
    background?: string;
}

export type MindmapExportPreviewOptions = (MindmapPngOptions & {type?: 'png'}) | (MindmapMarkdownOptions & {type: 'markdown'});

export type MindmapThemeName = 'default' | 'ink' | 'forest' | 'candy' | 'midnight';

/** Numeric lengths are in pixels. The editor uses the same metrics as the node. */
export interface MindmapNodeTheme {
    background?: string;
    color?: string;
    borderColor?: string;
    borderWidth?: number;
    borderRadius?: number | string;
    padding?: number | string;
    fontSize?: number | string;
    fontWeight?: number | string;
    boxShadow?: string;
}

export interface MindmapTheme {
    /** Inherit a preset, overriding only the fields supplied here. */
    base?: MindmapThemeName;
    background?: string;
    color?: string;
    accent?: string;
    borderColor?: string;
    fontFamily?: string;
    /** Automatic colors for first-level branches and their descendants. */
    branchColors?: readonly string[];
    /** Stroke widths in pixels for first-level and deeper connections. */
    branchWidth?: number;
    lineWidth?: number;
    /** SVG stroke-dasharray for connections below the first level. */
    lineDash?: string;
    root?: MindmapNodeTheme;
    branch?: MindmapNodeTheme;
    node?: MindmapNodeTheme;
}

interface NodeFields {
    text: string;
    caption?: string;
    /** Multiline plain text shown on demand, outside the node's title. */
    note?: string;
    /** An absolute HTTP or HTTPS URL opened from the link icon. */
    link?: string;
    /** Omit this field for an ordinary node. */
    taskState?: MindmapTaskState;
    /** Only tasks may have priority. Omit to leave a task unranked. */
    priority?: MindmapTaskPriority;
    /** Show this node in the bookmark list when the search query is empty. */
    bookmarked?: boolean;
    className?: string;
    readonly?: boolean;
    collapsed?: boolean;
    side?: MindmapSide;
    data?: Record<string, unknown>;
    [field: string]: unknown;
}

/** Input also accepts ZUI 1 tree data, including its original spelling of collapesed. */
export interface MindmapNodeInput extends NodeFields {
    tags?: readonly MindmapTagInput[];
    id?: string | number;
    /** IDs of other nodes in the same document, in display order. */
    references?: readonly (string | number)[];
    children?: readonly MindmapNodeInput[];
    color?: string | {h: number; s: number; l: number; a?: number} | {r: number; g: number; b: number; a?: number};
    subSide?: MindmapSide;
    collapesed?: boolean;
    index?: number;
}

/** A portable tree. Only immediate children of the root have a side. */
export interface MindmapNode extends NodeFields {
    tags?: MindmapTag[];
    id: string;
    references?: string[];
    children?: MindmapNode[];
    color?: string;
}

/** Structural fields are changed through dedicated commands. */
export type MindmapNodePatch = Partial<Pick<MindmapNode, 'text' | 'caption' | 'note' | 'link' | 'references' | 'taskState' | 'priority' | 'bookmarked' | 'className' | 'color' | 'readonly' | 'data'>> & {tags?: readonly MindmapTagInput[]} & Record<string, unknown>;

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
    | {type: 'update'; previous: MindmapNodePatch; patch: MindmapNodePatch}
    | {type: 'move'; from: MindmapPosition; to: MindmapPosition}
);

export type MindmapChange = {id: string; history?: 'undo' | 'redo'} & (
    | MindmapBranchChange
    | {type: 'replace'; previous: MindmapNode; node: MindmapNode}
    /** Each position refers to the tree before or after the whole edit. */
    | {type: 'batch'; changes: MindmapBranchChange[]}
    | {type: 'addMany' | 'removeMany'; parentId: string; index: number; nodes: MindmapNode[]}
    | {type: 'toggle'; collapsed: boolean}
    | {type: 'toggleMany'; toggles: MindmapToggle[]}
);

export interface MindmapNodeRenderContext {
    depth: number;
    /** Visible direction, which may differ from the stored first-level side. */
    side?: MindmapSide;
    selected: boolean;
    collapsed: boolean;
}

export type MindmapAction = 'selectPrev' | 'selectNext' | 'selectLeft' | 'selectRight'
    | 'extendPrev' | 'extendNext'
    | 'moveUp' | 'moveDown' | 'moveLeft' | 'moveRight'
    | 'deleteNode' | 'addBrother' | 'addChild' | 'insertBefore' | 'insertParent' | 'pasteSibling' | 'centerCanvas' | 'toggleNode'
    | 'viewBack' | 'viewForward' | 'zoomIn' | 'zoomOut' | 'zoomReset' | 'fitCanvas' | 'fitSelection'
    | 'toggleTask' | 'prevTask' | 'nextTask' | 'undo' | 'redo' | 'search' | 'focusBranch' | 'showMenu' | 'showShortcuts';

export type MindmapOptions = Omit<HElementProps, 'data' | 'onChange' | 'onSelect' | 'onToggle'> & {
    /** Read once at creation. Use setData() to replace an existing document. */
    data?: MindmapNodeInput;
    /** Show the map (default), the editable outline, or both panes together. */
    view?: MindmapView;
    /** Narrow the current view to tasks with the given state and their ancestors. */
    taskFilter?: MindmapTaskFilter;
    /** A built-in theme name or a partial theme. Changes do not edit the document. */
    theme?: MindmapThemeName | (string & {}) | MindmapTheme;
    readonly?: boolean;
    draggable?: boolean;
    autoPan?: boolean;
    contextmenu?: boolean;
    hotkeys?: boolean | Partial<Record<MindmapAction, string | string[] | false>>;
    toolbar?: boolean;
    /** Show contextual actions for the current selection when the toolbar is enabled. */
    nodeToolbar?: boolean;
    minimap?: boolean;
    showToggleButton?: boolean;
    /** Show completion counts on branches with tasks. Defaults to true. */
    showTaskProgress?: boolean;
    showAddButton?: boolean;
    zoom?: number;
    zoomMin?: number;
    zoomMax?: number;
    /** Keep visible content fitted until the user pans or zooms. Defaults to false. */
    autoFit?: boolean;
    wheelZoom?: boolean;
    trackpadPan?: boolean;
    /** Display all branches on one side without rewriting their saved directions. */
    layout?: MindmapLayout;
    /** Animate layout changes unless the user prefers reduced motion. Defaults to true. */
    animation?: boolean;
    /** Spacing preset. Defaults to medium. Explicit gaps override each axis independently. */
    density?: MindmapDensity;
    hSpace?: number;
    vSpace?: number;
    nodeRender?: (node: Readonly<MindmapNode>, context: MindmapNodeRenderContext) => CustomContentProps['content'] | undefined;
    beforeChange?: (change: MindmapChange) => boolean | void;
    onChange?: (change: MindmapChange) => void;
    onToggle?: (info: MindmapToggle & {temporary: boolean}) => void;
    onSelect?: (id: string | null, ids: string[]) => void;
    onNodeClick?: (id: string, event: MouseEvent) => void;
    onAutoFitChange?: (enabled: boolean) => void;
    onMinimapChange?: (visible: boolean) => void;
    /** A user selected a layout or built-in theme from the actions menu. */
    onLayoutChange?: (layout: MindmapLayout) => void;
    onThemeChange?: (theme: MindmapThemeName) => void;
    onDensityChange?: (density: MindmapDensity) => void;
    onAnimationChange?: (enabled: boolean) => void;
    onViewChange?: (view: MindmapView) => void;
    onTaskFilterChange?: (filter: MindmapTaskFilter) => void;
};
