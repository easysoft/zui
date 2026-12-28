import {HElement, batch, dom, downloadFile, enterFullscreen, getFullscreenElement, i18n, signal} from '@zui/core';
import {createRef, render} from 'preact';
import {mindmapI18n, priorityKeys, priorityOptions} from '../i18n';
import {markdownRoot, parseMarkdown, toMarkdown} from '../markdown';
import {isProtected, isTaskPriority, isWebLink, MindmapModel, reverseChange, snapshot, titleLines} from '../model';
import {balanceSides, createBranchPalette, layoutMindmap, resolveDensity, selectionBounds, siblingGap} from '../layout';
import {resolveTheme, themeNames} from '../theme';
import {anchorViewport, clampZoom, fitViewport, isTrackpadPan, layoutOrigin, reveal, toWorld, visibleArea, wheelZoom, zoomAt} from '../viewport';
import {InsertButton, MindmapItem, type InsertHint} from './node';
import {DetailPreview, showNodeDetail, type DetailHint, type PreviewDetail} from './node-detail';
import {showReferences, showRemovalImpact} from './references';
import {ReferenceLines, type ReferenceDraft} from './reference-lines';
import {Actions, Navigation, OutlinePath, outlinePathHeight, SelectionButton, TaskFilterBar, Toolbar} from './toolbar';
import {TagEditor} from './tags';
import {NodeSidebar} from './node-sidebar';
import {NodeToolbar, type NodeTool} from './node-toolbar';
import {Minimap} from './minimap';
import {Stage} from './stage';
import {markResults, SearchBar, type SearchResults} from './search';
import {moveChoices, MoveToMenu, type MoveChoices} from './move-to';
import {interactive, MindmapDrag, type DragOptions} from './drag';
import {OutlineResize} from './outline-resize';
import {OutlineFilter} from './outline-filter';
import {bindKeyboard, continuationKey, keyboardPosition, shortcutLabel} from './keyboard';
import {showShortcuts} from './shortcuts';
import {showMenu, type MenuCommand, type MenuEntry} from './menu';
import {bindClipboard, cloneBranches, copyBranches, copyMarkdown, copyPng, matchesCopy} from './clipboard';
import {animateLayoutChange, motionEnabled, type LayoutChange} from './layout-motion';
import {renderPng} from './png';
import {showExportPreview} from './export-preview';
import {showImportPreview} from './import-preview';

import type {Signal} from '@zui/core';
import type {RenderableProps} from 'preact';
import type {Translate} from '../i18n';
import type {Layout, LayoutNode, Point, Size} from '../layout';
import type {Mutation, NodeReference, NoteHit} from '../model';
import type {Viewport} from '../viewport';
import type {MindmapAction, MindmapChange, MindmapDensity, MindmapExportPreviewOptions, MindmapImportOptions, MindmapLayout, MindmapMarkdownOptions, MindmapNode, MindmapNodeInput, MindmapNodePatch, MindmapOptions, MindmapPngOptions, MindmapPosition, MindmapReplaceOptions, MindmapSearchOptions, MindmapTagInput, MindmapPriorityFilter, MindmapTaskPriority, MindmapTaskFilter, MindmapTaskState, MindmapView} from '../types';

interface HistoryEntry {
    op: Mutation;
    selection: readonly string[];
}

interface Creation {
    op: Mutation;
    past: HistoryEntry[];
    future: HistoryEntry[];
}

interface TitleEdit {
    id: string;
    outline?: boolean;
    initialText?: string;
    creation?: Creation;
}

type TaskStep = MindmapNode | 'back' | 'locate';

interface NodeCriteria {
    tag?: string;
    priority?: MindmapPriorityFilter;
}

interface TaskFilter extends NodeCriteria {
    state?: MindmapTaskState;
    branch?: MindmapNode;
    branchColor?: ReturnType<typeof createBranchPalette>;
    previous?: TaskFilter;
    view: Viewport;
    selection: readonly string[];
    top: number;
}

interface BranchFocus {
    node: MindmapNode;
    view: Viewport;
    selection: readonly string[];
    branchColor: ReturnType<typeof createBranchPalette>;
}

const viewHistoryLimit = 50;

interface ViewLocation {
    view: Viewport;
    selection: readonly string[];
    top: number;
    outlineActive: boolean;
    autoFit: boolean;
    focus?: BranchFocus;
    filter?: TaskFilter;
    // Only the temporary folds touched by this jump, never a document snapshot.
    folds: Map<string, boolean | undefined>;
}

type Notice = {action: 'removed' | 'merged' | 'replaced' | 'imported' | 'tasksCompleted' | 'tasksReopened'; count: number}
    | 'markdownFileRequired' | 'importUnavailable' | 'pasteHint' | 'pasteSiblingHint' | 'balanced'
    | 'markdownCopied' | 'copyMarkdownFailed' | 'markdownSaved' | 'markdownFailed' | 'todosCopied' | 'copyTodosFailed'
    | 'imageCopied' | 'copyImageFailed' | 'imageSaved' | 'exportFailed' | 'jsonSaved' | 'jsonFailed' | 'fullscreenFailed' | null;

function MapNotice({message, translate, onUndo}: {message: Signal<Notice>; translate: Translate; onUndo: () => void}) {
    const value = message.value;
    return value ? (
        <div className="mindmap-notice" role="status">
            {typeof value === 'object' ? translate(value.action, [value.count]) : translate(value)}
            {typeof value === 'object' && <button type="button" onClick={onUndo}>{translate('undo')}</button>}
        </div>
    ) : null;
}

export class Mindmap extends HElement<MindmapOptions> {
    static NAME = 'Mindmap';
    static i18n = mindmapI18n;
    static customProps = ['onChange', 'onNodeClick', 'onSelect', 'onToggle', 'onAutoFitChange', 'onMinimapChange', 'onLayoutChange', 'onThemeChange', 'onDensityChange', 'onAnimationChange', 'onViewChange', 'onTaskFilterChange'];

    private _host = createRef<HTMLDivElement>();
    private _outlineRef = createRef<HTMLDivElement>();
    private _outlineResize = createRef<OutlineResize>();
    private _outlineHost?: HTMLDivElement | null;
    private _outlineWidth = 0;
    private _outlinePath = signal<MindmapNode[]>([]);
    private _outlineDirection = signal<'up' | 'down' | null>(null);
    private _outlineActive = signal(false);
    private _tagPicker = signal(false);
    private _sidebar = signal<'open' | 'pinned' | null>(null);
    private _controls = createRef<HTMLDivElement>();
    private _actions = createRef<HTMLDivElement>();
    private _fullscreen = signal(false);
    private _watchedPanel?: HTMLDivElement;
    private _autoFit: boolean;
    private _minimap: Signal<boolean>;
    private _outlineOpen: Signal<boolean>;
    private _filter?: TaskFilter;
    private _matches?: {filter: TaskFilter; root: MindmapNode; visible: Set<string>; hits: Set<string>};
    private _outlineTop = 0;
    private _pendingView?: 'fit' | 'fitCanvas' | 'fitSelection' | 'search' | 'reveal' | 'layout' | 'restore' | 'locate';
    private _viewHistory = signal<{viewBack: ViewLocation[]; viewForward: ViewLocation[]}>({viewBack: [], viewForward: []});
    private _search = signal<SearchResults | null>(null);
    private _destinations = signal<MoveChoices | null>(null);
    private _searchInput?: HTMLInputElement;
    private _replaceInput?: HTMLInputElement;
    private _clearHit?: () => void;
    private _searchOrigin?: Viewport;
    private _searchPath: string[] = [];
    private _focus?: BranchFocus;
    private _model: MindmapModel;
    private _renderNodes?: Map<string, MindmapNode>;
    private _sizes = new Map<string, Size>();
    private _temporary = new Map<string, boolean>();
    private _branchColor = createBranchPalette();
    private _theme: ReturnType<typeof resolveTheme>;
    private _direction: MindmapLayout;
    private _density: MindmapDensity;
    private _animation: Signal<boolean>;
    private _remeasureAppearance = false;
    private _layout: Signal<Layout>;
    private _view = signal({x: 0, y: 0, zoom: 1});
    private _size = signal({width: 0, height: 0});
    private _selection = signal<readonly string[]>([]);
    private _boxCount = signal<number | null>(null);
    private _anchor?: string;
    private _cut = signal<ReadonlySet<string> | null>(null);
    private _clipboard?: ReturnType<typeof copyBranches> & {referenceIds: readonly string[]};
    private _editor = signal<TitleEdit | null>(null);
    private _insertHint = signal<InsertHint | null>(null);
    private _detailHint = signal<DetailHint | null>(null);
    private _referenceDraft = signal<ReferenceDraft | null>(null);
    private _relatedRows: Element[] = [];
    private _hoverPeer?: HTMLElement;
    private _insertTimer?: number;
    private _focusEditor = false;
    private _layoutChange?: LayoutChange;
    private _finishMotion?: (layout?: Layout) => LayoutChange['previous'];
    private _observer?: ResizeObserver;
    private _observed = new Set<HTMLElement>();
    private _lastLayout?: Layout;
    private _unbindInputs: (() => void)[] = [];
    private _drag?: MindmapDrag;
    private _lastWheelPan = -Infinity;
    private _checking = false;
    private _past: HistoryEntry[] = [];
    private _future: HistoryEntry[] = [];
    private _message = signal<Notice>(null);
    private _closeMenu?: () => void;
    private _closePreview?: () => void;
    private _closeImport?: () => void;
    private _picker = createRef<HTMLInputElement>();
    private _noticeTimer?: number;

    constructor(props: MindmapOptions) {
        super(props);
        this._autoFit = !!props.autoFit;
        this._minimap = signal(!!props.minimap);
        this._outlineOpen = signal(props.view === 'outline');
        this._outlineActive.value = this._outlineOpen.peek();
        this._model = new MindmapModel(props.data === undefined ? {text: this._translate('root')} : props.data);
        this._theme = resolveTheme(props.theme);
        this._direction = props.layout ?? 'both';
        this._density = props.density ?? 'medium';
        this._animation = signal(props.animation !== false);
        this._view.value = this._initialView();
        if (props.taskFilter === 'todo' || props.taskFilter === 'done') {
            this._filter = {state: props.taskFilter, view: this._view.peek(), selection: [], top: 0};
        }
        this._layout = signal(this._compute(props));
        if (this._filter) {
            this._pendingView = 'fit';
        } else if (!this._autoFit && this._layout.peek().branchSide) {
            this._pendingView = 'layout';
        }
    }

    private _translate: Translate = (key, args) => i18n<string>(
        [this.props.i18n, mindmapI18n], key, args, undefined, this.props.lang?.toLowerCase().replace('-', '_'), 'Mindmap',
    ) ?? key;

    private _initialView() {
        const {zoom, zoomMin, zoomMax} = this.props;
        return {x: 0, y: 0, zoom: clampZoom(zoom ?? 1, zoomMin, zoomMax)};
    }

    private get _contentRoot() {
        return this._focus?.node ?? this._model.root;
    }

    private get _viewRoot() {
        return this._filter?.branch ?? this._contentRoot;
    }

    private get _filtering() {
        return !!this._filter || !!this._search.peek()?.visible;
    }

    private get _inOutline() {
        return this._outlineActive.peek();
    }

    private get _activeHost() {
        return this._inOutline ? this._outlineHost : this._host.current;
    }

    private _compute(props: MindmapOptions = this.props, image?: {root: MindmapNode; sizes: Map<string, Size>; expandAll?: boolean}) {
        const {root = this._viewRoot, sizes = this._sizes, expandAll} = image ?? {};
        const opened = this._drag?.opened;
        const temporary = this._searchPath.length || opened?.length ? new Map(this._temporary) : this._temporary;
        for (const id of this._searchPath) {
            temporary.set(id, false);
        }
        opened?.forEach(id => temporary.set(id, false));
        const branchPalette = root === this._focus?.node ? this._focus.branchColor : !image && this._filter?.branchColor;
        const palette = root === this._model.root ? this._branchColor : branchPalette || createBranchPalette();
        const {branchColors, rootColor} = this._theme;
        const {hSpace, vSpace} = resolveDensity(this._density);
        // A focused subtree inherits the original branch even after switching back to both sides.
        let branch = root === this._model.root ? undefined : root;
        while (branch && !branch.side) {
            branch = this._model.parents.get(branch.id);
        }
        const side = this._direction === 'left' || this._direction === 'right' ? this._direction : branch?.side;
        const visible = !image && this._search.peek()?.visible;
        const include = visible ? (node: MindmapNode) => visible.has(node.id) : !image && this._filter ? this._includeTask : undefined;
        return layoutMindmap(
            root, sizes, expandAll || include ? 'expand' : temporary, props.hSpace ?? hSpace, props.vSpace ?? vSpace,
            node => palette(node, branchColors), side, rootColor, include,
        );
    }

    getData(): MindmapNode {
        return snapshot(this._model.root);
    }

    getView(): MindmapView {
        return this._outlineOpen.peek() ? 'outline' : 'map';
    }

    setView(view: MindmapView): boolean {
        if (this._checking || view === this.getView() || (view !== 'map' && view !== 'outline')) {
            return false;
        }
        this._changeView(view);
        this.props.onViewChange?.(view);
        return true;
    }

    private _changeView(view: MindmapView) {
        this._closeMenu?.();
        this._drag?.cancel();
        this._hideDetail();
        this._finish();
        if (this._outlineHost && !this._searchOrigin) {
            this._outlineTop = this._outlineHost.scrollTop;
        }
        const open = view === 'outline';
        this._outlineActive.value = open;
        this._outlineOpen.value = open;
    }

    private _exportRoot(rootId?: string) {
        const root = rootId === undefined ? this._contentRoot : this._model.nodes.get(rootId);
        if (!root) {
            throw new RangeError('Unknown mind map export root.');
        }
        return root;
    }

    importMarkdown(text: string, options: MindmapImportOptions) {
        return !this.props.readonly && !this._checking && this._import(parseMarkdown(text), options);
    }

    private _import(roots: MindmapNodeInput[], options: MindmapImportOptions) {
        if (this.props.readonly || this._checking || this._editor.peek() || !roots.length) {
            return false;
        }
        const previous = this._model;
        const size = previous.nodes.size;
        let op: Mutation | undefined;
        if (options?.mode === 'append' && previous.contains(this._viewRoot.id, options.parentId)) {
            op = previous.addMany(options.parentId, roots);
            if (op) {
                this._expandPath(op, options.parentId);
            }
        } else if (options?.mode === 'replace' && !this._focus && !isProtected(previous.root)) {
            let next: MindmapModel;
            try {
                next = new MindmapModel(markdownRoot(roots, options.title?.trim() || this._translate('root')));
            } catch {
                return false;
            }
            // Earlier undo entries reference the original nodes and indexes. Restore the same model.
            op = {
                change: {type: 'replace', id: next.root.id, previous: previous.root, node: next.root},
                apply: () => this._installDocument(next),
                revert: () => this._installDocument(previous),
            };
        }
        if (!op || !this._commit(op)) {
            return false;
        }
        // An onChange handler may load another document or apply a follow-up edit.
        if (this._past.at(-1)?.op !== op) {
            return true;
        }
        if (options.mode === 'append') {
            this._clearFilters();
            this._selectMany([op.change.id]);
            this._pendingView = 'reveal';
        }
        this._notice({action: 'imported', count: this._model.nodes.size - (options.mode === 'append' ? size : 0)});
        return true;
    }

    private _pickImport(format: 'markdown' | 'json') {
        const picker = this._picker.current;
        if (!picker || this.props.readonly || !window.HTMLDialogElement?.prototype.showModal) {
            this._notice('importUnavailable');
            return false;
        }
        picker.accept = format === 'json' ? '.json' : '.md,.markdown';
        picker.click();
        return true;
    }

    openImportPreview(file?: File): boolean {
        const host = this._host.current;
        if (this._checking || this.props.readonly || !host?.isConnected || !window.HTMLDialogElement?.prototype.showModal) {
            return false;
        }
        if (!file) {
            return this._pickImport('markdown');
        }
        if (!/\.(md|markdown|json)$/i.test(file.name)) {
            this._notice('markdownFileRequired');
            return false;
        }
        this._finish();
        const target = this._selected ? this._model.nodes.get(this._selected) : this._viewRoot;
        if (!host.isConnected || this.props.readonly) {
            return false;
        }
        if (!target || target.readonly) {
            this._notice('importUnavailable');
            return false;
        }
        this._drag?.cancel();
        this._closeMenu?.();
        this.closeExportPreview();
        this.closeImportPreview();
        this._closeImport = showImportPreview(host.parentElement!, {
            file,
            existing: this._model.nodes,
            target,
            canReplace: !this._focus && !isProtected(this._model.root),
            translate: this._translate,
            onImport: (roots, options) => {
                const changed = this._import(roots, options);
                if (changed) {
                    host.focus({preventScroll: true});
                }
                return changed;
            },
            onClose: () => {
                this._closeImport = undefined;
            },
        });
        return true;
    }

    closeImportPreview(): boolean {
        if (!this._closeImport) {
            return false;
        }
        this._closeImport();
        return true;
    }

    private _fileDrag = (event: DragEvent) => {
        const data = event.dataTransfer;
        if (!data?.types.includes('Files')) {
            return;
        }
        const host = event.currentTarget as HTMLElement;
        event.preventDefault();
        event.stopPropagation();
        data.dropEffect = this.props.readonly ? 'none' : 'copy';
        host.classList.toggle('is-file-over', event.type === 'dragover' && !this.props.readonly);
        if (event.type === 'drop' && !this.props.readonly) {
            if (data.files.length === 1) {
                this.openImportPreview(data.files[0]);
            } else {
                this._notice('markdownFileRequired');
            }
        }
    };

    exportMarkdown(options?: MindmapMarkdownOptions): string {
        return toMarkdown([this._exportRoot(options?.rootId)], options?.format);
    }

    async copyAsMarkdown(options?: MindmapMarkdownOptions): Promise<void> {
        await copyMarkdown(this.exportMarkdown(options));
    }

    async copyTodoList(rootId?: string): Promise<boolean> {
        return this._copyTodos([rootId === undefined ? this._viewRoot : this._exportRoot(rootId)]);
    }

    private async _copyTodos(nodes: readonly MindmapNode[]) {
        const text = toMarkdown(this._model.todoBranches(nodes));
        if (!text) {
            return false;
        }
        await copyMarkdown(text);
        return true;
    }

    /** Export the measured diagram, including nodes outside the viewport, without moving the camera. */
    async exportPng(options?: MindmapPngOptions): Promise<Blob> {
        // A synchronous setData(), fold or title change may still need a second layout pass.
        if (this._layout.peek() !== this._lastLayout) {
            await new Promise(requestAnimationFrame);
        }
        const host = this._host.current;
        const layout = this._layout.peek();
        if (!host?.isConnected || !host.clientWidth || !host.clientHeight || layout !== this._lastLayout) {
            throw new Error('Mindmap must be mounted and visible to export a PNG.');
        }
        const root = this._exportRoot(options?.rootId);
        if (!this._filtering && root === this._viewRoot && (!options?.expandAll || ![...layout.items.values()].some(item => item.collapsed))) {
            return renderPng(host, layout, options);
        }

        // A new root or hidden descendants need fresh measurements. Keep the live map untouched.
        const layer = document.createElement('div');
        layer.className = 'mindmap-viewport';
        layer.style.visibility = 'hidden';
        layer.inert = true;
        const sizes = new Map<string, Size>();
        const compute = () => this._compute(this.props, {root, sizes, expandAll: options?.expandAll});
        const items = [...compute().items.values()];
        const props = {...this.props, showAddButton: false, showToggleButton: false};
        try {
            render(<div className="mindmap-stage">{this._diagram(items, props, 'image')}</div>, layer);
            host.parentElement!.append(layer);
            for (const node of layer.querySelectorAll<HTMLElement>('.mindmap-stage > .mindmap-node')) {
                sizes.set(node.dataset.id!, {width: node.offsetWidth, height: node.offsetHeight});
            }
            // renderPng snapshots the DOM before its first await.
            return renderPng(layer, compute(), options);
        } finally {
            render(null, layer);
            layer.remove();
        }
    }

    copyAsImage(options?: MindmapPngOptions): Promise<void> {
        return copyPng(() => this.exportPng(options));
    }

    openExportPreview(options: MindmapExportPreviewOptions = {}): boolean {
        const host = this._host.current;
        const root = options.rootId === undefined ? this._contentRoot : this._model.nodes.get(options.rootId);
        if (this._checking || !root || !host?.isConnected || !host.clientWidth || !host.clientHeight || !window.HTMLDialogElement?.prototype.showModal) {
            return false;
        }
        // Opening a modal blurs the editor. Apply that change before reading the preview title.
        this._finish();
        if (!host.isConnected || this._model.nodes.get(root.id) !== root) {
            return false;
        }
        this._closeMenu?.();
        this.closeExportPreview();
        this.closeImportPreview();
        this._closePreview = showExportPreview(host.parentElement!, {
            root,
            options: {...options, rootId: root.id},
            translate: this._translate,
            generate: settings => this.exportPng(settings),
            onClose: (downloaded) => {
                this._closePreview = undefined;
                if (downloaded) {
                    this._notice(options.type === 'markdown' ? 'markdownSaved' : 'imageSaved');
                }
            },
        });
        return true;
    }

    closeExportPreview(): boolean {
        if (!this._closePreview) {
            return false;
        }
        this._closePreview();
        return true;
    }

    setData(input: MindmapNodeInput): boolean {
        if (this._checking) {
            return false;
        }
        const model = new MindmapModel(input);
        const filtered = !!this._filter?.state;
        this._closeMenu?.();
        this.closeExportPreview();
        this.closeImportPreview();
        this._drag?.cancel();
        this._past.length = this._future.length = 0;
        this._notice();
        batch(() => {
            this._installDocument(model);
            this._layout.value = this._compute();
            this._pendingView = !this._autoFit && this._layout.peek().branchSide ? 'layout' : undefined;
            this._selectMany([]);
        });
        if (filtered) {
            this.props.onTaskFilterChange?.('all');
        }
        return true;
    }

    private _installDocument(model: MindmapModel) {
        this._matches = undefined;
        this._tagPicker.value = false;
        this._finishMotion?.();
        this._viewHistory.value = {viewBack: [], viewForward: []};
        this._focus = undefined;
        this._filter = undefined;
        this._lastWheelPan = -Infinity;
        this._pendingView = undefined;
        this._cut.value = null;
        this._clipboard = undefined;
        this._searchOrigin = undefined;
        this._outlineTop = 0;
        if (this._outlineHost) {
            this._outlineHost.scrollTop = 0;
        }
        this._searchPath = [];
        if (this._search.peek()) {
            this._markSearch(null);
            this._search.value = null;
        }
        this._layoutChange = undefined;
        this._model = model;
        this._branchColor = createBranchPalette();
        this._renderNodes = undefined;
        this._sizes.clear();
        this._temporary.clear();
        this._editor.value = null;
        this._view.value = this._initialView();
    }

    canUndo() {
        return !this.props.readonly && !this._editor.peek() && !!this._past.length;
    }

    canRedo() {
        return !this.props.readonly && !this._editor.peek() && !!this._future.length;
    }

    undo() {
        return this.canUndo() && this._commit(this._past.at(-1)?.op, 'undo');
    }

    redo() {
        return this.canRedo() && this._commit(this._future.at(-1)?.op, 'redo');
    }

    private _applyHistory = (action: 'undo' | 'redo') => {
        if (this[action]()) {
            this._activeHost?.focus({preventScroll: true});
        }
    };

    private _notice(message: Notice = null) {
        window.clearTimeout(this._noticeTimer);
        this._message.value = message;
        if (message) {
            this._noticeTimer = window.setTimeout(() => this._notice(), 5000);
        }
    }

    private _record(op: Mutation, selection: readonly string[], history?: MindmapChange['history'], creation?: Creation) {
        const undo = history === 'undo';
        if (creation) {
            if (undo) {
                const entry = this._past.at(-1);
                this._past = creation.past;
                this._future = creation.future;
                return entry;
            }
            const added = creation.op.change;
            if (added.type === 'add' && op.change.type === 'update' && op.change.patch.text !== undefined) {
                // Redo reinserts the live node. Keep the event snapshot in sync with its first title.
                added.node.text = op.change.patch.text;
                return;
            }
        }
        const restore = history && (undo ? this._past : this._future).pop();
        if (!history) {
            this._future.length = 0;
        }
        if (op.revert) {
            const stack = undo ? this._future : this._past;
            stack.push({op, selection});
            if (stack.length > 100) {
                stack.shift();
            }
        } else {
            this._past.length = 0;
        }
        return restore;
    }

    private _commit(op?: Mutation & {nextTask?: string | null}, history?: MindmapChange['history'], creation?: Creation): boolean {
        const viewOnly = op?.change.type === 'toggleMany' && !op.change.toggles.length;
        if (!op || (this.props.readonly && !viewOnly) || this._checking) {
            return false;
        }
        // Adding children under a temporarily opened path must not persist the navigation.
        if (!history && op.expand) {
            op.expand = op.expand.filter(node => node !== this._focus?.node && this._temporary.get(node.id) !== false);
        }
        const {expand} = op;
        const undo = history === 'undo';
        const change = history ? {...(undo ? reverseChange(op.change) : op.change), history} : op.change;
        if (!viewOnly && this.props.beforeChange) {
            this._checking = true;
            try {
                if (this.props.beforeChange(structuredClone(change)) === false) {
                    return false;
                }
            } finally {
                this._checking = false;
            }
        }
        this._drag?.cancel();
        this._closeMenu?.();
        this.closeExportPreview();
        this.closeImportPreview();
        const selection = this._selection.peek();
        const size = this._model.nodes.size;
        const filtered = !!this._filter?.state;
        const restore = !viewOnly && this._record(op, selection, history, creation);
        if (undo) {
            op.revert!();
        } else {
            op.apply();
        }
        if (!viewOnly) {
            this._renderNodes = undefined;
            this._matches = undefined;
        }
        if (op.renameTag) {
            const {from, to} = op.renameTag;
            // Follow a renamed tag through nested filters and undo, including saved view locations.
            const rename = (filter?: TaskFilter) => {
                while (filter) {
                    if (filter.tag === (undo ? to : from)) {
                        filter.tag = undo ? from : to;
                    }
                    filter = filter.previous;
                }
            };
            rename(this._filter);
            const {viewBack, viewForward} = this._viewHistory.peek();
            [...viewBack, ...viewForward].forEach(location => rename(location.filter));
        }
        // A fold restored by undo or redo supersedes a temporary reveal.
        if (change.type === 'toggle') {
            this._temporary.delete(change.id);
        } else if (change.type === 'toggleMany') {
            change.toggles.forEach(toggle => this._temporary.delete(toggle.id));
        }

        const temporary = op.temporary?.map(({id, collapsed}) => ({id, collapsed: undo ? !collapsed : collapsed}))
            .filter(({id, collapsed}) => (this._temporary.get(id) ?? !!this._model.nodes.get(id)?.collapsed) !== collapsed);
        temporary?.forEach(({id, collapsed}) => this._setTemporary(id, collapsed));
        expand?.forEach((node) => {
            node.collapsed = undo;
        });
        // An API call or undo may have removed the focused branch or one of its ancestors.
        if (this._focus && !this._model.nodes.has(this._focus.node.id)) {
            this._view.value = this._focus.view;
            this._filter = undefined;
            this._searchOrigin = undefined;
            this._focus = undefined;
            this._pendingView = undefined;
            this._sizes.clear();
        }
        if (this._filter && !this._hasTaskScope(this._filter)) {
            this._filter = undefined;
            this._sizes.clear();
            this._pendingView = 'fit';
        }
        if (change.type !== 'toggle' && change.type !== 'toggleMany') {
            this._cut.value = null;
        }
        const removed = size - this._model.nodes.size;
        if (removed > 0 || change.type === 'move' || change.type === 'batch') {
            this._pruneViewHistory();
        }
        if (undo || removed <= 0 || change.type === 'replace') {
            this._notice();
        } else if (change.type === 'batch' && change.changes[0].type === 'update') {
            this._notice({action: 'merged', count: removed + 1});
        } else {
            this._notice({action: 'removed', count: removed});
        }
        const search = this._search.peek();
        if (search && change.type !== 'toggle') {
            // Never silently widen a branch-only replacement after a removal or move.
            if (search.rootId && !this._model.contains(this._viewRoot.id, search.rootId)) {
                this._showResult(null);
            } else {
                const result = this._results(search.query, !!search.offsets, search, search.ids[search.index]);
                this._search.value = result;
                this._searchPath = this._collapsedParents(result.ids[result.index]);
                if (search.offsets || result.visible) {
                    this._pendingView = 'search';
                }
            }
        }
        const layout = this._compute();
        if (change.type === 'toggle' || change.type === 'toggleMany') {
            this._startReflow(true, change.type === 'toggle' ? change.id : undefined);
        } else if (op.animate) {
            this._layoutChange = {id: change.id, from: this._layout.peek()};
        }
        batch(() => {
            this._layout.value = layout;
            if (restore) {
                if (!this._restoreSelection(restore.selection)) {
                    this._reveal(this._selected);
                }
            } else if (op.nextTask !== undefined) {
                this._selectMany(op.nextTask ? [op.nextTask] : [], undefined, false);
                this._pendingView = 'reveal';
            } else if (change.type === 'replace') {
                this._selectMany([change.id], change.id, false);
            } else if (selection.some(id => !layout.items.has(id) && (!this._search.peek()?.visible || !this._model.nodes.has(id)))) {
                this._editor.value = null;
                const first = change.type === 'batch' ? change.changes[0] : change;
                if (this._filter) {
                    // A completed task may disappear. Do not transfer its next shortcut to a parent.
                    this._selectMany(selection.filter(id => layout.items.has(id)), undefined, false);
                } else if (first.type === 'remove' && !selection.some(id => layout.items.has(id))) {
                    const siblings = this._model.nodes.get(first.parentId)?.children;
                    const next = siblings?.[first.index]?.id ?? siblings?.[first.index - 1]?.id ?? first.parentId;
                    this._restoreSelection([next]);
                } else {
                    this._restoreSelection(selection);
                }
            }
            if (this._editor.peek() && this._model.nodes.get(this._editor.peek()!.id)?.readonly) {
                this._editor.value = null;
            }
        });
        if (change.type === 'replace') {
            this._pendingView = 'fit';
        }
        if (change.type === 'toggle') {
            this.props.onToggle?.({id: change.id, collapsed: change.collapsed, temporary: false});
        } else if (change.type === 'toggleMany') {
            change.toggles.forEach(toggle => this.props.onToggle?.({...toggle, temporary: false}));
        } else if (expand) {
            expand.forEach(node => this.props.onToggle?.({id: node.id, collapsed: undo, temporary: false}));
        }
        temporary?.forEach(toggle => this.props.onToggle?.({...toggle, temporary: true}));
        if (filtered && !this._filter) {
            this.props.onTaskFilterChange?.('all');
        }
        if (!viewOnly) {
            this.props.onChange?.(structuredClone(change));
        }
        return true;
    }

    addNode(parentId: string, node: MindmapNodeInput, index?: number): string | false {
        const op = this._model.add(parentId, node, index);
        return op && this._commit(op) ? op.change.id : false;
    }

    insertParent(ids: string | readonly string[], node: MindmapNodeInput = {text: this._translate('parentTopic')}): string | false {
        const targets = typeof ids === 'string' ? [ids] : ids;
        if (!Array.isArray(targets) || targets.includes(this._viewRoot.id) || this.props.readonly) {
            return false;
        }
        const op = this._model.insertParent(targets, node, this._inOutline || !!this._layout.peek().branchSide);
        return op && this._commit(op) ? op.change.id : false;
    }

    private _insertParent(ids: readonly string[]) {
        const id = this.insertParent(ids);
        if (id) {
            this.editNode(id);
        }
    }

    splitNode(id: string, mode: 'siblings' | 'children') {
        if (this.props.readonly || (mode === 'siblings' && id === this._viewRoot.id)) {
            return false;
        }
        return this._commit(this._model.split(id, mode));
    }

    mergeNodes(ids: readonly string[]) {
        if (this.props.readonly || !Array.isArray(ids) || ids.includes(this._viewRoot.id)) {
            return false;
        }
        return this._commit(this._model.merge(ids, this._inOutline || !!this._layout.peek().branchSide));
    }

    setTag(ids: string | readonly string[], tag: MindmapTagInput, present = true) {
        return !this.props.readonly && this._commit(this._model.setTag(typeof ids === 'string' ? [ids] : ids, tag, present));
    }

    updateTag(name: string, tag: MindmapTagInput) {
        return !this.props.readonly && this._commit(this._model.updateTag(name, tag));
    }

    getTagFilter() {
        return this._filter?.tag ?? null;
    }

    setTagFilter(name: string | null) {
        if (name !== null && !this._model.tags.has(name)) {
            return false;
        }
        return this._changeTaskFilter(this.getTaskFilter(), this.props, undefined, {...this._filter, tag: name ?? undefined});
    }

    setTaskPriority(ids: string | readonly string[], priority: MindmapTaskPriority | null) {
        return !this.props.readonly && this._commit(this._model.setTaskPriority(typeof ids === 'string' ? [ids] : ids, priority));
    }

    getPriorityFilter() {
        return this._filter?.priority ?? null;
    }

    setPriorityFilter(priority: MindmapPriorityFilter | null) {
        if (priority !== null && priority !== 'unset' && !isTaskPriority(priority)) {
            return false;
        }
        return this._changeTaskFilter(this.getTaskFilter(), this.props, undefined, {...this._filter, priority: priority ?? undefined});
    }

    private _clearFilters = () => {
        const state = this._filter?.state;
        if (this._changeTaskFilter('all', this.props, undefined, {}) && state) {
            this.props.onTaskFilterChange?.('all');
        }
    };

    getTaskFilter(): MindmapTaskFilter {
        return this._filter?.state ?? 'all';
    }

    setTaskFilter(filter: MindmapTaskFilter) {
        if (!this._changeTaskFilter(filter, this.props)) {
            return false;
        }
        this.props.onTaskFilterChange?.(filter);
        return true;
    }

    private _hasTaskScope({branch}: TaskFilter, root = this._contentRoot) {
        return !branch || (this._model.nodes.get(branch.id) === branch && this._model.contains(root.id, branch.id));
    }

    private _stepTaskFilter(step: TaskStep) {
        if (typeof step === 'string' ? !this._filter : !this._model.taskCount(step, 'todo', false)) {
            return false;
        }
        const before = this.getTaskFilter();
        const state = step === 'locate' ? 'all' : step === 'back' ? this._filter?.previous?.state ?? 'all' : 'todo';
        if (!this._changeTaskFilter(state, this.props, step)) {
            return false;
        }
        this._activeHost?.focus({preventScroll: true});
        if (before !== this.getTaskFilter()) {
            this.props.onTaskFilterChange?.(this.getTaskFilter());
        }
        return true;
    }

    private _changeTaskFilter(filter: MindmapTaskFilter, props: MindmapOptions, step?: TaskStep, {tag, priority}: NodeCriteria = this._filter ?? {}) {
        const state = filter === 'all' ? undefined : filter;
        const same = state === this._filter?.state && tag === this._filter?.tag && priority === this._filter?.priority;
        if (this._checking || (!step && same) || (filter !== 'todo' && filter !== 'done' && filter !== 'all')) {
            return false;
        }
        this._closeMenu?.();
        this._drag?.cancel();
        this._finish();
        this.closeSearch();
        this._finishMotion?.();
        this._layoutChange = undefined;
        this._cut.value = null;
        const previous = this._filter;
        const target = step === 'locate' ? this._selected : null;
        const path = target ? this._collapsedParents(target, this._model.root) : [];
        if (target) {
            this._rememberView(path);
        }
        let restore: TaskFilter | undefined;
        if ((!state && !tag && !priority) || typeof step === 'string') {
            // Escape unwinds one progress link. Selecting all nodes exits the entire filter.
            restore = previous;
            while (restore?.previous && (step !== 'back' || !this._hasTaskScope(restore.previous))) {
                restore = restore.previous;
            }
            this._filter = restore?.previous;
        } else if (previous && !step) {
            this._filter = {...previous, state, tag, priority};
        } else {
            this._filter = {
                state, tag, priority, branch: step, previous,
                branchColor: step && createBranchPalette(),
                view: this._view.peek(),
                selection: this._selection.peek(),
                top: this._outlineHost?.scrollTop ?? this._outlineTop,
            };
        }
        const focus = this._focus;
        if (target) {
            this._focus = undefined;
            for (const id of path) {
                this._setTemporary(id, false);
            }
        }
        if (target || previous?.branch !== this._filter?.branch) {
            this._sizes.clear();
        }
        batch(() => {
            const layout = this._compute(props);
            this._layout.value = layout;
            if (target && restore) {
                this._view.value = focus?.view ?? restore.view;
                this._pendingView = 'locate';
                this._selectMany([target], target, false);
            } else if (restore) {
                this._view.value = restore.view;
                this._outlineTop = restore.top;
                this._pendingView = this._outlineHost ? 'restore' : undefined;
                this._selectMany(restore.selection.filter(id => layout.items.has(id)), undefined, false);
            } else {
                const next = step && this._nextTask();
                this._selectMany(next ? [next] : this._selection.peek().filter(id => layout.items.has(id)), undefined, false);
                this._outlineTop = 0;
                this._pendingView = 'fit';
            }
        });
        return true;
    }

    /** All active criteria must match the same node. Retained ancestors are not extra hits. */
    private _filterMatches() {
        const filter = this._filter;
        if (!filter?.tag && !filter?.priority) {
            return;
        }
        const root = this._viewRoot;
        if (this._matches?.filter === filter && this._matches.root === root) {
            return this._matches;
        }
        const hits = new Set<string>();
        const visible = new Set([root.id]);
        const visit = (node: MindmapNode) => {
            if (node !== filter.branch && (!filter.state || node.taskState === filter.state)
                && (!filter.tag || node.tags?.some(tag => tag.name === filter.tag))
                && (!filter.priority || (node.taskState && (node.priority ?? 'unset') === filter.priority))) {
                hits.add(node.id);
                visible.add(node.id);
            }
            for (const child of node.children ?? []) {
                visit(child);
                if (visible.has(child.id)) {
                    visible.add(node.id);
                }
            }
        };
        visit(root);
        this._matches = {filter, root, hits, visible};
        return this._matches;
    }

    private _includeTask = (node: MindmapNode) => node === this._viewRoot
        || (this._filterMatches()?.visible.has(node.id) ?? (!!this._filter?.state && this._model.taskCount(node, this._filter.state) > 0));

    getTaskProgress(id = this._contentRoot.id) {
        const node = this._model.nodes.get(id);
        if (!node) {
            return null;
        }
        const {done, total} = this._model.counts(node);
        return {done, total};
    }

    setTaskState(ids: string | readonly string[], state: MindmapTaskState | null) {
        return !this.props.readonly && this._commit(this._model.setTaskState(typeof ids === 'string' ? [ids] : ids, state));
    }

    updateNode(id: string, patch: MindmapNodePatch) {
        return this._commit(this._model.update(id, patch));
    }

    /** Interactive deletion can pause for confirmation. The public mutation APIs stay synchronous. */
    private _requestRemoval(ids: readonly string[], keepChildren = false) {
        const host = this._activeHost;
        if (this.props.readonly || this._checking || !host?.isConnected || ids.includes(this._viewRoot.id)) {
            return;
        }
        const op = keepChildren ? this._model.remove(ids[0], true) : this._model.removeNodes(ids);
        if (!op) {
            return;
        }
        const affected = this._model.removalImpact(op.change);
        if (!affected.length) {
            this._commit(op);
            return;
        }
        this._closeMenu?.();
        this._hideDetail();
        host.focus({preventScroll: true});
        this._closeMenu = showRemovalImpact(this._host.current!.parentElement!, {
            model: this._model,
            affected,
            keepChildren,
            caption: !keepChildren && op.change.type === 'batch'
                ? this._translate('selectedCount', [op.change.changes.length])
                : this._model.nodes.get(op.change.id)?.text || op.change.id,
            translate: this._translate,
            onJump: this._jumpToReference,
            onConfirm: () => this._commit(op),
            onClose: () => {
                this._closeMenu = undefined;
            },
        });
    }

    removeNode(id: string, options?: {keepChildren?: boolean}) {
        if (options?.keepChildren && id === this._viewRoot.id) {
            return false;
        }
        return this._commit(this._model.remove(id, options?.keepChildren));
    }

    moveNode(id: string, position: MindmapPosition) {
        return this._commit(this._model.move(id, position));
    }

    removeNodes(ids: readonly string[]) {
        return this._commit(this._model.removeNodes(ids));
    }

    moveNodes(ids: readonly string[], position: MindmapPosition) {
        return this._commit(this._model.moveNodes(ids, position));
    }

    balanceBranches() {
        if (this._filtering || this.props.readonly || this._layout.peek().branchSide || this._model.root.readonly || this._editor.peek() || this._drag?.active || this._checking) {
            return false;
        }
        const branches = balanceSides(this._layout.peek());
        if (!branches.size) {
            this._notice('balanced');
            return false;
        }
        return this._commit(this._model.flipSides(branches));
    }

    openMoveTo() {
        if (this._destinations.peek()) {
            this._host.current?.parentElement?.querySelector<HTMLInputElement>('.mindmap-move-to input')?.focus({preventScroll: true});
            return true;
        }
        const sources = this._model.branches(this._selection.peek());
        if (!this._host.current || this._checking || this._editor.peek() || !this._canMove(sources)) {
            return false;
        }
        this._closeMenu?.();
        this._drag?.cancel();
        this._hideInsert();
        this._notice();
        this._destinations.value = moveChoices(this._viewRoot, sources);
        this._closeMenu = () => {
            this._destinations.value = null;
            this._closeMenu = undefined;
        };
        return true;
    }

    closeMoveTo(focus = true) {
        if (!this._destinations.peek()) {
            return false;
        }
        this._closeMenu?.();
        if (focus) {
            this._activeHost?.focus({preventScroll: true});
        }
        return true;
    }

    private _moveTo = (parentId: string) => {
        if (!this._destinations.peek()) {
            return;
        }
        const op = this._model.moveNodes(this._selection.peek(), {parentId});
        if (!op) {
            return;
        }
        this._expandPath(op, parentId);
        op.animate = true;
        if (this._commit(op)) {
            this._pendingView = 'reveal';
            this._activeHost?.focus({preventScroll: true});
        }
    };

    /** Reveal the complete path in the same history entry, respecting read-only ancestors. */
    private _expandPath(op: Mutation, parentId: string) {
        for (const id of this._collapsedParents(parentId)) {
            const node = this._model.nodes.get(id)!;
            if (node.readonly) {
                (op.temporary ??= []).push({id, collapsed: false});
            } else {
                (op.expand ??= []).push(node);
            }
        }
    }

    private _drop = (ids: string[], position: MindmapPosition, opened: readonly string[], copy: boolean) => {
        let op: Mutation | undefined;
        if (copy) {
            const branches = cloneBranches(this._model.branches(ids), this._model.nodes);
            if (position.side) {
                for (const branch of branches) {
                    branch.side = position.side;
                }
            }
            op = this._model.addMany(position.parentId, branches, position.index);
        } else {
            op = this._model.moveNodes(ids, position);
        }
        if (!op) {
            return false;
        }
        if (opened.length) {
            // Persist only the path to the actual destination, together with the drop.
            const path = opened.filter(id => this._model.contains(id, position.parentId)).map(id => this._model.nodes.get(id)!);
            op.expand = [...new Set([...path, ...(op.expand ?? [])])];
        }
        if (!this._commit(op)) {
            return false;
        }
        if (copy) {
            this.selectNodes(op.change.type === 'addMany' ? op.change.nodes.map(node => node.id) : [op.change.id]);
        }
        return true;
    };

    private _setTemporary(id: string, collapsed: boolean) {
        if (collapsed === !!this._model.nodes.get(id)?.collapsed) {
            this._temporary.delete(id);
        } else {
            this._temporary.set(id, collapsed);
        }
    }

    toggleNode(id: string, collapsed?: boolean) {
        const node = this._model.nodes.get(id);
        if (this._filtering || !node?.children?.length || node === this._model.root || node === this._focus?.node || this._checking) {
            return false;
        }
        if (this._searchPath.includes(id) && collapsed !== false) {
            return this.closeSearch();
        }
        const current = this._temporary.get(id) ?? !!node.collapsed;
        if (current === collapsed) {
            return false;
        }
        collapsed = !current;
        if (this.props.readonly || node.readonly || this._temporary.has(id)) {
            this._drag?.cancel();
            this._setTemporary(id, collapsed);
            this._startReflow(true, id);
            this._layout.value = this._compute();
            if (collapsed && this._selection.peek().some(key => !this._layout.peek().items.has(key))) {
                this._editor.value = null;
                this._restoreSelection();
            }
            this.props.onToggle?.({id, collapsed, temporary: true});
            return true;
        }
        return this._commit(this._model.toggle(node, collapsed));
    }

    private _setLevel(level: number | 'expand' | 'collapse') {
        if (this._filtering || this._checking) {
            return false;
        }
        this._finish();
        this.closeSearch();
        return this._commit(this._model.levels(this._viewRoot, level, !!this.props.readonly, this._temporary));
    }

    expandToLevel(level: number) {
        return Number.isInteger(level) && level > 0 && this._setLevel(level);
    }

    expandAll() {
        return this._setLevel('expand');
    }

    collapseAll() {
        return this._setLevel('collapse');
    }

    private _showToolbarMenu(button: HTMLButtonElement, label: string, groups: MenuEntry[][]) {
        const open = button.getAttribute('aria-expanded') === 'true';
        this._closeMenu?.();
        if (open) {
            return;
        }
        button.setAttribute('aria-expanded', 'true');
        this._closeMenu = showMenu(this._activeHost!, button, label, groups, () => {
            button.setAttribute('aria-expanded', 'false');
            this._closeMenu = undefined;
        });
    }

    private _showTaskFilter = (button: HTMLButtonElement) => {
        const label = this._translate;
        const constrained = !!(this._filter?.priority || this._filter?.tag);
        const filters = (['all', 'todo', 'done'] as const).map(state => ({
            text: label(state === 'all' ? (constrained ? 'allStates' : 'allNodes') : state === 'done' ? 'taskDone' : 'taskTodo'),
            shortcut: state === this.getTaskFilter() ? '✓' : undefined,
            run: () => this.setTaskFilter(state),
        }));
        const criteria: MenuEntry[] = this._model.tags.size ? [{
            text: label('tags'),
            items: [...this._model.tags.keys()].map(name => ({
                text: name, role: 'menuitemcheckbox', checked: this.getTagFilter() === name,
                run: () => this.setTagFilter(this.getTagFilter() === name ? null : name),
            })),
        }] : [];
        if (this._filter?.priority || this._viewRoot.taskState || this._model.counts(this._viewRoot).total) {
            criteria.push({
                text: label('priority'),
                items: priorityOptions.map(value => ({
                    text: label(priorityKeys[value]), role: 'menuitemcheckbox', checked: this.getPriorityFilter() === value,
                    run: () => this.setPriorityFilter(this.getPriorityFilter() === value ? null : value),
                })),
            });
        }
        const clear = constrained ? [{text: label('clearFilters'), run: this._clearFilters}] : [];
        this._showToolbarMenu(button, label('filterTasks'), [filters, criteria, clear]);
    };

    private _showViewMenu = (button: HTMLButtonElement) => {
        const label = this._translate;
        const groups: MenuCommand[][] = [];
        const {hotkeys} = this.props;
        const minimap = this._minimap.peek();
        groups.push([
            {text: label('center'), shortcut: shortcutLabel(hotkeys, 'centerCanvas'), run: () => this.center()},
            {text: label('fit'), shortcut: shortcutLabel(hotkeys, 'fitCanvas'), run: () => this.fit()},
            ...(this._selection.peek().length ? [{text: label('fitSelection'), shortcut: shortcutLabel(hotkeys, 'fitSelection'), run: () => this.fitSelection()}] : []),
            {text: label(minimap ? 'hideMinimap' : 'showMinimap'), run: () => this.setMinimap(!minimap)},
        ]);
        if (!this._filtering) {
            groups.push([1, 2, 3].map(level => ({text: label('level', [level]), run: () => this.expandToLevel(level)})));
            groups.push([
                {text: label('expandAll'), run: () => this.expandAll()},
                {text: label('collapseAll'), run: () => this.collapseAll()},
            ]);
        }
        this._showToolbarMenu(button, label('more'), groups);
    };

    private _syncFullscreen = () => {
        this._closeMenu?.();
        const root = this._host.current?.parentElement;
        this._fullscreen.value = !!root && (getFullscreenElement() === root || root.hasAttribute('data-mindmap-fullscreen'));
    };

    private _escapeFullscreen = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.isComposing || this._closeMenu || this._closeImport || this._closePreview
            || this._editor.peek() || this._search.peek() || this._destinations.peek() || this._drag?.active) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        this._setPageFullscreen(false);
    };

    // An embedded document may not be allowed to enter native fullscreen.
    private _setPageFullscreen(active: boolean) {
        const target = this._host.current?.parentElement;
        if (!target?.isConnected || (active && this.props.toolbar === false)) {
            return;
        }
        target.toggleAttribute('data-mindmap-fullscreen', active);
        if (active) {
            document.addEventListener('keydown', this._escapeFullscreen, true);
        } else {
            document.removeEventListener('keydown', this._escapeFullscreen, true);
        }
        this._syncFullscreen();
    }

    private _toggleFullscreen = async () => {
        const target = this._host.current?.parentElement;
        if (!target) {
            return;
        }
        this._closeMenu?.();
        if (target.hasAttribute('data-mindmap-fullscreen')) {
            this._setPageFullscreen(false);
        } else if (getFullscreenElement() === target) {
            try {
                const exit = document.exitFullscreen ?? (document as Document & {webkitExitFullscreen?: () => void}).webkitExitFullscreen;
                await exit.call(document);
            } catch {
                this._notice('fullscreenFailed');
            }
        } else {
            await enterFullscreen({target, onError: () => this._setPageFullscreen(true)});
        }
    };

    private _setAnimation(enabled: boolean) {
        if (enabled === this._animation.peek()) {
            return false;
        }
        if (!enabled) {
            this._finishMotion?.();
            this._drag?.cancel();
        }
        this._animation.value = enabled;
        return true;
    }

    /** Apply an explicit setting even if the last prop still equals it after a menu change. */
    syncAppearance(options: Pick<MindmapOptions, 'layout' | 'theme' | 'density' | 'animation'>) {
        const direction = options.layout ?? 'both';
        const layout = Object.hasOwn(options, 'layout') && direction !== this._direction;
        const theme = Object.hasOwn(options, 'theme') && options.theme !== this._theme.source;
        const density = Object.hasOwn(options, 'density') && (options.density ?? 'medium') !== this._density;
        const animation = Object.hasOwn(options, 'animation') && this._setAnimation(options.animation !== false);
        if (!layout && !theme && !density) {
            return animation;
        }
        this._closeMenu?.();
        this._drag?.cancel();
        this._startReflow();
        if (layout) {
            this._direction = direction;
        }
        if (theme) {
            this._theme = resolveTheme(options.theme);
        }
        if (density) {
            this._density = options.density ?? 'medium';
        }
        this._remeasureAppearance = theme || density || !!this.props.nodeRender;
        this._layout.value = this._compute();
        return true;
    }

    private _showActions = (button: HTMLButtonElement) => {
        const label = this._translate;
        const theme = typeof this._theme.source === 'object' ? undefined : this._theme.name;
        const settings: MenuEntry[] = [
            {text: label('layout'), items: (['both', 'left', 'right'] as const).map(value => ({
                text: label(value), shortcut: this._direction === value ? '✓' : undefined,
                run: () => {
                    if (this.syncAppearance({layout: value})) {
                        this.props.onLayoutChange?.(value);
                    }
                },
            }))},
            {text: label('theme'), items: themeNames.map(value => ({
                text: label(value), shortcut: theme === value ? '✓' : undefined,
                run: () => {
                    if (theme !== value && this.syncAppearance({theme: value})) {
                        this.props.onThemeChange?.(value);
                    }
                },
            }))},
            {text: label('display'), items: [
                {type: 'heading', text: label('density')},
                ...(['compact', 'medium', 'spacious'] as const).map((value): MenuCommand => ({
                    text: label(value), role: 'menuitemradio', checked: value === this._density,
                    run: () => {
                        if (this.syncAppearance({density: value})) {
                            this.props.onDensityChange?.(value);
                        }
                    },
                })),
                {type: 'divider'},
                {
                    text: label('animation'), role: 'menuitemcheckbox', checked: this._animation.peek(),
                    run: () => {
                        const enabled = !this._animation.peek();
                        this._setAnimation(enabled);
                        this.props.onAnimationChange?.(enabled);
                    },
                },
                {text: label('autoFit'), role: 'menuitemcheckbox', checked: this._autoFit, run: () => this.setAutoFit(!this._autoFit)},
            ]},
        ];
        const files: MenuEntry[] = [
            {text: label('copy'), items: [
                {text: label('image'), run: () => this._copyForMenu([this._contentRoot], 'png')},
                {text: 'Markdown', run: () => this._copyForMenu([this._contentRoot], 'markdown')},
                {text: label('todos'), disabled: !this._model.taskCount(this._viewRoot, 'todo'), run: () => this._copyForMenu([this._viewRoot], 'todo')},
            ]},
        ];
        if (!this.props.readonly) {
            files.push({text: label('confirmImport'), items: [
                {text: 'Markdown', run: () => this._pickImport('markdown')},
                {text: label('json'), run: () => this._pickImport('json')},
            ]});
        }
        files.push({text: label('export'), items: [
            {text: label('image'), run: () => this._previewExport('png')},
            {text: 'Markdown', run: () => this._previewExport('markdown')},
            {text: label('json'), run: () => this._downloadJson()},
        ]});
        const help: MenuEntry[] = [];
        if (typeof window.HTMLDialogElement?.prototype.showModal === 'function') {
            const broken = this._model.brokenReferences();
            if (broken.length) {
                help.push({text: label('brokenCount', [broken.length]), run: () => this._showReferences(this._model.root, {broken})});
            }
            if (this.props.hotkeys !== false) {
                help.push({text: label('shortcuts'), shortcut: shortcutLabel(this.props.hotkeys, 'showShortcuts'), run: this._showShortcuts});
            }
        }
        this._showToolbarMenu(button, label('actions'), [settings, files, help]);
    };

    private _showShortcuts = () => {
        const host = this._activeHost;
        if (!host?.isConnected || this._drag?.active || !window.HTMLDialogElement?.prototype.showModal) {
            return false;
        }
        this._closeMenu?.();
        this._closeMenu = showShortcuts(this._host.current!.parentElement!, this._translate, this.props, () => {
            this._closeMenu = undefined;
        });
        return true;
    };

    private _previewExport(type: 'png' | 'markdown', rootId?: string) {
        if (!this.openExportPreview({type, rootId})) {
            this._notice(type === 'png' ? 'exportFailed' : 'markdownFailed');
        }
    }

    private async _downloadJson() {
        const model = this._model;
        const notice = this._noticeTimer;
        let message: Notice = 'jsonSaved';
        try {
            const data = new Blob([JSON.stringify(model.root, null, 2)], {type: 'application/json;charset=utf-8'});
            await downloadFile(data, 'mindmap.json');
        } catch {
            message = 'jsonFailed';
        }
        if (this._host.current && this._model === model && this._noticeTimer === notice) {
            this._notice(message);
        }
    }

    private _canvasSize(size = this._size.peek()) {
        const panel = this._outlineHost?.parentElement;
        return panel ? {...size, outlineLeft: panel.offsetLeft - this._host.current!.offsetLeft} : size;
    }

    private _reveal(id: string | null | undefined, smooth = false) {
        if (id && this._outlineHost) {
            this._revealRow(id);
        }
        if (this._autoFit && !this._searchOrigin) {
            return;
        }
        const item = id && this._layout.peek().items.get(id);
        if (!item) {
            return;
        }
        const from = this._view.peek();
        const to = reveal(item, from, this._canvasSize());
        if (from === to) {
            return;
        }
        this._view.value = to;
        if (smooth && !this._finishMotion && !this._drag?.active && motionEnabled(this._animation.peek())) {
            // Animate only the residual translation, keeping node layout and hit testing in sync.
            const stage = this._host.current?.querySelector<HTMLElement>('.mindmap-stage');
            const motion = stage?.animate?.([{translate: `${from.x - to.x}px ${from.y - to.y}px`}, {translate: '0px 0px'}], {duration: 180, easing: 'ease-out'});
            if (motion) {
                this._finishMotion = () => {
                    motion.onfinish = null;
                    motion.cancel();
                    this._finishMotion = undefined;
                    return undefined;
                };
                motion.onfinish = () => {
                    this._finishMotion = undefined;
                };
            }
        }
    }

    /** Find the first row below the overlay without walking the whole outline on every scroll. */
    private _syncOutlineScroll = () => {
        const list = this._outlineHost;
        let path: MindmapNode[] = [];
        if (list && list.scrollTop > 0 && list.clientHeight >= 2 * outlinePathHeight) {
            const top = list.scrollTop + outlinePathHeight;
            let low = 0;
            let high = Math.min(this._layout.peek().items.size, list.children.length);
            while (low < high) {
                const mid = (low + high) >>> 1;
                const row = list.children[mid] as HTMLElement;
                if (row.offsetTop + row.offsetHeight <= top) {
                    low = mid + 1;
                } else {
                    high = mid;
                }
            }
            const first = list.children[low] as HTMLElement | undefined;
            const depth = Number(first?.dataset.depth);
            if (first && depth) {
                // In a focused branch, ancestors above its root are not part of the list.
                path = this._model.path(first.dataset.id!).slice(-depth - 1, -1);
            }
        }
        const previous = this._outlinePath.peek();
        if (path.length !== previous.length || path.some((node, index) => node !== previous[index])) {
            this._outlinePath.value = path;
        }
        const active = list?.getAttribute('aria-activedescendant');
        const row = active && list?.querySelector<HTMLElement>(`#${active}`);
        let direction: 'up' | 'down' | null = null;
        if (list && row && list.clientHeight && row.offsetHeight) {
            const top = list.scrollTop + (path.length ? outlinePathHeight : 0);
            if (row.offsetTop + row.offsetHeight <= top) {
                direction = 'up';
            } else if (row.offsetTop >= list.scrollTop + list.clientHeight) {
                direction = 'down';
            }
        }
        this._outlineDirection.value = direction;
    };

    private _returnToOutlineSelection = () => {
        if (this._outlineHost && this._selected) {
            this._outlineHost.focus({preventScroll: true});
            this._revealRow(this._selected);
            this._syncOutlineScroll();
        }
    };

    private _resultPath = (id: string) => this._model.path(id).map(node => node.text.trim() || node.id);

    private _filterOutline = (query: string, notes: Map<string, NoteHit>) => {
        const visible = this._search.peek()?.visible;
        const include = visible ? (node: MindmapNode) => visible.has(node.id) : this._filter ? this._includeTask : undefined;
        return this._model.findMatches(query, this._viewRoot, {notes, include});
    };

    private _chooseOutlineResult = (id: string) => {
        this._outlineActive.value = true;
        if (this._search.peek() || !this._layout.peek().items.has(id)) {
            this._jumpToReference(id);
        } else if (!this.selectNode(id)) {
            this._reveal(id, true);
        }
    };

    private _jumpOutline = (node: MindmapNode) => {
        this._outlineActive.value = true;
        this.selectNode(node.id);
        this._revealRow(node.id, true);
    };

    /** Scroll only the outline. Scrolling the document would move an embedded editor off screen. */
    private _revealRow(id: string, alignStart = false) {
        if (this._layout.peek() !== this._lastLayout) {
            this._pendingView = 'reveal';
            return;
        }
        const host = this._outlineHost!;
        const row = host.querySelector<HTMLElement>(`.mindmap-outline-item[data-id="${CSS.escape(id)}"]`);
        if (row) {
            const inset = host.clientHeight >= 2 * outlinePathHeight ? outlinePathHeight : 0;
            const top = row.dataset.depth === '0' ? 0 : Math.max(0, row.offsetTop - inset);
            const bottom = row.offsetTop + row.offsetHeight;
            if (alignStart || top < host.scrollTop || bottom > host.scrollTop + host.clientHeight) {
                host.scrollTop = alignStart || top < host.scrollTop ? top : Math.min(top, bottom - host.clientHeight);
            }
        }
    }

    /** Reuse the viewport observer to follow a growing draft without measuring on every keystroke. */
    private _watchOutlineEditor = (input: HTMLTextAreaElement | null) => {
        const observer = this._observer;
        if (input && observer) {
            observer.observe(input);
            return () => observer.unobserve(input);
        }
    };

    private get _selected() {
        return this._selection.peek().at(-1) ?? null;
    }

    private get _hiddenSelection() {
        const visible = this._search.peek()?.visible;
        return visible && this._selection.peek().some(id => !visible.has(id));
    }

    getSelectedIds() {
        return [...this._selection.peek()];
    }

    private _manageTags = () => {
        this.setNodeSidebar(true, this._sidebar.peek() === 'pinned');
        this._tagPicker.value = true;
    };

    setNodeSidebar(visible: boolean, pinned = false) {
        const next = visible ? pinned ? 'pinned' : 'open' : null;
        if (this._checking || next === this._sidebar.peek() || (next === 'open' && !this._selected)) {
            return false;
        }
        if (!next) {
            this._tagPicker.value = false;
        }
        this._sidebar.value = next;
        return true;
    }

    private _closeSidebar = () => {
        this.setNodeSidebar(false);
        this._activeHost?.focus({preventScroll: true});
    };

    getBacklinks(id: string) {
        return this._model.getBacklinks(id);
    }

    private _selectMany(ids: readonly string[], anchor = ids.at(-1), revealSelection = true) {
        const previous = this._selection.peek();
        this._anchor = anchor;
        if (previous.length === ids.length && ids.every((id, i) => previous[i] === id)) {
            return false;
        }
        this._closeMenu?.();
        this._selection.value = ids;
        if (!ids.length && this._sidebar.peek() === 'open') {
            this.setNodeSidebar(false);
        }
        if (revealSelection) {
            this._reveal(this._selected, this._inOutline);
        }
        this.props.onSelect?.(this._selected, [...ids]);
        return true;
    }

    private _restoreSelection(selection = this._selection.peek()) {
        const {items} = this._layout.peek();
        const visible = new Set<string>();
        for (const key of selection) {
            let id: string | undefined = key;
            while (id && !items.has(id)) {
                id = this._model.parents.get(id)?.id;
            }
            if (id) {
                visible.add(id);
            }
        }
        return this._selectMany([...visible]);
    }

    selectNode(id: string | null) {
        return this.selectNodes(id === null ? [] : [id]);
    }

    selectNodes(ids: readonly string[]) {
        const {items} = this._layout.peek();
        if (!Array.isArray(ids) || ids.some(id => !items.has(id))) {
            return false;
        }
        this._activeHost?.focus({preventScroll: true});
        return this._selectMany([...new Set(ids)]);
    }

    private _selectRange(id: string, order?: string[]) {
        const anchor = this._anchor;
        const {items} = this._layout.peek();
        if (!anchor || !items.has(anchor)) {
            return this.selectNode(id);
        }
        if (this._inOutline) {
            order ??= [...items.keys()];
        } else {
            const parent = this._model.parents.get(id);
            const item = items.get(id)!;
            if (!parent || !item.depth || this._model.parents.get(anchor) !== parent || items.get(anchor)?.side !== item.side) {
                return this.selectNode(id);
            }
            order = items.get(parent.id)!.children.filter(child => child.side === item.side).map(child => child.node.id);
        }
        const from = order.indexOf(anchor);
        const to = order.indexOf(id);
        const range = from <= to ? order.slice(from, to + 1) : order.slice(to, from + 1).reverse();
        this._activeHost?.focus({preventScroll: true});
        return this._selectMany(range, anchor);
    }

    editNode(id: string, initialText?: string) {
        return this._startEdit({id, initialText});
    }

    private _startEdit(editor: TitleEdit) {
        const {id} = editor;
        const item = this._layout.peek().items.get(id);
        if (!item || this.props.readonly || item.node.readonly || this._editor.peek()?.id === id) {
            return false;
        }
        this._finishMotion?.();
        if (!this.selectNode(id)) {
            this._reveal(id);
        }
        this._notice();
        this._focusEditor = true;
        this._editor.value = {...editor, outline: this._inOutline};
        return true;
    }

    private _finish = (event?: KeyboardEvent) => {
        const editor = this._editor.peek();
        if (!editor || event?.isComposing || event?.keyCode === 229 || event?.defaultPrevented) {
            return;
        }
        // Let the textarea insert the break at the selection and keep its native undo stack.
        if (event?.key === 'Enter' && event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
            return;
        }
        const next = editor.creation && event && (!this._filter || event.key === 'Enter') && continuationKey(event, this.props.hotkeys);
        if (event) {
            if (!next && event.key !== 'Enter' && event.key !== 'Escape') {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            if (next && event.repeat) {
                return;
            }
        }
        const host = editor.outline ? this._outlineHost : this._host.current;
        const input = host?.querySelector<HTMLTextAreaElement>('.mindmap-editor');
        const node = this._model.nodes.get(editor.id);
        this._editor.value = null;
        if (event) {
            host?.focus({preventScroll: true});
        }
        if (!input || !node || node !== this._model.nodes.get(editor.id)) {
            return;
        }
        // Never fold an intervening application write into the user's creation or undo it on Escape.
        const creation = editor.creation?.op === this._past.at(-1)?.op ? editor.creation : undefined;
        if (event?.key === 'Escape') {
            if (creation && (input.value === node.text || !input.value.trim())) {
                this._commit(creation.op, 'undo', creation);
            }
            return;
        }
        if (input.value !== node.text) {
            if (!this._commit(this._model.update(editor.id, {text: input.value}), undefined, creation)) {
                return;
            }
            this._layoutChange = {id: editor.id, from: this._layout.peek(), title: true};
        }
        if (next && node === this._model.nodes.get(editor.id) && !this._editor.peek()) {
            this._add(node, next);
        }
    };

    canGoBack() {
        return !!this._viewHistory.peek().viewBack.length;
    }

    canGoForward() {
        return !!this._viewHistory.peek().viewForward.length;
    }

    goBack() {
        return this._navigate('viewBack');
    }

    goForward() {
        return this._navigate('viewForward');
    }

    private _captureView(path?: Iterable<string>): ViewLocation {
        const folds = new Map<string, boolean | undefined>();
        for (const id of path ?? []) {
            folds.set(id, this._temporary.get(id));
        }
        return {
            view: this._searchOrigin ?? this._view.peek(),
            top: this._searchOrigin ? this._outlineTop : this._outlineHost?.scrollTop ?? this._outlineTop,
            selection: this._selection.peek(), outlineActive: this._inOutline,
            autoFit: this._autoFit, focus: this._focus, filter: this._filter, folds,
        };
    }

    private _rememberView(path?: string[]) {
        // A search preview is transient until the user accepts a result.
        if (this._searchOrigin && !path) {
            return;
        }
        const {viewBack} = this._viewHistory.peek();
        this._viewHistory.value = {viewBack: [...viewBack.slice(1 - viewHistoryLimit), this._captureView(path)], viewForward: []};
    }

    private _pruneViewHistory() {
        const {viewBack, viewForward} = this._viewHistory.peek();
        const valid = ({focus, filter}: ViewLocation) => (!focus || this._model.nodes.get(focus.node.id) === focus.node)
            && (!filter || this._hasTaskScope(filter, focus?.node ?? this._model.root));
        if (!viewBack.every(valid) || !viewForward.every(valid)) {
            this._viewHistory.value = {viewBack: viewBack.filter(valid), viewForward: viewForward.filter(valid)};
        }
    }

    private _navigate(action: 'viewBack' | 'viewForward') {
        const {viewBack, viewForward} = this._viewHistory.peek();
        const back = action === 'viewBack';
        const target = (back ? viewBack : viewForward).at(-1);
        if (!target || this._checking || this._editor.peek()) {
            return false;
        }
        this._closeMenu?.();
        this._drag?.cancel();
        this.closeSearch();
        this._finishMotion?.();
        this._layoutChange = undefined;
        this._pendingView = undefined;
        const current = this._captureView(target.folds.keys());
        const filter = this.getTaskFilter();
        batch(() => {
            this._viewHistory.value = back
                ? {viewBack: viewBack.slice(0, -1), viewForward: [...viewForward, current]}
                : {viewBack: [...viewBack, current], viewForward: viewForward.slice(0, -1)};
            const previousRoot = this._viewRoot;
            this._focus = target.focus;
            this._filter = target.filter;
            this._outlineActive.value = this._outlineOpen.peek() && target.outlineActive;
            this._outlineTop = target.top;
            for (const [id, collapsed] of target.folds) {
                if (collapsed === undefined) {
                    this._temporary.delete(id);
                } else if (this._model.nodes.has(id)) {
                    this._setTemporary(id, collapsed);
                }
            }
            if (this._viewRoot !== previousRoot) {
                this._sizes.clear();
            }
            if (current.focus !== target.focus || current.filter !== target.filter || target.folds.size) {
                this._layout.value = this._compute();
            }
            if (this._outlineHost) {
                if (this._layout.peek() === this._lastLayout) {
                    this._outlineHost.scrollTop = target.top;
                } else {
                    this._pendingView = 'restore';
                }
            }
            const {items} = this._layout.peek();
            this._selectMany(target.selection.filter(id => items.has(id)), undefined, false);
            this.setAutoFit(target.autoFit);
            const {view} = target;
            const zoom = clampZoom(view.zoom, this.props.zoomMin ?? Math.min(view.zoom, 0.2), this.props.zoomMax);
            this._view.value = zoom === view.zoom ? view : {...view, zoom};
        });
        if (filter !== this.getTaskFilter()) {
            this.props.onTaskFilterChange?.(this.getTaskFilter());
        }
        this._activeHost?.focus({preventScroll: true});
        return true;
    }

    private _focusTarget(id = this._selection.peek().length === 1 ? this._selected : null) {
        const item = !this._filtering && id && this._layout.peek().items.get(id);
        return item && item.side && item.node.children?.length ? item : undefined;
    }

    focusBranch(id?: string) {
        const item = this._focusTarget(id);
        if (!item || this._checking) {
            return false;
        }
        this._changeFocus(item.node);
        return true;
    }

    exitFocus() {
        if (!this._focus || this._checking) {
            return false;
        }
        this._changeFocus();
        return true;
    }

    private _changeFocus(node?: MindmapNode) {
        this._clearFilters();
        this.closeImportPreview();
        this._closeMenu?.();
        this._drag?.cancel();
        this._finish();
        this.closeSearch();
        this._finishMotion?.();
        this._layoutChange = undefined;
        this._notice();
        this._sizes.clear();
        this._rememberView();
        const {view, selection} = this._focus ?? {view: this._view.peek(), selection: this._selection.peek()};
        this._focus = node ? {node, view, selection, branchColor: createBranchPalette()} : undefined;
        this._pendingView = node ? 'fit' : undefined;
        batch(() => {
            this._layout.value = this._compute();
            this._restoreSelection(node ? [node.id] : selection);
            this._view.value = node ? this._initialView() : view;
        });
        this._activeHost?.focus({preventScroll: true});
    }

    private _setSearchInput = (input: HTMLInputElement | null) => {
        this._searchInput = input ?? undefined;
        input?.focus({preventScroll: true});
        input?.select();
    };

    private _setReplaceInput = (input: HTMLInputElement | null) => {
        this._replaceInput = input ?? undefined;
        input?.focus({preventScroll: true});
    };

    private _searchBranch = (id?: string) => {
        const key = id ?? (this._selection.peek().length === 1 ? this._selected : null);
        return key && key !== this._viewRoot.id ? this._model.nodes.get(key) : undefined;
    };

    private _results(query: string, replace: boolean, {rootId, matchesOnly}: MindmapSearchOptions = {}, current?: string): SearchResults {
        const offsets: number[] | undefined = replace ? [] : undefined;
        const root = rootId ? this._model.nodes.get(rootId) : this._viewRoot;
        const include = this._filter ? this._includeTask : undefined;
        const bookmarks = !replace && !query.trim();
        const notes = replace || bookmarks ? undefined : new Map<string, NoteHit>();
        const ids = !root ? [] : bookmarks ? this._model.findBookmarks(root, include) : this._model.findMatches(query, root, {offsets, notes, include});
        // Opening the bookmark list must not move the viewport or reveal a folded path.
        const index = Math.max(bookmarks ? -1 : 0, current ? ids.indexOf(current) : -1);
        let visible: Set<string> | undefined;
        if (matchesOnly && !replace && query.trim()) {
            // Stop at an already included ancestor so shared paths are visited only once.
            visible = new Set([this._viewRoot.id]);
            for (const id of ids) {
                for (let node = this._model.nodes.get(id); node && !visible.has(node.id); node = this._model.parents.get(node.id)) {
                    visible.add(node.id);
                }
            }
        }
        return {query, ids, index, offsets, notes, rootId, matchesOnly, visible};
    }

    private _searchMode = (replace: boolean, options: MindmapSearchOptions) => {
        const search = this._search.peek();
        if (search) {
            this._showResult(this._results(search.query, replace, options, search.ids[search.index]));
            if (!replace) {
                this._searchInput?.focus({preventScroll: true});
            }
        }
    };

    private _applyReplacement(search: SearchResults, value: string, all: boolean) {
        const {ids, query, index, offsets} = search;
        if (!ids.length || !offsets || this.props.readonly || this._checking) {
            return 0;
        }
        const replacement = this._model.replaceTitles(all ? ids : [ids[index]], query, value, all ? undefined : offsets[index]);
        return replacement && this._commit(replacement.op) ? replacement.count : 0;
    }

    /** Replace a literal title match or all matches, including folded descendants. */
    replaceText(query: string, value: string, options?: MindmapReplaceOptions) {
        const {rootId, all} = options ?? {};
        if (typeof query !== 'string' || this.props.readonly || this._checking || (rootId !== undefined && !this._model.contains(this._viewRoot.id, rootId))) {
            return 0;
        }
        return this._applyReplacement(this._results(query, true, {rootId}), value, !!all);
    }

    private _replace = (all: boolean) => {
        const search = this._search.peek();
        if (!search?.offsets || !search.ids.length || !this._replaceInput || this.props.readonly) {
            return;
        }
        const value = this._replaceInput.value;
        const start = search.offsets[search.index];
        const current = this._model.nodes.get(search.ids[search.index])!;
        if (!all && current.text.slice(start, start + search.query.trim().length) === value) {
            // A case-only replacement may already match the desired spelling.
            this._showResult({...search, index: (search.index + 1) % search.ids.length});
            return;
        }
        const count = this._applyReplacement(search, value, all);
        const next = this._search.peek();
        if (!count || !next?.offsets || next.query !== search.query || next.rootId !== search.rootId) {
            return;
        }
        // Skip hits introduced by the replacement itself, e.g. "A" → "AA".
        let index = all ? 0 : search.index;
        const end = start + value.length;
        while (!all && next.ids[index] === search.ids[search.index] && next.offsets[index] < end) {
            index++;
        }
        this._showResult({...next, index: index < next.ids.length ? index : 0});
        this._notice({action: 'replaced', count});
        this._replaceInput?.focus({preventScroll: true});
    };

    private _markSearch(search: SearchResults | null) {
        this._clearHit?.();
        const clear = markResults(this._observed, search);
        const rows = this._outlineHost?.querySelectorAll<HTMLElement>('.mindmap-outline-item');
        const clearRows = rows && markResults(rows, search);
        this._clearHit = clearRows ? () => {
            clear?.();
            clearRows();
        } : clear;
    }

    openSearch(query?: string, options?: MindmapSearchOptions) {
        const rootId = options?.rootId;
        if (!this._host.current || (rootId !== undefined && !this._model.contains(this._viewRoot.id, rootId))) {
            return false;
        }
        this._closeMenu?.();
        this._drag?.cancel();
        this._hideInsert();
        this._finish();
        this._notice();
        const search = this._search.peek();
        if (options) {
            const scope = rootId === this._viewRoot.id ? undefined : rootId;
            this._showResult(this._results(query ?? search?.query ?? '', !!search?.offsets, {...options, rootId: scope}));
        } else if (query !== undefined || !search) {
            this._query(query ?? '');
        }
        this._searchInput?.focus({preventScroll: true});
        this._searchInput?.select();
        return true;
    }

    closeSearch() {
        if (!this._search.peek()) {
            return false;
        }
        this._activeHost?.focus({preventScroll: true});
        this._showResult(null);
        return true;
    }

    goToSearchResult(index?: number) {
        const search = this._search.peek();
        if (this._checking || !search) {
            return false;
        }
        const position = index ?? search.index;
        const id = search.ids[position];
        if (!Number.isInteger(position) || !id) {
            return false;
        }
        if (position !== search.index) {
            this._showResult({...search, index: position});
        }
        if (!this._layout.peek().items.has(id)) {
            return false;
        }
        const origin = this._searchOrigin;
        const {x, y, zoom} = this._view.peek();
        const moved = origin && (x !== origin.x || y !== origin.y || zoom !== origin.zoom);
        const scrolled = origin && this._outlineHost && this._outlineHost.scrollTop !== this._outlineTop;
        if (this._selected !== id || this._selection.peek().length !== 1 || this._searchPath.length || moved || scrolled) {
            this._rememberView(this._searchPath);
        }
        // Keep only the current result's path open, without editing stored fold flags.
        for (const parent of this._searchPath) {
            this._setTemporary(parent, false);
        }
        this._searchPath = [];
        this._searchOrigin = undefined;
        this._showResult(null);
        this._activeHost?.focus({preventScroll: true});
        if (this._layout.peek() !== this._lastLayout) {
            this._pendingView = 'locate';
        }
        this._selectMany([id], id, false);
        const hit = search.notes?.get(id);
        const node = this._model.nodes.get(id);
        if (hit && node?.note === hit.text) {
            this._showNodeDetail(node, 'note', hit);
        }
        return true;
    }

    private _query = (query: string) => {
        const search = this._search.peek();
        if (query !== search?.query) {
            this._showResult(this._results(query, !!search?.offsets, search ?? undefined));
        }
    };

    private _step = (direction: number) => {
        const search = this._search.peek();
        if (search?.ids.length) {
            const count = search.ids.length;
            const start = search.index < 0 && direction < 0 ? 0 : search.index;
            this._showResult({...search, index: (start + direction + count) % count});
            this._searchInput?.focus({preventScroll: true});
        }
    };

    private _collapsedParents(id?: string, root = this._filter ? null : this._viewRoot) {
        const path: string[] = [];
        if (!root) {
            return path;
        }
        while (id && id !== root.id) {
            const parent = this._model.parents.get(id);
            if (!parent || parent === root) {
                break;
            }
            id = parent.id;
            if (this._temporary.get(parent.id) ?? parent.collapsed) {
                path.push(parent.id);
            }
        }
        return path;
    }

    private _showResult(search: SearchResults | null) {
        this._drag?.cancel();
        this._finishMotion?.();
        const previous = this._search.peek();
        this._search.value = search;
        const id = search?.ids[search.index];
        const path = this._collapsedParents(id);
        const changed = path.length !== this._searchPath.length || path.some((part, i) => part !== this._searchPath[i]);
        this._searchPath = path;
        if (previous?.visible !== search?.visible || (!search?.visible && changed)) {
            this._layout.value = this._compute();
            if (!search?.visible) {
                this._restoreSelection();
            }
        }
        this._markSearch(search);
        this._pendingView = undefined;
        if (id || search?.visible) {
            this._locate();
        } else if (this._searchOrigin) {
            this._view.value = this._searchOrigin;
            this._searchOrigin = undefined;
            if (this._outlineHost) {
                this._outlineHost.scrollTop = this._outlineTop;
                if (this._layout.peek() !== this._lastLayout) {
                    this._pendingView = 'restore';
                }
            }
            this._refit();
        }
    }

    private _locate() {
        const search = this._search.peek();
        if (!search || (!search.ids[search.index] && !search.visible)) {
            return;
        }
        if (this._outlineHost && !this._searchOrigin) {
            this._outlineTop = this._outlineHost.scrollTop;
        }
        this._searchOrigin ??= this._view.peek();
        const layout = this._layout.peek();
        if (layout !== this._lastLayout) {
            this._pendingView = 'search';
            return;
        }
        const item = layout.items.get(search.ids[search.index] ?? this._viewRoot.id);
        if (item) {
            if (this._outlineHost) {
                this._revealRow(item.node.id);
            }
            this._centerItem(item, clampZoom(Math.max(1, this._view.peek().zoom), this.props.zoomMin, this.props.zoomMax));
        }
    }

    private _centerItem(item: LayoutNode, preferred: number) {
        const size = this._canvasSize();
        const bounds = {x: item.x - item.width / 2, y: item.y - item.height / 2, width: item.width, height: item.height};
        this._view.value = size.width && size.height
            ? fitViewport(bounds, size, this._panelBounds(), this.props.zoomMin, this.props.zoomMax, preferred)
            : {x: -item.x * preferred, y: -item.y * preferred, zoom: preferred};
    }

    setZoom(value: number) {
        return this._setZoom(value);
    }

    private _setZoom(value: number, pointer?: Point) {
        const view = this._view.peek();
        const zoom = clampZoom(value, this.props.zoomMin ?? Math.min(view.zoom, 0.2), this.props.zoomMax);
        if (!Number.isFinite(value) || zoom === view.zoom) {
            return false;
        }
        this.setAutoFit(false);
        this._drag?.cancel();
        this._view.value = pointer ? zoomAt(view, zoom, pointer, this._host.current!.getBoundingClientRect()) : {...view, zoom};
        return true;
    }

    private _wheel = (event: WheelEvent) => {
        const gap = event.timeStamp - this._lastWheelPan;
        this._lastWheelPan = -Infinity;
        if (event.defaultPrevented || (event.target as Element).closest(interactive)) {
            return;
        }
        if (event.ctrlKey || event.metaKey) {
            if (this.props.wheelZoom !== false && event.deltaY) {
                // At the zoom limits keep the gesture in this canvas instead of zooming the page.
                event.preventDefault();
                const zoom = wheelZoom(this._view.peek().zoom, event.deltaY, event.deltaMode);
                this._setZoom(zoom, {x: event.clientX, y: event.clientY});
            }
            return;
        }
        if (this.props.trackpadPan === false || event.altKey || event.shiftKey || this._drag?.active || !isTrackpadPan(event, gap >= 0 && gap < 150)) {
            return;
        }
        event.preventDefault();
        this._lastWheelPan = event.timeStamp;
        const {x, y, zoom} = this._view.peek();
        this._pan({x: x - event.deltaX, y: y - event.deltaY, zoom});
    };

    private _pan = (next: Viewport) => {
        const view = this._view.peek();
        if (next.x !== view.x || next.y !== view.y) {
            this.setAutoFit(false);
            this._view.value = next;
        }
    };

    private _bindWheel() {
        const host = this._host.current!;
        this._lastWheelPan = -Infinity;
        if (this.props.wheelZoom === false && this.props.trackpadPan === false) {
            host.removeEventListener('wheel', this._wheel);
        } else {
            host.addEventListener('wheel', this._wheel, {passive: false});
        }
    }

    zoomIn() {
        const {zoom} = this._view.peek();
        return this.setZoom(Math.round((zoom + (zoom <= 1 ? 0.2 : 0.5)) * 100) / 100);
    }

    zoomOut() {
        const {zoom} = this._view.peek();
        return this.setZoom(Math.round((zoom - (zoom <= 1 ? 0.2 : 0.5)) * 100) / 100);
    }

    center() {
        const {x, y, zoom} = this._view.peek();
        if (!x && !y) {
            return false;
        }
        this._drag?.cancel();
        this._rememberView();
        this._pan({x: 0, y: 0, zoom});
        return true;
    }

    private _panelBounds() {
        const panel = this._controls.current;
        const host = this._host.current;
        if (!panel || !host) {
            return;
        }
        const top = host.offsetTop;
        const actions = this._actions.current;
        return {
            x: panel.offsetLeft - host.offsetLeft, y: panel.offsetTop - top, width: panel.offsetWidth, height: panel.offsetHeight,
            toolbarBottom: actions ? actions.offsetTop + actions.offsetHeight - top : undefined,
        };
    }

    setMinimap(visible: boolean) {
        if (visible === this._minimap.peek()) {
            return false;
        }
        this._minimap.value = visible;
        this.props.onMinimapChange?.(visible);
        return true;
    }

    isAutoFit() {
        return this._autoFit;
    }

    setAutoFit(enabled: boolean) {
        if (this._autoFit === enabled) {
            return false;
        }
        this._autoFit = enabled;
        this._watchPanel();
        this._finishMotion?.();
        if (enabled) {
            this._refit();
        }
        this.props.onAutoFitChange?.(enabled);
        return true;
    }

    private _watchPanel() {
        const panel = this._autoFit ? this._controls.current ?? undefined : undefined;
        if (panel === this._watchedPanel) {
            return false;
        }
        if (this._watchedPanel) {
            this._observer?.unobserve(this._watchedPanel);
        }
        this._watchedPanel = panel;
        if (panel) {
            this._observer?.observe(panel);
        }
        return true;
    }

    private get _canAutoFit() {
        return this._autoFit && !this._searchOrigin && !this._drag?.active;
    }

    private _refit() {
        if (this._canAutoFit && this._layout.peek() === this._lastLayout) {
            this._fitLayout(this._lastLayout);
        }
    }

    fit() {
        return this._requestFit('fitCanvas');
    }

    fitSelection() {
        return this._requestFit('fitSelection');
    }

    private _requestFit(action: 'fitCanvas' | 'fitSelection') {
        const host = this._host.current;
        if (!host?.clientWidth || !host.clientHeight || (action === 'fitSelection' && !this._selection.peek().length)) {
            return false;
        }
        this._drag?.cancel();
        this._finishMotion?.();
        const layout = this._layout.peek();
        if (layout !== this._lastLayout) {
            // setData(), expansion and title edits can still be waiting for DOM measurements.
            this._pendingView = action;
            return true;
        }
        return this._fitLayout(layout, undefined, action);
    }

    private _fitLayout(layout: Layout, change?: LayoutChange, action?: 'fitCanvas' | 'fitSelection') {
        const host = this._host.current;
        if (!host?.clientWidth || !host.clientHeight) {
            return false;
        }
        const selected = action === 'fitSelection' ? new Set(this._selection.peek()) : undefined;
        const bounds = selected ? selectionBounds(layout, selected) : {...layout.bounds};
        if (!bounds) {
            return false;
        }
        // Count badges can extend beyond the measured node box.
        if (this.props.showToggleButton) {
            let right = bounds.x + bounds.width;
            for (const button of host.querySelectorAll<HTMLElement>('.mindmap-stage > .mindmap-node > .mindmap-toggle[aria-expanded="false"]')) {
                const parent = button.parentElement!;
                const item = layout.items.get(parent.dataset.id!);
                if (!item || (selected && !selected.has(item.node.id))) {
                    continue;
                }
                const x = item.x - item.width / 2 + parent.clientLeft + button.offsetLeft;
                bounds.x = Math.min(bounds.x, x);
                right = Math.max(right, x + button.offsetWidth);
            }
            bounds.width = right - bounds.x;
        }
        const next = fitViewport(bounds, this._canvasSize({width: host.clientWidth, height: host.clientHeight}), this._panelBounds(), this.props.zoomMin, this.props.zoomMax, selected ? 2 : 1);
        const current = this._view.peek();
        const from = change?.previous?.view ?? current;
        if (change && (next.x !== from.x || next.y !== from.y || next.zoom !== from.zoom)) {
            change.camera = {from, to: next};
        }
        if (next.x === current.x && next.y === current.y && next.zoom === current.zoom) {
            return false;
        }
        if (!change) {
            this._finishMotion?.();
        }
        if (action) {
            this._rememberView();
        }
        if (selected) {
            this.setAutoFit(false);
        }
        this._view.value = next;
        return true;
    }

    private _add(node: MindmapNode, action: 'addChild' | 'addBrother' | 'insertBefore' = 'addChild') {
        const parent = action !== 'addChild' && node !== this._viewRoot ? this._model.parents.get(node.id) : undefined;
        if (!parent && action === 'insertBefore') {
            return false;
        }
        return this._create({
            parentId: (parent ?? node).id,
            index: parent ? parent.children!.indexOf(node) + Number(action === 'addBrother') : undefined,
            side: parent === this._model.root ? node.side : undefined,
        }, this._filter?.state === 'todo' || (parent && node.taskState) ? 'todo' : undefined);
    }

    private _create = ({parentId, index, side}: MindmapPosition, taskState?: MindmapTaskState) => {
        const text = this._translate(parentId === this._model.root.id ? 'branch' : 'node');
        const {tag, priority} = this._filter ?? {};
        const op = this._model.add(parentId, {
            text, side, taskState, tags: tag ? [tag] : undefined,
            priority: taskState && priority !== 'unset' ? priority : undefined,
        }, index);
        if (!op) {
            return false;
        }
        if (this._filter) {
            // The path is already visible. Keep the stored fold when leaving the filter.
            op.expand = undefined;
        }
        // A cancelled placeholder must not evict the oldest entry or clear an existing redo chain.
        const creation = {op, past: this._past.slice(), future: this._future.slice()};
        if (!this._commit(op)) {
            return false;
        }
        this._startEdit({id: op.change.id, creation});
        return true;
    };

    private _action = (action: MindmapAction) => {
        if (action === 'showShortcuts') {
            return this._showShortcuts();
        }
        if (action === 'prevTask' || action === 'nextTask') {
            return this._stepTodo(action);
        }

        if (action === 'toggleTask') {
            if (this._hiddenSelection) {
                return false;
            }
            const command = this._taskCommands(this._selection.peek())[0];
            command?.run();
            return !!command;
        }
        if (action === 'showMenu') {
            return this._showNodeMenu();
        }
        if (action === 'focusBranch') {
            return this.focusBranch();
        }
        if (action === 'search') {
            return this.openSearch();
        }
        if (action === 'viewBack' || action === 'viewForward') {
            return this._navigate(action);
        }
        if (action === 'fitCanvas' || action === 'fitSelection') {
            this._requestFit(action);
            return true;
        }
        if (action === 'undo' || action === 'redo') {
            return this[action]();
        }
        if (action === 'centerCanvas' || action === 'zoomIn' || action === 'zoomOut' || action === 'zoomReset') {
            if (action === 'centerCanvas') {
                this.center();
            } else if (action === 'zoomReset') {
                this.setZoom(1);
            } else {
                this[action]();
            }
            return true;
        }
        // Only insert relative to the original sibling index. Other structural edits need the full tree.
        const addTodo = !this._search.peek()?.visible && this._filter?.state === 'todo' && (action === 'addBrother' || action === 'insertBefore');
        if (this._filtering && !addTodo && !action.startsWith('select') && !action.startsWith('extend')) {
            return action !== 'addChild' && action !== 'insertParent';
        }
        const selected = this._selected;
        const selection = this._selection.peek();
        const layout = this._layout.peek();
        const {items} = layout;
        const item = items.get(selected ?? this._viewRoot.id);
        if (!item) {
            return false;
        }
        const {id} = item.node;
        const parent = item.depth ? this._model.parents.get(id) : undefined;
        if (action === 'moveUp' || action === 'moveDown' || action === 'moveLeft' || action === 'moveRight') {
            if (!selected) {
                return false;
            }
            const roots = this._model.branches(selection).map(node => items.get(node.id)!);
            const position = keyboardPosition(action, roots, layout, this._model, this._inOutline);
            if (position && this.moveNodes(selection, position)) {
                this._layoutChange = {id, from: layout};
            }
            return true;
        }
        if (action === 'addChild' || action === 'addBrother' || action === 'insertBefore') {
            return (selection.length === 1 || (addTodo && !selected)) && this._add(item.node, action);
        }
        if (action === 'pasteSibling') {
            if (selection.length === 1 && parent && !parent.readonly && !this.props.readonly && !this._drag?.active) {
                void this._readClipboard(item.node, parent);
            }
            // Never let the browser fall through to a native paste as children.
            return true;
        }
        if (action === 'insertParent') {
            if (this.props.readonly || selection.includes(this._viewRoot.id) || !this._model.parentGroup(selection, this._inOutline || !!layout.branchSide)) {
                return false;
            }
            this._insertParent(selection);
            return true;
        }
        if (action === 'deleteNode' || action === 'toggleNode') {
            if (selected && parent && !selection.includes(this._viewRoot.id)) {
                if (action === 'deleteNode') {
                    this._requestRemoval(selection);
                } else if (selection.length === 1) {
                    this.toggleNode(id);
                }
            }
            return !!selected;
        }

        let target: string | undefined;
        const extend = action === 'extendPrev' || action === 'extendNext';
        if (this._inOutline) {
            if (!selected) {
                target = this._viewRoot.id;
            } else if (action === 'selectPrev' || action === 'selectNext' || extend) {
                const order = [...items.keys()];
                target = order[order.indexOf(id) + (action === 'selectPrev' || action === 'extendPrev' ? -1 : 1)];
                if (extend) {
                    if (target) {
                        this._selectRange(target, order);
                    }
                    return true;
                }
            } else if (action === 'selectLeft') {
                if (!this._filtering && parent && item.children.length) {
                    return this.toggleNode(id, true);
                }
                target = parent?.id;
            } else if (item.collapsed) {
                return this.toggleNode(id, false);
            } else {
                target = item.children[0]?.node.id;
            }
        } else if (action === 'selectPrev' || action === 'selectNext' || extend) {
            const siblings = parent?.children?.filter(node => items.get(node.id)?.side === item.side);
            if (siblings) {
                target = siblings[siblings.indexOf(item.node) + (action === 'selectNext' || action === 'extendNext' ? 1 : -1)]?.id;
            } else {
                target = item.children[0]?.node.id;
            }
            if (extend) {
                if (selected && parent && target) {
                    this._selectRange(target);
                }
                return !!selected;
            }
        } else {
            const side = action === 'selectLeft' ? 'left' : 'right';
            if (parent && item.side !== side) {
                target = parent.id;
            } else if (!layout.branchSide || side === layout.branchSide) {
                target = (item.children.find(child => child.side === side) ?? item.children[0])?.node.id;
            }
        }
        this.selectNode(target ?? id);
        return true;
    };

    private _hideInsert = () => {
        window.clearTimeout(this._insertTimer);
        this._insertHint.value = null;
    };

    private _hoverInsert = (event: MouseEvent) => {
        if ((event.target as Element).closest('.mindmap-insert')) {
            return;
        }
        this._hideInsert();
        const host = this._host.current;
        if (!host || event.target !== host || event.buttons || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        const view = this._view.peek();
        const point = {x: event.clientX, y: event.clientY};
        this._insertTimer = window.setTimeout(() => {
            if (this._drag?.active || this._closeMenu || this._search.peek() || this._finishMotion || view !== this._view.peek()) {
                return;
            }
            const gap = siblingGap(this._layout.peek(), toWorld(point, view, host.getBoundingClientRect()));
            if (gap) {
                this._insertHint.value = {...gap, view};
            }
        }, 140);
    };

    private _jumpToReference = (id: string) => {
        const target = this._model.nodes.get(id);
        if (!target || this._checking) {
            return;
        }
        this._closeMenu?.();
        this._drag?.cancel();
        this.closeSearch();
        this._finishMotion?.();
        this._layoutChange = undefined;
        const exitFocus = this._focus && !this._model.contains(this._focus.node.id, id);
        const wasTaskFilter = !!this._filter?.state;
        const exitFilter = this._filter && (!this._model.contains(this._viewRoot.id, id) || !this._includeTask(target));
        const path = this._filter && !exitFilter ? [] : this._collapsedParents(id, exitFocus ? this._model.root : this._contentRoot);
        this._rememberView(path);
        const root = this._viewRoot;
        if (exitFilter) {
            this._filter = undefined;
        }
        if (exitFocus) {
            this._focus = undefined;
        }
        if (root !== this._viewRoot) {
            this._sizes.clear();
        }
        path.forEach(parent => this._setTemporary(parent, false));
        this._pendingView = 'locate';
        batch(() => {
            this._layout.value = this._compute();
            this._selectMany([id], id, false);
        });
        this._activeHost?.focus({preventScroll: true});
        if (exitFilter && wasTaskFilter) {
            this.props.onTaskFilterChange?.('all');
        }
    };

    private _showReferences(node: MindmapNode, {sources, broken}: {sources?: string[]; broken?: NodeReference[]} = {}) {
        const host = this._activeHost;
        if (!host?.isConnected || this._drag?.active || !window.HTMLDialogElement?.prototype.showModal) {
            return;
        }
        this._closeMenu?.();
        host.focus({preventScroll: true});
        this._closeMenu = showReferences(this._host.current!.parentElement!, {
            node,
            model: this._model,
            sources,
            broken,
            listId: `mindmap-references-${this.gid}`,
            translate: this._translate,
            onJump: this._jumpToReference,
            onChange: sources || this.props.readonly || (!broken && node.readonly) ? undefined : (source, ids) => {
                const saved = this.updateNode(source.id, {references: ids.length ? ids : undefined});
                if (saved && broken && broken.length > 1 && !this._closeMenu) {
                    const remaining = this._model.brokenReferences();
                    if (remaining.length) {
                        this._showReferences(this._model.root, {broken: remaining});
                    }
                }
                return saved;
            },
            onClose: () => {
                this._closeMenu = undefined;
            },
        });
    }

    private _clearPeer = () => {
        this._hoverPeer?.removeAttribute('data-peer-hover');
        this._hoverPeer = undefined;
    };

    /** Mark just the matching element. Hovering a long outline must not render or scroll either tree. */
    private _hoverNode = (event: PointerEvent) => {
        const origin = (event.target as Element).closest<HTMLElement>('[role="treeitem"][data-id]');
        if (origin && event.relatedTarget instanceof Node && origin.contains(event.relatedTarget)) {
            return;
        }
        this._clearPeer();
        if (!origin || event.pointerType === 'touch' || event.buttons || this._editor.peek() || this._drag?.active) {
            return;
        }
        const other = event.currentTarget === this._outlineHost ? this._host.current : this._outlineHost;
        this._hoverPeer = other?.querySelector<HTMLElement>(`[role="treeitem"][data-id="${CSS.escape(origin.dataset.id!)}"]`) ?? undefined;
        this._hoverPeer?.setAttribute('data-peer-hover', '');
    };

    private _hideDetail = () => {
        this._relatedRows.forEach(row => row.classList.remove('is-related'));
        this._relatedRows.length = 0;
        this._detailHint.value = null;
    };

    private _previewDetail: PreviewDetail = (button, node, field) => {
        const root = this._host.current?.parentElement;
        if (!button || !node || !field || !root || this._drag?.active || this._closeMenu) {
            this._hideDetail();
            return;
        }
        const content = field === 'backlinks' ? this.getBacklinks(node.id) : node[field];
        if (!content?.length) {
            this._hideDetail();
            return;
        }
        this._hideDetail();
        const list = this._outlineHost;
        if (list && typeof content !== 'string') {
            const related = new Set(content);
            list.querySelectorAll<HTMLElement>('.mindmap-outline-item').forEach((row) => {
                if (related.has(row.dataset.id!)) {
                    row.classList.add('is-related');
                    this._relatedRows.push(row);
                }
            });
        }
        const bounds = root.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        const left = Math.max(8, Math.min(box.left - bounds.left + box.width / 2 - 140, bounds.width - 288));
        let above = box.top - bounds.top;
        let below = bounds.bottom - box.bottom;
        const items = this._layout.peek().items;
        const origin = items.get(node.id);
        if (origin && typeof content !== 'string' && !list?.contains(button)) {
            // Prefer the nearer free side of the referenced rows without measuring the whole tree.
            const zoom = this._view.peek().zoom;
            const center = above + box.height / 2;
            let top = center - origin.height * zoom / 2;
            let bottom = center + origin.height * zoom / 2;
            for (const id of content) {
                const item = items.get(id);
                if (item) {
                    const y = center + (item.y - origin.y) * zoom;
                    top = Math.min(top, y - item.height * zoom / 2);
                    bottom = Math.max(bottom, y + item.height * zoom / 2);
                }
            }
            const space = Math.min(184, bounds.height / 2);
            if (top >= space || bounds.height - bottom >= space) {
                above = top;
                below = bounds.height - bottom;
            }
        }
        const position = above > below ? {bottom: bounds.height - above + 6} : {top: bounds.height - below + 6};
        this._detailHint.value = {content, left, ...position, origin: node.id, incoming: field === 'backlinks'};
    };

    private _showNodeDetail(node: MindmapNode, field: 'note' | 'link', hit?: NoteHit) {
        const host = this._activeHost;
        const readonly = this.props.readonly || node.readonly;
        if (!host?.isConnected || this._drag?.active || !window.HTMLDialogElement?.prototype.showModal || (readonly && field === 'link')) {
            return;
        }
        this._closeMenu?.();
        this._hideDetail();
        host.focus({preventScroll: true});
        this._closeMenu = showNodeDetail(this._host.current!.parentElement!, node, field, this._translate, () => {
            this._closeMenu = undefined;
        }, readonly ? undefined : value => this.updateNode(node.id, {[field]: value}), hit);
    }

    private _click = (event: MouseEvent) => {
        const element = event.target as Element;
        // A captured grip can receive a click after a successful drop on the map.
        if (element.closest('.mindmap-outline-grip') || (event.currentTarget === this._host.current && this._drag?.suppressClick && event.detail)) {
            return;
        }
        this._outlineActive.value = event.currentTarget === this._outlineHost;
        if (element.closest('.mindmap-insert')) {
            const hint = this._insertHint.peek();
            this._hideInsert();
            if (hint && hint.view === this._view.peek() && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
                this._add(hint.above, 'addBrother');
            }
            return;
        }
        const id = element.closest<HTMLElement>('[role="treeitem"][data-id]')?.dataset.id;
        const priority = element.closest<HTMLElement>('.mindmap-priority')?.dataset.priority;
        if (id && isTaskPriority(priority)) {
            this.setPriorityFilter(this.getPriorityFilter() === priority ? null : priority);
            this._activeHost?.focus({preventScroll: true});
            return;
        }
        const tag = element.closest<HTMLElement>('.mindmap-tag')?.dataset.tag;
        if (id && tag) {
            this.setTagFilter(this.getTagFilter() === tag ? null : tag);
            this._activeHost?.focus({preventScroll: true});
            return;
        }
        if (id && element.closest('.mindmap-reference-handle')) {
            const source = this._model.nodes.get(id);
            if (source && !source.readonly && !this.props.readonly) {
                this._showReferences(source);
            }
            return;
        }
        if (id && element.closest('.mindmap-reference, .mindmap-backlinks')) {
            this._hideDetail();
            const node = this._model.nodes.get(id);
            if (node) {
                this._selectMany([id], id, false);
                const incoming = !!element.closest('.mindmap-backlinks');
                const target = node.references?.length === 1 && node.references[0];
                if (!incoming && target && this._model.nodes.has(target)) {
                    this._jumpToReference(target);
                } else {
                    this._showReferences(node, incoming ? {sources: this.getBacklinks(id)} : undefined);
                }
            }
            return;
        }
        if (id && element.closest('.mindmap-note')) {
            const node = this._model.nodes.get(id);
            if (node) {
                this._showNodeDetail(node, 'note');
            }
            return;
        }
        if (id && element.closest('.mindmap-add, .mindmap-outline-add')) {
            const node = this._model.nodes.get(id);
            if (node) {
                this._add(node);
            }
            return;
        }
        if (id && element.closest('.mindmap-progress')?.querySelector('button')) {
            const node = this._model.nodes.get(id);
            if (node) {
                this._stepTaskFilter(node);
            }
            return;
        }
        if (id && element.closest('.mindmap-task')) {
            const task = this._model.nodes.get(id)?.taskState;
            if (task) {
                if (task === 'todo') {
                    this._completeTasks([id]);
                } else {
                    this.setTaskState(id, 'todo');
                }
                this._activeHost?.focus({preventScroll: true});
            }
            return;
        }
        if (id && element.closest('.mindmap-toggle, .mindmap-outline-toggle')) {
            this.toggleNode(id);
            this._activeHost?.focus({preventScroll: true});
            return;
        }
        if (element.closest(interactive)) {
            return;
        }
        if (!id) {
            this.selectNode(null);
            return;
        }
        const ids = this._selection.peek();
        if (event.shiftKey) {
            this._selectRange(id);
        } else if (event.ctrlKey || event.metaKey) {
            this.selectNodes(ids.includes(id) ? ids.filter(key => key !== id) : [...ids, id]);
        } else if (ids.length === 1 && id === this._selected) {
            this.editNode(id);
        } else {
            this.selectNode(id);
        }
        this.props.onNodeClick?.(id, event);
    };

    private _canMove(nodes: MindmapNode[]) {
        return !this._filtering && !this.props.readonly && !nodes.includes(this._viewRoot) && this._model.canMove(nodes);
    }

    private _completeTasks(ids: readonly string[]) {
        const op = this._model.setTaskState(ids, 'done');
        if (!op || this._filter?.state !== 'todo' || ids.length !== 1 || this._selection.peek().length > 1 || this._search.peek()) {
            return this._commit(op);
        }
        // Choose the successor before the completed item disappears from the layout.
        return this._commit({...op, nextTask: this._nextTask(ids[0])});
    }

    private _stepTodo = (action: 'prevTask' | 'nextTask') => {
        if (this._filter?.state !== 'todo' || this._editor.peek() || this._drag?.active) {
            return false;
        }
        const next = this._nextTask(this._selected ?? undefined, action);
        if (!next) {
            return false;
        }
        this.closeSearch();
        return this.selectNode(next);
    };

    private _nextTask(after?: string, action: 'prevTask' | 'nextTask' | 'auto' = 'auto') {
        let passed = !after;
        let nextTask: string | null = null;
        const items = this._layout.peek().items.values();
        const hits = this._filterMatches()?.hits;
        // Explicit navigation also visits readonly tasks, while completion advances to editable tasks.
        for (const {node} of action === 'prevTask' ? [...items].reverse() : items) {
            if (node.id === after) {
                passed = true;
            } else if (node.taskState === 'todo' && (!hits || hits.has(node.id)) && node !== this._filter?.branch && (action !== 'auto' || !node.readonly)) {
                if (passed) {
                    nextTask = node.id;
                    break;
                }
                nextTask ??= node.id;
            }
        }
        return nextTask;
    }

    private _priorityCommands(ids: readonly string[]): MenuCommand[] | undefined {
        if (this.props.readonly) {
            return;
        }
        const values = new Set<MindmapPriorityFilter>();
        for (const id of ids) {
            const node = this._model.nodes.get(id);
            if (node?.taskState && !node.readonly) {
                values.add(node.priority ?? 'unset');
            }
        }
        if (values.size) {
            return priorityOptions.map(value => ({
                text: this._translate(priorityKeys[value]), role: 'menuitemradio',
                checked: values.size === 1 && values.has(value),
                run: () => this.setTaskPriority(ids, value === 'unset' ? null : value),
            }));
        }
    }

    private _taskCommands(ids: readonly string[]) {
        const commands: MenuCommand[] = [];
        if (this.props.readonly) {
            return commands;
        }
        const plain: string[] = [];
        const todo: string[] = [];
        const done: string[] = [];
        for (const id of ids) {
            const node = this._model.nodes.get(id);
            if (node && !node.readonly) {
                (node.taskState === 'todo' ? todo : node.taskState === 'done' ? done : plain).push(id);
            }
        }
        const label = this._translate;
        if (plain.length) {
            commands.push({text: label('makeTask'), run: () => this.setTaskState(plain, 'todo')});
        }
        if (todo.length) {
            commands.push({text: label('completeTask'), run: () => this._completeTasks(todo)});
        }
        if (done.length) {
            commands.push({text: label('reopenTask'), run: () => this.setTaskState(done, 'todo')});
        }
        if (todo.length || done.length) {
            commands.push({text: label('clearTask'), run: () => this.setTaskState([...todo, ...done], null)});
        }
        if (commands.length) {
            commands[0].shortcut = shortcutLabel(this.props.hotkeys, 'toggleTask');
        }
        return commands;
    }

    private _setBranchTasks(ids: string[], state: MindmapTaskState) {
        const op = this._model.setTaskState(ids, state);
        // An onChange callback may replace the tree or make a follow-up edit.
        if (op && this._commit(op) && this._past.at(-1)?.op === op) {
            this._notice({action: state === 'done' ? 'tasksCompleted' : 'tasksReopened', count: ids.length});
        }
    }

    private _nodeToolbar(items: LayoutNode[], outline: boolean) {
        const ids = this._selection.peek();
        const id = ids.at(-1);
        const anchor = id && this._layout.peek().items.get(id);
        const {toolbar, nodeToolbar, contextmenu, readonly} = this.props;
        if (!anchor || this._outlineActive.value !== outline || toolbar === false || nodeToolbar === false || this._editor.peek() || this._hiddenSelection) {
            return;
        }
        const {node} = anchor;
        const label = this._translate;
        const tools: NodeTool[] = [];
        const task = this._taskCommands(ids)[0];
        if (task) {
            tools.push({icon: 'task', text: task.text, run: task.run});
        }
        const priorities = this._priorityCommands(ids);
        if (priorities) {
            tools.push({icon: 'priority', text: label('priority'), run: button => this._showToolbarMenu(button, label('priority'), [priorities])});
        }
        if (ids.length > 1) {
            const branches = this._model.branches(ids);
            if (!readonly && ids.some(key => !this._model.nodes.get(key)?.readonly)) {
                tools.push({icon: 'tags', text: label('manageTags'), run: this._manageTags});
            }
            tools.push({icon: 'copy', text: label('copy'), run: () => this._copy(branches, false)});
            if (this._canMove(branches)) {
                tools.push({icon: 'move', text: label('moveTo'), run: () => this.openMoveTo()});
            }
        } else if (!readonly && !node.readonly) {
            tools.push(
                {icon: 'note', text: label(node.note ? 'editNote' : 'addNote'), run: () => this._showNodeDetail(node, 'note')},
                {icon: 'link', text: label(node.link ? 'editLink' : 'addLink'), run: () => this._showNodeDetail(node, 'link')},
                {icon: 'reference', text: label(node.references?.length ? 'manageReferences' : 'addReference'), run: () => this._showReferences(node)},
                {icon: 'bookmark', text: label(node.bookmarked ? 'removeBookmark' : 'addBookmark'), active: !!node.bookmarked, run: () => this.updateNode(node.id, {bookmarked: node.bookmarked ? undefined : true})},
            );
        }
        if (ids.length === 1) {
            const open = !!this._sidebar.peek();
            tools.push({icon: 'details', text: label('nodeDetails'), active: open, run: () => this.setNodeSidebar(!open)});
        }
        if (contextmenu !== false) {
            tools.push({icon: 'more', text: label('nodeMenu'), run: button => this._showNodeMenu(undefined, button)});
        }
        return tools.length ? (
            <NodeToolbar
                tools={tools}
                label={label('nodeTools')}
                items={items}
                anchor={outline ? undefined : anchor}
                view={this._view}
                size={this._size}
                onReturn={() => this._activeHost?.focus({preventScroll: true})}
            />
        ) : null;
    }

    private _showNodeMenu = (event?: MouseEvent, button?: HTMLButtonElement) => {
        const host = this._activeHost!;
        const element = event?.target as Element | undefined;
        if (this.props.contextmenu === false || event?.defaultPrevented || element?.closest(interactive) || this._drag?.active) {
            return false;
        }
        const id = element ? element.closest<HTMLElement>('[role="treeitem"][data-id]')?.dataset.id : this._selected;
        const item = id && this._layout.peek().items.get(id);
        if (!id || !item) {
            return false;
        }
        if (!event && !button) {
            const box = host.querySelector(`[role="treeitem"][data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
            if (!box) {
                return false;
            }
            event = new MouseEvent('contextmenu', {clientX: box.left + box.width / 2, clientY: box.bottom});
        }
        event?.preventDefault();
        const open = button?.getAttribute('aria-expanded') === 'true';
        this._closeMenu?.();
        if (open) {
            return true;
        }
        if (!this._selection.peek().includes(id) || this._hiddenSelection) {
            this.selectNode(id);
        }
        const ids = this._selection.peek();
        const nodes = this._model.branches(ids);
        const single = ids.length === 1;
        const {node, collapsed, depth} = item;
        const {readonly, hotkeys} = this.props;
        const editable = single && !this._filtering && !readonly && !node.readonly;
        const parent = depth ? this._model.parents.get(id) : undefined;
        const sibling = single && !this._filtering && !readonly && parent && !parent.readonly;
        const label = this._translate;
        const shortcut = (action: Parameters<typeof shortcutLabel>[1]) => shortcutLabel(hotkeys, action);
        const edit: MenuCommand[] = [];
        const view: MenuCommand[] = [];
        const clip: MenuCommand[] = [
            {text: label('copy'), shortcut: shortcut('copy'), run: () => this._copy(nodes, false)},
            {text: label('copyMarkdown'), run: () => this._copyForMenu(nodes, 'markdown')},
        ];
        if (nodes.some(branch => this._model.taskCount(branch, 'todo'))) {
            clip.push({text: label('copyTodos'), run: () => this._copyForMenu(nodes, 'todo')});
        }
        const remove: MenuCommand[] = [];
        if (single) {
            view.push({text: label('nodeDetails'), role: 'menuitemcheckbox', checked: !!this._sidebar.peek(), run: () => this.setNodeSidebar(!this._sidebar.peek())});
            clip.push({text: label('copyImage'), run: () => this._copyForMenu(nodes, 'png')});
            clip.push({text: label('exportMarkdown'), run: () => this._previewExport('markdown', id)});
            clip.push({text: label('exportImage'), run: () => this._previewExport('png', id)});
        }
        if (single && !readonly && !node.readonly) {
            edit.push({text: label('edit'), run: () => this.editNode(id)});
            edit.push({text: label(node.note ? 'editNote' : 'addNote'), run: () => this._showNodeDetail(node, 'note')});
            edit.push({text: label(node.link ? 'editLink' : 'addLink'), run: () => this._showNodeDetail(node, 'link')});
            edit.push({text: label(node.references?.length ? 'manageReferences' : 'addReference'), run: () => this._showReferences(node)});
            view.push({
                text: label(node.bookmarked ? 'removeBookmark' : 'addBookmark'),
                run: () => this.updateNode(id, {bookmarked: node.bookmarked ? undefined : true}),
            });
        } else if (single) {
            if (node.note) {
                view.push({text: label('viewNote'), run: () => this._showNodeDetail(node, 'note')});
            }
            if (node.references?.length) {
                view.push({text: label('references'), run: () => this._showReferences(node)});
            }
        }
        if (!readonly && ids.some(key => !this._model.nodes.get(key)?.readonly)) {
            edit.push({text: label('manageTags'), run: this._manageTags});
        }
        const backlinks = single && this._model.backlinkCount(id);
        if (backlinks) {
            view.push({text: label('backlinkCount', [backlinks]), run: () => this._showReferences(node, {sources: this.getBacklinks(node.id)})});
        }
        if (single && node.link) {
            view.push({text: label('openLink'), run: () => window.open(node.link, '_blank', 'noopener,noreferrer')});
        }
        if (single && !this._search.peek()?.visible && this._filter?.state === 'todo' && !readonly && !(parent ?? node).readonly) {
            edit.push({text: label(parent ? 'addSiblingTask' : 'addTask'), shortcut: shortcut('addBrother'), run: () => this._add(node, 'addBrother')});
        }
        if (editable) {
            edit.push({text: label('addChild'), shortcut: shortcut('addChild'), run: () => this._add(node)});
            clip.push({text: label('paste'), shortcut: shortcut('paste'), run: () => this._readClipboard(node)});
        }
        if (sibling) {
            edit.push({text: label('addBrother'), shortcut: shortcut('addBrother'), run: () => this._add(node, 'addBrother')});
            edit.push({text: label('insertBefore'), shortcut: shortcut('insertBefore'), run: () => this._add(node, 'insertBefore')});
            clip.push({text: label('pasteSibling'), shortcut: shortcut('pasteSibling'), run: () => this._readClipboard(node, parent)});
        }
        if (single && !readonly && !node.readonly) {
            const references = this._pastedReferences(node);
            if (references) {
                clip.push({text: label('pasteReference'), run: () => this.updateNode(id, {references})});
            }
        }
        if (editable && titleLines(node.text).length > 1) {
            if (sibling) {
                edit.push({text: label('splitSiblings'), run: () => this.splitNode(id, 'siblings')});
            }
            edit.push({text: label('splitChildren'), run: () => this.splitNode(id, 'children')});
        }
        if (this._canMove(nodes)) {
            const group = this._model.parentGroup(ids, this._inOutline || !!this._layout.peek().branchSide);
            if (group) {
                edit.push({text: label('insertParent'), shortcut: shortcut('insertParent'), run: () => this._insertParent(ids)});
                if (group.canMerge) {
                    edit.push({text: label('mergeNodes'), run: () => this.mergeNodes(ids)});
                }
            }
            edit.push({text: label('moveTo'), run: () => this.openMoveTo()});
            clip.splice(1, 0, {text: label('cut'), shortcut: shortcut('cut'), run: () => this._copy(nodes, true)});
            if (single && node.children && this._model.canMove(node.children)) {
                remove.push({text: label('keepChildren'), run: () => this._requestRemoval([id], true)});
            }
            if (!nodes.some(isProtected)) {
                remove.push({text: label('remove'), danger: true, shortcut: shortcut('deleteNode'), run: () => this._requestRemoval(ids)});
            }
        }
        if (editable && !this._inOutline && node === this._model.root && !this._layout.peek().branchSide && node.children && node.children.length > 1 && node.children.some(child => !child.readonly)) {
            view.push({text: label('balanceBranches'), run: () => this.balanceBranches()});
        }
        if (single && this._filter) {
            view.push({text: label('showInMap'), run: () => this._stepTaskFilter('locate')});
        }

        if (single && (!this._filter || depth) && this._model.taskCount(node, 'todo', false)) {
            view.push({text: label('showBranchTasks'), run: () => this._stepTaskFilter(node)});
        }
        if (single && depth && node.children?.length && !this._filtering) {
            view.push({text: label('focusBranch'), shortcut: shortcut('focusBranch'), run: () => this.focusBranch(id)});
            view.push({text: label(collapsed ? 'expand' : 'collapse'), shortcut: shortcut('toggleNode'), run: () => this.toggleNode(id)});
        } else if (single && !depth && this._focus) {
            view.push({text: label('exitFocus'), shortcut: 'Esc', run: () => this.exitFocus()});
        }
        const tasks: MenuEntry[] = this._taskCommands(ids);
        const priorities = this._priorityCommands(ids);
        if (priorities) {
            tasks.push({text: label('priority'), items: priorities});
        }
        if (single && !readonly) {
            const {todo, done} = this._model.branchTaskIds(node);
            if (todo.length) {
                tasks.push({text: label('completeBranchTasks', [todo.length]), run: () => this._setBranchTasks(todo, 'done')});
            }
            if (done.length) {
                tasks.push({text: label('reopenBranchTasks', [done.length]), run: () => this._setBranchTasks(done, 'todo')});
            }
        }
        button?.setAttribute('aria-expanded', 'true');
        this._closeMenu = showMenu(host, button ?? event!, label('nodeMenu'), [edit, tasks, clip, view, remove], () => {
            button?.setAttribute('aria-expanded', 'false');
            this._closeMenu = undefined;
        });
        return true;
    };

    private async _copyForMenu(nodes: MindmapNode[], format: 'png' | 'markdown' | 'todo') {
        const model = this._model;
        const notice = this._noticeTimer;
        let message: Notice;
        try {
            if (format === 'todo') {
                if (!await this._copyTodos(nodes)) {
                    return;
                }
                message = 'todosCopied';
            } else if (format === 'markdown') {
                await copyMarkdown(toMarkdown(nodes));
                message = 'markdownCopied';
            } else {
                await this.copyAsImage({rootId: nodes[0].id});
                message = 'imageCopied';
            }
        } catch {
            message = format === 'todo' ? 'copyTodosFailed' : format === 'markdown' ? 'copyMarkdownFailed' : 'copyImageFailed';
        }
        if (this._host.current && this._model === model && this._noticeTimer === notice) {
            this._notice(message);
        }
    }

    private _copy(nodes: MindmapNode[], cut: boolean, data?: DataTransfer) {
        // Branch copies omit nested selections, but references target every explicitly selected node.
        const referenceIds = cut ? [] : [...this._selection.peek()];
        this._clipboard = {...copyBranches(nodes, data), referenceIds};
        this._cut.value = cut ? new Set(nodes.map(node => node.id)) : null;
    }

    /** IDs belong to this document only. Never infer a reference from system clipboard text. */
    private _pastedReferences(node: MindmapNode) {
        const ids = this._clipboard?.referenceIds;
        if (!ids?.length) {
            return;
        }
        const references = new Set(node.references);
        const previous = references.size;
        for (const id of ids) {
            if (id !== node.id && this._model.nodes.has(id)) {
                references.add(id);
            }
        }
        return references.size > previous ? [...references] : undefined;
    }

    private async _readClipboard(node: MindmapNode, parent?: MindmapNode) {
        const copy = this._clipboard;
        const link = node.link;
        let text: string | undefined;
        try {
            text = await navigator.clipboard?.readText();
        } catch {
            // A local branch can still be pasted without permission to read the system clipboard.
        }
        if (!this._host.current || this._clipboard !== copy || this._model.nodes.get(node.id) !== node || node.id !== this._selected || this._selection.peek().length !== 1
            || this._editor.peek() || this._drag?.active || this.props.readonly || (parent ?? node).readonly || (!parent && node.link !== link)
            || (parent && (this._model.parents.get(node.id) !== parent || node === this._viewRoot))) {
            return;
        }
        if (text === undefined && !copy) {
            this._notice(parent ? 'pasteSiblingHint' : 'pasteHint');
        } else {
            this._paste(parent ?? node, text, parent ? node : undefined);
        }
    }

    private _onClipboard = (event: ClipboardEvent) => {
        const id = this._selected;
        const data = event.clipboardData;
        if (this.props.hotkeys === false || !id || !data || this._drag?.active || this._hiddenSelection) {
            return;
        }
        const node = this._model.nodes.get(id)!;
        const ids = this._selection.peek();
        if (event.type === 'paste') {
            if (ids.length === 1 && !this.props.readonly && !node.readonly && this._paste(node, data)) {
                event.preventDefault();
            }
            return;
        }
        const nodes = this._model.branches(ids);
        const cut = event.type === 'cut';
        if (cut && !this._canMove(nodes)) {
            return;
        }
        this._copy(nodes, cut, data);
        event.preventDefault();
    };

    private _paste(parent: MindmapNode, data?: DataTransfer | string, after?: MindmapNode) {
        const copy = this._clipboard;
        const local = copy && (data === undefined || matchesCopy(data, copy));
        const text = local ? '' : typeof data === 'string' ? data : data?.getData('text/markdown') || data?.getData('text/plain') || '';
        const link = text.trim();
        // Keep explicit sibling pastes and copied nodes (including URL titles) structural.
        if (!after && isWebLink(link)) {
            this._cut.value = null;
            return parent.link === link || this.updateNode(parent.id, {link});
        }
        if (this._filtering) {
            return false;
        }
        const parentId = parent.id;
        const side = parent === this._model.root ? after?.side : undefined;
        const cut = local && this._cut.peek();
        let index: number | undefined;
        if (after) {
            if (cut && this._model.contains(cut, after.id)) {
                return false;
            }
            // moveNodes expects the insertion index after detaching all cut branches.
            const siblings = cut ? parent.children!.filter(child => !cut.has(child.id)) : parent.children!;
            index = siblings.indexOf(after) + 1;
        }
        let op: Mutation | undefined;
        let pasted: string[] | undefined;
        if (cut) {
            pasted = [...cut];
            op = this._model.moveNodes(pasted, {parentId, index, side});
        } else if (local) {
            op = this._model.addMany(parentId, cloneBranches(copy.branches, this._model.nodes), index, side);
            if (op?.change.type === 'addMany') {
                pasted = op.change.nodes.map(node => node.id);
            }
        } else {
            this._cut.value = null;
            op = this._model.pasteText(parentId, text, index, side);
            if (!op) {
                return false;
            }
        }
        if (after && op) {
            op.animate = true;
        }
        if (op && this._commit(op)) {
            this.selectNodes(pasted ?? [op.change.id]);
            this._pendingView = 'reveal';
        }
        return true;
    }

    private _escape = () => {
        if (this._cut.peek()) {
            this._cut.value = null;
        } else if (this.closeSearch() || this._stepTaskFilter('back')) {
            return;
        } else if (this._inOutline) {
            this.setView('map');
        } else if (this._selection.peek().length > 1 || !this.exitFocus()) {
            this.selectNode(null);
        }
    };

    private _bindInputs() {
        this._unbindInputs.splice(0).forEach(unbind => unbind());
        for (const host of [this._host.current, this._outlineHost]) {
            if (host) {
                this._unbindInputs.push(bindKeyboard(host, this.props.hotkeys, this._action, (char) => {
                    const id = this._selected;
                    return !!id && this._selection.peek().length === 1 && this.editNode(id, char);
                }, this._escape), bindClipboard(host, this._onClipboard));
            }
        }
    }

    private _measure = (elements: Iterable<Element>) => {
        const host = this._host.current;
        if (!host) {
            return;
        }
        let changed = false;
        let resized = false;
        for (const element of elements) {
            const el = element as HTMLElement;
            if (el === host || el === this._outlineHost) {
                this._outlineResize.current?.sync();
            }
            if (el === host) {
                this._size.value = {width: host.clientWidth, height: host.clientHeight};
                resized = true;
                continue;
            }
            if (el === this._outlineHost) {
                if (this._outlineWidth !== el.offsetWidth) {
                    this._outlineWidth = el.offsetWidth;
                    resized = true;
                }
                const search = this._search.peek();
                const current = search?.ids[search.index] ?? this._selected;
                if (current && !this._drag?.active) {
                    this._revealRow(current);
                }
                this._syncOutlineScroll();
                continue;
            }
            if (el === this._watchedPanel) {
                resized = true;
                continue;
            }
            const id = el.dataset.id;
            if (!id || !this._observed.has(el)) {
                continue;
            }
            const {offsetWidth: width, offsetHeight: height} = el;
            const old = this._sizes.get(id);
            if (width && height && (old?.width !== width || old.height !== height)) {
                this._sizes.set(id, {width, height});
                changed = true;
            }
        }
        if (changed) {
            if (this._drag?.creating && this._layoutChange?.title) {
                // Pressing the add handle blurs the last editor. Use its new size before the first preview.
                this._layoutChange = undefined;
            } else if (!this._drag?.waiting) {
                this._drag?.cancel();
            }
            this._layout.value = this._compute();
        } else if (resized) {
            if (this._drag?.usingOutline) {
                this._drag.cancel();
            }
            if (this._outlineHost && this._searchOrigin) {
                this._locate();
            } else {
                this._refit();
                if ((this._outlineHost || this._sidebar.peek()) && !this._drag?.active) {
                    this._reveal(this._selected);
                }
            }
        }
        this._reveal(this._editor.peek()?.id);
    };

    private _startReflow(fold = false, toggled?: string) {
        const search = this._search.peek();
        const anchor = search?.ids[search.index] ?? this._selected ?? toggled ?? null;
        this._layoutChange = {from: this._layoutChange?.from ?? this._layout.peek(), anchor, fold};
    }

    private _anchorLayout(change: LayoutChange, layout: Layout) {
        const {from} = change;
        if (change.anchor === undefined || this._pendingView || from.center.node !== layout.center.node) {
            return;
        }
        const view = this._view.peek();
        const size = this._size.peek();
        let next = view;
        // Collapsing a selected descendant moves selection to its nearest surviving ancestor.
        let id: string | undefined = change.anchor ?? undefined;
        while (id && (!layout.items.has(id) || !from.items.has(id))) {
            id = this._model.parents.get(id)?.id;
        }
        if (id) {
            next = anchorViewport(view, size, from.items.get(id)!, layout.items.get(id)!);
        } else if (from.branchSide !== layout.branchSide) {
            const x = layoutOrigin(layout, view, size);
            if (x !== view.x) {
                next = {...view, x};
            }
        }
        if (next !== view) {
            change.offset = {x: (view.x - next.x) / view.zoom, y: (view.y - next.y) / view.zoom};
            this._view.value = next;
        }
    }

    /** Keep the canvas mounted and measured while the outline opens and closes. */
    private _syncOutline() {
        const list = this._outlineRef.current;
        if (this._outlineHost === list) {
            return;
        }
        if (this._outlineHost) {
            this._observer?.unobserve(this._outlineHost);
        }
        this._clearPeer();
        this._outlineHost = list;
        this._outlineWidth = 0;
        this._bindInputs();
        if (list) {
            this._observer?.observe(list);
            list.scrollTop = this._outlineTop;
        } else if (this._searchOrigin) {
            this._locate();
        } else {
            this._refit();
        }
        if (this._lastLayout) {
            this._activeHost?.focus({preventScroll: true});
        }
        const search = this._search.peek();
        if (search && this._lastLayout === this._layout.peek()) {
            this._markSearch(search);
        }
    }

    private _syncNodes(remeasure = false) {
        this._syncOutline();
        this._syncOutlineScroll();
        const layout = this._layout.peek();
        const host = this._host.current!;
        const list = this._outlineHost;
        if (this._lastLayout === layout) {
            return;
        }
        if (this._drag?.usingOutline && !this._drag.waiting) {
            this._drag.cancel();
        }
        const change = this._layoutChange;
        const interrupted = this._finishMotion?.(layout);
        if (change && interrupted) {
            change.previous = interrupted;
        }
        this._clearPeer();
        this._lastLayout = layout;
        this._hideDetail();
        const nodes = new Set(host.querySelectorAll<HTMLElement>('.mindmap-stage > .mindmap-node'));
        for (const el of this._observed) {
            if (!nodes.has(el)) {
                this._observer?.unobserve(el);
                this._sizes.delete(el.dataset.id!);
                if (change?.fold && this._size.peek().width && !layout.items.has(el.dataset.id!)) {
                    (change.leaving ??= []).push(el);
                }
            }
        }
        const previous = this._observed;
        this._observed = nodes;
        const search = this._search.peek();
        if (search) {
            this._markSearch(search);
        }
        if (list) {
            const action = this._pendingView;
            if (action === 'restore') {
                list.scrollTop = this._outlineTop;
                this._pendingView = undefined;
            } else if (action === 'fit' || action === 'locate' || action === 'reveal' || change?.id === this._selected) {
                if (action === 'fit' && this._filter) {
                    list.scrollTop = 0;
                }
                if (this._selected) {
                    this._revealRow(this._selected);
                }
            }
        }
        const added: HTMLElement[] = [];
        for (const el of nodes) {
            if (!previous.has(el)) {
                this._observer?.observe(el);
            }
            const id = el.dataset.id!;
            if (remeasure || !this._sizes.has(id) || id === change?.id || (change && change.from.items.get(id)?.depth !== layout.items.get(id)?.depth)) {
                added.push(el);
            }
        }
        this._measure(added);
        if (this._layout.peek() !== layout) {
            return;
        }
        // New dimensions can schedule another layout. Animate only once the DOM matches it.
        this._drag?.resume();
        if (this._canAutoFit && this._pendingView !== 'locate' && this._pendingView !== 'fitSelection') {
            this._pendingView = undefined;
            this._fitLayout(layout, change);
        } else if (change) {
            this._anchorLayout(change, layout);
        }
        if (change) {
            this._layoutChange = undefined;
            if (change.id === this._selected) {
                this._reveal(change.id);
            }
            if (motionEnabled(this._animation.peek())) {
                const area = visibleArea(this._view.peek(), this._size.peek());
                this._finishMotion = animateLayoutChange(this._host.current!, change, layout, this._model.parents, area, () => {
                    this._finishMotion = undefined;
                });
            }
        }
        if (this._pendingView) {
            const action = this._pendingView;
            this._pendingView = undefined;
            if (action === 'fit') {
                this._fitLayout(layout);
            } else if (action === 'fitCanvas' || action === 'fitSelection') {
                this._requestFit(action);
            } else if (action === 'layout') {
                const view = this._view.peek();
                this._view.value = {...view, x: layoutOrigin(layout, view, this._size.peek())};
            } else if (action === 'reveal') {
                this._reveal(this._selected);
            } else if (action === 'locate') {
                const item = this._selected && layout.items.get(this._selected);
                if (item) {
                    this._centerItem(item, this._view.peek().zoom);
                }
            } else {
                this._locate();
            }
        }
    }

    componentDidMount() {
        const host = this._host.current!;
        host.parentElement!.addEventListener('fullscreenchange', this._syncFullscreen);
        host.parentElement!.addEventListener('webkitfullscreenchange', this._syncFullscreen);
        this._observer = dom.listenResize(host, entries => this._measure(entries.map(entry => entry.target)));
        this._size.value = {width: host.clientWidth, height: host.clientHeight};
        this._drag = new MindmapDrag(host, this._dragOptions());
        this._bindWheel();
        this._watchPanel();
        this._syncNodes();
        super.componentDidMount();
    }

    private _dragOptions(): DragOptions {
        return {
            translate: this._translate,
            outline: () => this._outlineHost,
            view: this._view,
            pan: this._pan,
            onEnd: () => this._refit(),
            layout: () => this._layout.peek(),
            model: () => this._model,
            enabled: () => !this._filtering && !this.props.readonly && this.props.draggable !== false,
            animation: () => this._animation.peek(),
            autoPan: () => this.props.autoPan !== false,
            selection: () => this._selection.peek(),
            boxCount: this._boxCount,
            referenceDraft: this._referenceDraft,
            connect: (id, target) => {
                const source = this._model.nodes.get(id);
                return !!source && this.updateNode(id, {references: [...(source.references ?? []), target]});
            },
            select: (ids, outline) => {
                if (outline !== undefined) {
                    this._outlineActive.value = outline;
                    this._activeHost?.focus({preventScroll: true});
                    this._pendingView = 'reveal';
                }
                this._selectMany(ids, ids.at(-1), false);
                if (outline === undefined && this._outlineHost && this._selected) {
                    this._revealRow(this._selected);
                }
            },
            relayout: () => {this._layout.value = this._compute();},
            create: this._create,
            drop: this._drop,
        };
    }

    componentWillReceiveProps(next: MindmapOptions) {
        const {theme, layout, density, hSpace, vSpace} = this.props;
        const mode = next.view === 'outline' ? 'outline' : 'map';
        if (next.view !== this.props.view && mode !== this.getView()) {
            this._changeView(mode);
        }
        if (next.theme !== theme) {
            this._theme = resolveTheme(next.theme);
        }
        if (next.layout !== layout) {
            this._direction = next.layout ?? 'both';
        }
        if (next.density !== density) {
            this._density = next.density ?? 'medium';
        }
        if (next.animation !== this.props.animation) {
            this._setAnimation(next.animation !== false);
        }
        // Restore persisted folds before rendering so measurement and edges use the same tree.
        const restoreFolds = !!this.props.readonly && !next.readonly && this._temporary.size > 0;
        if (restoreFolds) {
            for (const id of this._temporary.keys()) {
                if (!this._model.nodes.get(id)?.readonly) {
                    this._temporary.delete(id);
                }
            }
            const search = this._search.peek();
            if (search) {
                this._searchPath = this._collapsedParents(search.ids[search.index]);
            }
        }
        const reflow = restoreFolds || next.showTaskProgress !== this.props.showTaskProgress || next.layout !== layout || next.density !== density || next.hSpace !== hSpace || next.vSpace !== vSpace;
        if (next.taskFilter !== this.props.taskFilter && this._changeTaskFilter(next.taskFilter ?? 'all', next)) {
            return;
        }
        if (next.theme !== theme || reflow) {
            this._drag?.cancel();
            if (reflow || !this._editor.peek()) {
                this._startReflow(restoreFolds);
            } else {
                this._layoutChange = {from: this._layout.peek()};
            }
            // Paint nodes, edges and overview together. Only changed metrics need a second layout.
            this._layout.value = this._compute(next);
        }
    }

    componentDidUpdate(previous: MindmapOptions) {
        this._hideInsert();
        const props = this.props;
        if (previous.toolbar !== props.toolbar && props.toolbar === false && this._fullscreen.peek()) {
            void this._toggleFullscreen();
        }
        if (previous.theme !== props.theme || previous.layout !== props.layout || previous.density !== props.density || previous.animation !== props.animation || previous.autoFit !== props.autoFit || previous.contextmenu !== props.contextmenu || previous.readonly !== props.readonly || previous.hotkeys !== props.hotkeys || previous.toolbar !== props.toolbar) {
            this._closeMenu?.();
        }
        if (previous.hotkeys !== props.hotkeys) {
            this._bindInputs();
            if (props.hotkeys === false) {
                this._cut.value = null;
            }
        }
        if (previous.wheelZoom !== props.wheelZoom || previous.trackpadPan !== props.trackpadPan) {
            this._bindWheel();
        }
        if (previous.readonly !== props.readonly || previous.draggable !== props.draggable || (this._drag?.creating && props.showAddButton === false)) {
            this._drag?.cancel();
            if (props.readonly) {
                this.closeImportPreview();
                this._host.current?.classList.remove('is-file-over');
                this._outlineHost?.classList.remove('is-file-over');
                const search = this._search.peek();
                if (search?.offsets) {
                    this._searchMode(false, search);
                }
                this._cut.value = null;
                this._editor.value = null;
                this._notice();
            }
        }
        if (previous.readonly && !props.readonly && !this._search.peek()?.visible) {
            this._restoreSelection();
        }
        if (previous.minimap !== props.minimap) {
            this.setMinimap(!!props.minimap);
        }
        if (previous.autoFit !== props.autoFit) {
            this.setAutoFit(!!props.autoFit);
        }
        const limits = previous.zoomMin !== props.zoomMin || previous.zoomMax !== props.zoomMax;
        if (this._autoFit) {
            if (this._watchPanel() || limits || previous.showToggleButton !== props.showToggleButton) {
                this._refit();
            }
        } else if (previous.zoom !== props.zoom || limits) {
            this.setZoom(previous.zoom !== props.zoom ? props.zoom ?? 1 : this._view.peek().zoom);
        }
        this._syncNodes(this._remeasureAppearance || previous.theme !== props.theme || previous.showTaskProgress !== props.showTaskProgress || previous.density !== props.density || (previous.layout !== props.layout && !!props.nodeRender));
        this._remeasureAppearance = false;
        if (this._focusEditor) {
            this._focusEditor = false;
            const host = this._editor.peek()?.outline ? this._outlineHost : this._host.current;
            const input = host?.querySelector<HTMLTextAreaElement>('.mindmap-editor');
            if (input && this._editor.peek()) {
                input.focus({preventScroll: true});
                if (this._editor.peek()?.initialText === undefined) {
                    dom.selectText(input);
                } else {
                    input.setSelectionRange(input.value.length, input.value.length);
                }
            }
        }
    }

    componentWillUnmount() {
        this._clearPeer();
        this._clearHit?.();
        this._hideInsert();
        this._closeMenu?.();
        this.closeExportPreview();
        this.closeImportPreview();
        this._finishMotion?.();
        window.clearTimeout(this._noticeTimer);
        this._past.length = this._future.length = 0;
        this._drag?.destroy();
        this._observer?.disconnect();
        this._watchedPanel = undefined;
        this._observed.clear();
        this._unbindInputs.forEach(unbind => unbind());
        this._clipboard = undefined;
        this._host.current?.removeEventListener('wheel', this._wheel);
        document.removeEventListener('keydown', this._escapeFullscreen, true);
        this._host.current?.parentElement?.removeEventListener('fullscreenchange', this._syncFullscreen);
        this._host.current?.parentElement?.removeEventListener('webkitfullscreenchange', this._syncFullscreen);
        super.componentWillUnmount();
    }

    protected _getClassName(props: RenderableProps<MindmapOptions>) {
        return ['mindmap', props.className];
    }

    protected _beforeRender(props: RenderableProps<MindmapOptions>) {
        return {
            ...props,
            'data-mindmap-theme': this._theme.name,
            'data-mindmap-view': this.getView(),
            'data-mindmap-density': this._density,
            style: {...this._theme.style, ...props.style},
        };
    }

    private _nodeId(index: number, pane: 'map' | 'outline' | 'image') {
        const prefix = pane === 'image' ? 'export-' : pane === 'outline' ? 'outline-' : '';
        return `mindmap-${this.gid}-${prefix}${index}`;
    }

    private _diagram(items: LayoutNode[], props: MindmapOptions, pane: 'map' | 'outline' | 'image') {
        const image = pane === 'image';
        const outline = pane === 'outline';
        const branchSide = image ? undefined : this._layout.peek().branchSide;
        const selection = image ? null : new Set(this._selection.value);
        const cut = image ? null : this._cut.value;
        const editor = image ? null : this._editor.value;
        const draggable = !image && !this._filtering && !editor && props.draggable !== false && !props.readonly;
        return (
            <>
                {!outline && (
                    <svg className="mindmap-lines" aria-hidden="true">
                        {items.map(({node, path, depth, color}) => path && (
                            <path key={node.id} className="mindmap-edge" data-id={node.id} data-depth={depth} d={path} stroke={color} />
                        ))}
                        <path className="mindmap-drop-edge" />
                    </svg>
                )}
                {items.map((item, index) => (
                    <MindmapItem
                        key={item.node.id}
                        item={item}
                        activePriority={image ? null : this.getPriorityFilter()}
                        activeTag={image ? null : this.getTagFilter()}
                        onPreview={this._previewDetail}
                        referenceTarget={item.node.references?.length === 1 ? this._model.nodes.get(item.node.references[0]) : undefined}
                        broken={item.node.references?.some(id => !this._model.nodes.has(id))}
                        backlinkCount={this._model.backlinkCount(item.node.id)}
                        outline={outline}
                        filtering={!image && this._filtering}
                        grip={draggable && outline && !!item.depth && !item.node.readonly && !this._model.parents.get(item.node.id)?.readonly}
                        connect={draggable && !outline && !item.node.readonly && selection?.size === 1 && selection.has(item.node.id)}
                        themeStyle={item.depth === 0 ? this._theme.root : item.depth === 1 ? this._theme.branch : this._theme.node}
                        progress={props.showTaskProgress !== false && item.node.children ? this._model.counts(item.node) : undefined}
                        hiddenCount={item.collapsed && (props.showToggleButton ?? outline) ? this._model.countDescendants(item.node) : 0}
                        branchSide={branchSide}
                        renderNode={this._renderNodes?.get(item.node.id)}
                        domId={this._nodeId(index, pane)}
                        selected={!!selection?.has(item.node.id)}
                        cut={!!cut && this._model.contains(cut, item.node.id)}
                        editor={editor?.outline === outline && editor.id === item.node.id ? {
                            initialText: editor.initialText, view: this._view, size: this._size, onFinish: this._finish,
                            inputRef: outline ? this._watchOutlineEditor : undefined,
                        } : undefined}
                        options={props}
                        translate={this._translate}
                    />
                ))}
            </>
        );
    }

    private _viewport(pane: 'map' | 'outline', items: LayoutNode[], props: MindmapOptions, canAdd: boolean) {
        const outline = pane === 'outline';
        const multiple = this._selection.value.length > 1;
        const selected = this._selected;
        const selectedIndex = selected ? items.findIndex(item => item.node.id === selected) : -1;
        const canInsert = !outline && canAdd && !this._editor.value;
        const treeLabel = outline ? (props.readonly ? 'readonlyOutline' : 'outline') : (props.readonly ? 'readonlyMap' : 'map');
        return (
            <div
                key={pane}
                id={outline ? `mindmap-outline-${this.gid}` : undefined}
                className={outline ? 'mindmap-viewport mindmap-outline' : 'mindmap-viewport'}
                data-multiple={multiple || undefined}
                ref={outline ? this._outlineRef : this._host}
                onFocusCapture={() => {this._outlineActive.value = outline;}}
                role="tree"
                aria-multiselectable="true"
                tabIndex={0}
                onPointerDown={(event) => {
                    this._hideDetail();
                    this._clearPeer();
                    this._outlineActive.value = outline;
                    if (!(event.target as Element).closest('.mindmap-insert')) {
                        this._hideInsert();
                    }
                    this._finishMotion?.();
                    event.currentTarget.classList.add('is-pointer-focus');
                    if (outline) {
                        this._drag?.startOutline(event);
                    }
                }}
                onPointerOver={this._outlineOpen.value ? this._hoverNode : undefined}
                onPointerLeave={this._clearPeer}
                onMouseMove={canInsert ? this._hoverInsert : undefined}
                onMouseLeave={this._hideInsert}
                onScroll={() => {
                    this._clearPeer();
                    this._hideDetail();
                    if (outline) {
                        this._syncOutlineScroll();
                    }
                }}
                onWheelCapture={this._hideDetail}
                onKeyDownCapture={() => {
                    this._clearPeer();
                    this._hideDetail();
                    this._hideInsert();
                }}
                onBlurCapture={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        event.currentTarget.classList.remove('is-pointer-focus');
                    }
                }}
                onDragOver={this._fileDrag}
                onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        event.currentTarget.classList.remove('is-file-over');
                    }
                }}
                onDrop={this._fileDrag}
                onClick={this._click}
                onContextMenu={(event) => {
                    this._outlineActive.value = outline;
                    this._showNodeMenu(event);
                }}
                aria-label={this._translate(treeLabel)}
                aria-activedescendant={selectedIndex >= 0 ? this._nodeId(selectedIndex, pane) : undefined}
            >
                {outline ? this._diagram(items, props, pane) : (
                    <Stage view={this._view}>
                        {this._diagram(items, props, pane)}
                        <ReferenceLines hint={this._detailHint} draft={this._referenceDraft} layout={this._layout.peek()} marker={`mindmap-arrow-${this.gid}`} />
                        {canInsert && <InsertButton hint={this._insertHint} view={this._view} label={this._translate('addBrother')} />}
                        {canAdd && props.draggable !== false && (
                            <>
                                <span className="mindmap-draft" data-depth="1" style={this._theme.branch} hidden aria-hidden="true">{this._translate(this._focus ? 'node' : 'branch')}</span>
                                <span className="mindmap-draft" data-depth="2" style={this._theme.node} hidden aria-hidden="true">{this._translate('node')}</span>
                            </>
                        )}
                        <div className="mindmap-drop" hidden />
                    </Stage>
                )}
                {!outline && this._nodeToolbar(items, false)}
                {outline ? <div className="mindmap-outline-drop" hidden aria-hidden="true"><span /></div> : <div className="mindmap-selection-box" hidden aria-hidden="true" />}
            </div>
        );
    }

    protected _getChildren(props: RenderableProps<MindmapOptions>) {
        const layout = this._layout.value;
        const outline = this._outlineOpen.value;
        const showMinimap = this._minimap.value;
        const showToolbar = props.toolbar !== false;
        const items = [...layout.items.values()];
        const ids = this._selection.value;
        const selected = ids.at(-1) ?? null;
        const multiple = ids.length > 1;
        const editor = this._editor.value;
        const sidebar = this._sidebar.value;
        const detail = sidebar && !multiple && selected ? layout.items.get(selected)?.node : undefined;
        const filter = this._filter?.state;
        const {tag, priority} = this._filter ?? {};
        const hits = this._filterMatches()?.hits;
        const canFilter = showToolbar && (filter || tag || priority || this._model.tags.size || this._viewRoot.taskState || this._model.counts(this._viewRoot).total > 0);
        const filterCount = hits?.size ?? (filter ? this._model.taskCount(this._viewRoot, filter, !this._filter?.branch) : 0);
        const onlyTodoSelected = filterCount === 1 && !!selected && selected !== this._filter?.branch?.id
            && (!hits || hits.has(selected)) && layout.items.get(selected)?.node.taskState === 'todo';
        const canAdd = !this._filtering && !props.readonly && props.showAddButton !== false && !multiple;
        const showFocus = !this._filter && (!!this._focus || (showToolbar && !multiple && !editor && !!this._focusTarget(selected)));
        if (props.nodeRender) {
            this._renderNodes ??= this._model.snapshotNodes();
        } else {
            this._renderNodes = undefined;
        }
        return (
            <>
                {this._viewport('map', items, props, canAdd)}
                {sidebar && (
                    <NodeSidebar
                        key={detail?.id}
                        node={detail}
                        count={ids.length}
                        model={this._model}
                        readonly={!!(props.readonly || detail?.readonly)}
                        translate={this._translate}
                        pinned={sidebar === 'pinned'}
                        onChange={patch => !!detail && this._model.nodes.get(detail.id) === detail && this.updateNode(detail.id, patch)}
                        onPin={() => this.setNodeSidebar(true, sidebar !== 'pinned')}
                        onClose={this._closeSidebar}
                        onJump={this._jumpToReference}
                        onReferences={() => detail && this._showReferences(detail)}
                    >
                        {!!ids.length && !this._hiddenSelection && (
                            <TagEditor
                                selection={ids.map(id => this._model.nodes.get(id)!)}
                                catalog={this._model.tags}
                                active={this.getTagFilter()}
                                open={this._tagPicker}
                                readonly={!!props.readonly}
                                translate={this._translate}
                                onFilter={name => this.setTagFilter(name)}
                                onSet={(value, present) => this.setTag(ids, value, present)}
                                onUpdate={(name, value) => this.updateTag(name, value)}
                            />
                        )}
                    </NodeSidebar>
                )}
                <DetailPreview hint={this._detailHint} model={this._model} translate={this._translate} />
                {showToolbar && (
                    <Actions
                        forwardRef={this._actions}
                        outlineId={outline ? `mindmap-outline-${this.gid}` : undefined}
                        onToggleOutline={() => this.setView(outline ? 'map' : 'outline')}
                        translate={this._translate}
                        hotkeys={props.hotkeys}
                        search={this._search}
                        onSearch={() => this.openSearch()}
                        canUndo={this.canUndo()}
                        canRedo={this.canRedo()}
                        onHistory={this._applyHistory}
                        fullscreen={this._fullscreen}
                        onFullscreen={this._toggleFullscreen}
                        onMenu={this._showActions}
                    />
                )}
                <MoveToMenu
                    state={this._destinations}
                    listId={`mindmap-destinations-${this.gid}`}
                    translate={this._translate}
                    onMove={this._moveTo}
                    onClose={focus => this.closeMoveTo(focus)}
                />
                <SearchBar
                    listId={`mindmap-results-${this.gid}`}
                    results={this._search}
                    translate={this._translate}
                    inputRef={this._setSearchInput}
                    replacementRef={this._setReplaceInput}
                    branch={this._searchBranch}
                    resultPath={this._resultPath}
                    onMode={this._searchMode}
                    onReplace={props.readonly ? undefined : this._replace}
                    onQuery={this._query}
                    onStep={this._step}
                    onGoTo={index => this.goToSearchResult(index)}
                    onClose={() => this.closeSearch()}
                />
                {outline && (
                    <div className="mindmap-outline-panel">
                        <OutlineResize ref={this._outlineResize} controls={`mindmap-outline-${this.gid}`} translate={this._translate} />
                        <OutlineFilter
                            listId={`mindmap-outline-matches-${this.gid}`}
                            layout={layout}
                            translate={this._translate}
                            find={this._filterOutline}
                            resultPath={this._resultPath}
                            onChoose={this._chooseOutlineResult}
                            direction={this._outlineDirection}
                            onReturn={this._returnToOutlineSelection}
                        />
                        <OutlinePath ancestors={this._outlinePath} translate={this._translate} onJump={this._jumpOutline} />
                        {this._viewport('outline', items, props, canAdd)}
                        {this._nodeToolbar(items, true)}
                    </div>
                )}
                {!props.readonly && (
                    <>
                        <span className="mindmap-import-drop" aria-hidden="true">{this._translate('dropMarkdown')}</span>
                        <input
                            hidden
                            ref={this._picker}
                            type="file"
                            accept=".md,.markdown"
                            onChange={(event) => {
                                const input = event.currentTarget;
                                const file = input.files?.[0];
                                input.value = '';
                                if (file) {
                                    this.openImportPreview(file);
                                }
                            }}
                        />
                    </>
                )}
                {showToolbar && (
                    <Navigation
                        history={this._viewHistory}
                        hotkeys={props.hotkeys}
                        onNavigate={action => this._navigate(action)}
                        path={!filter && this._focus ? this._model.path(this._focus.node.id) : undefined}
                        translate={this._translate}
                        onJump={node => this._changeFocus(node === this._model.root ? undefined : node)}
                    />
                )}
                <MapNotice
                    message={this._message}
                    translate={this._translate}
                    onUndo={() => this._applyHistory('undo')}
                />
                {(showMinimap || showToolbar || showFocus || this._filter) && (
                    <div className="mindmap-controls" ref={this._controls}>
                        {showToolbar && props.contextmenu !== false && !this._hiddenSelection && (
                            <SelectionButton
                                count={ids.length}
                                preview={this._boxCount}
                                translate={this._translate}
                                onOpen={button => this._showNodeMenu(undefined, button)}
                            />
                        )}
                        {priority && (
                            <TaskFilterBar
                                translate={this._translate}
                                hotkeys={props.hotkeys}
                                label={filter || tag ? this._translate(priorityKeys[priority]) : `${this._translate(priorityKeys[priority])} · ${filterCount}`}
                                exit={this._translate('clearPriorityFilter')}
                                disabled={false}
                                onExit={() => this.setPriorityFilter(null)}
                            />
                        )}
                        {tag && (
                            <TaskFilterBar
                                translate={this._translate}
                                hotkeys={props.hotkeys}
                                label={filter ? `#${tag}` : `#${tag} · ${filterCount}`}
                                exit={this._translate('clearTagFilter')}
                                disabled={false}
                                onExit={() => this.setTagFilter(null)}
                            />
                        )}
                        {filter && (
                            <TaskFilterBar
                                translate={this._translate}
                                hotkeys={props.hotkeys}
                                label={this._translate(filter === 'todo' ? 'todoCount' : 'doneCount', [filterCount])}
                                exit={this._translate(this._filter?.previous ? 'backToFilter' : 'clearTaskFilter')}
                                disabled={!filterCount || onlyTodoSelected || !!editor}
                                onStep={filter === 'todo' && showToolbar ? this._stepTodo : undefined}
                                onExit={() => (tag || priority) && !this._filter?.branch ? this.setTaskFilter('all') : this._stepTaskFilter('back')}
                            />
                        )}
                        {showFocus && (
                            <button type="button" className="mindmap-focus" onClick={() => this._focus ? this.exitFocus() : this.focusBranch()}>
                                <svg viewBox="0 0 16 16" aria-hidden="true">
                                    <path d={this._focus ? 'M7 3L2 8l5 5M2 8h12' : 'M3 2v12m0-9h9m-9 6h9M10 3l2 2-2 2m0 2 2 2-2 2'} />
                                </svg>
                                {this._translate(this._focus ? 'exitFocus' : 'focusBranch')}
                            </button>
                        )}
                        {showMinimap && <Minimap view={this._view} layout={layout} size={this._size} onPan={this._pan} />}
                        {showToolbar && (
                            <Toolbar
                                view={this._view}
                                min={props.zoomMin ?? 0.2}
                                max={props.zoomMax ?? 4}
                                translate={this._translate}
                                onZoom={value => this.setZoom(value)}
                                onZoomIn={() => this.zoomIn()}
                                onZoomOut={() => this.zoomOut()}
                                filtered={!!this._filter}
                                onMenu={this._showViewMenu}
                                onFilter={canFilter ? this._showTaskFilter : undefined}
                            />
                        )}
                    </div>
                )}
            </>
        );
    }
}
