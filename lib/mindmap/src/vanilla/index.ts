import {ComponentFromReact} from '@zui/core';
import {Mindmap as MindmapComponent} from '../component';
import {normalizeTree} from '../model';

import type {ComponentOptions} from '@zui/core';
import type {MindmapExportPreviewOptions, MindmapImportOptions, MindmapMarkdownOptions, MindmapNodeInput, MindmapNodePatch, MindmapOptions, MindmapPngOptions, MindmapPosition, MindmapReplaceOptions, MindmapSearchOptions, MindmapTagInput, MindmapPriorityFilter, MindmapTaskPriority, MindmapTaskFilter, MindmapTaskState, MindmapView} from '../types';

export class Mindmap extends ComponentFromReact<MindmapOptions, MindmapComponent> {
    static NAME = 'Mindmap';
    static Component = MindmapComponent;

    resetOptions(options?: Partial<ComponentOptions<MindmapOptions>>) {
        const result = super.resetOptions(options);
        // The base constructor registers the instance immediately after this hook.
        if (!this.inited && result.data !== undefined) {
            result.data = normalizeTree(result.data);
        }
        return result;
    }

    getData() {
        return this.$?.getData() ?? null;
    }

    getView() {
        return this.$?.getView() ?? (this.options.view === 'outline' ? 'outline' : 'map');
    }

    setView(view: MindmapView) {
        return this.$?.setView(view) ?? false;
    }

    importMarkdown(text: string, options: MindmapImportOptions) {
        return this.$?.importMarkdown(text, options) ?? false;
    }

    openImportPreview(file?: File) {
        return this.$?.openImportPreview(file) ?? false;
    }

    closeImportPreview() {
        return this.$?.closeImportPreview() ?? false;
    }

    exportMarkdown(options?: MindmapMarkdownOptions): string {
        if (!this.$) {
            throw new Error('Mindmap is not mounted.');
        }
        return this.$.exportMarkdown(options);
    }

    async copyAsMarkdown(options?: MindmapMarkdownOptions): Promise<void> {
        if (!this.$) {
            throw new Error('Mindmap is not mounted.');
        }
        return this.$.copyAsMarkdown(options);
    }

    async copyTodoList(rootId?: string): Promise<boolean> {
        if (!this.$) {
            throw new Error('Mindmap is not mounted.');
        }
        return this.$.copyTodoList(rootId);
    }

    async exportPng(options?: MindmapPngOptions): Promise<Blob> {
        if (!this.$) {
            throw new Error('Mindmap is not mounted.');
        }
        return this.$.exportPng(options);
    }

    async copyAsImage(options?: MindmapPngOptions): Promise<void> {
        if (!this.$) {
            throw new Error('Mindmap is not mounted.');
        }
        return this.$.copyAsImage(options);
    }

    openExportPreview(options?: MindmapExportPreviewOptions) {
        return this.$?.openExportPreview(options) ?? false;
    }

    closeExportPreview() {
        return this.$?.closeExportPreview() ?? false;
    }

    setData(data: MindmapNodeInput) {
        return this.$?.setData(data) ?? false;
    }

    addNode(parentId: string, node: MindmapNodeInput, index?: number) {
        return this.$?.addNode(parentId, node, index) ?? false;
    }

    insertParent(ids: string | readonly string[], node?: MindmapNodeInput) {
        return this.$?.insertParent(ids, node) ?? false;
    }

    splitNode(id: string, mode: 'siblings' | 'children') {
        return this.$?.splitNode(id, mode) ?? false;
    }

    mergeNodes(ids: readonly string[]) {
        return this.$?.mergeNodes(ids) ?? false;
    }

    setTaskPriority(ids: string | readonly string[], priority: MindmapTaskPriority | null) {
        return this.$?.setTaskPriority(ids, priority) ?? false;
    }

    getPriorityFilter() {
        return this.$?.getPriorityFilter() ?? null;
    }

    setPriorityFilter(priority: MindmapPriorityFilter | null) {
        return this.$?.setPriorityFilter(priority) ?? false;
    }

    getTaskFilter() {
        return this.$?.getTaskFilter() ?? this.options.taskFilter ?? 'all';
    }

    setTaskFilter(filter: MindmapTaskFilter) {
        return this.$?.setTaskFilter(filter) ?? false;
    }

    getTaskProgress(id?: string) {
        return this.$?.getTaskProgress(id) ?? null;
    }

    setTaskState(ids: string | readonly string[], state: MindmapTaskState | null) {
        return this.$?.setTaskState(ids, state) ?? false;
    }

    updateNode(id: string, patch: MindmapNodePatch) {
        return this.$?.updateNode(id, patch) ?? false;
    }

    removeNode(id: string, options?: {keepChildren?: boolean}) {
        return this.$?.removeNode(id, options) ?? false;
    }

    moveNode(id: string, position: MindmapPosition) {
        return this.$?.moveNode(id, position) ?? false;
    }

    removeNodes(ids: readonly string[]) {
        return this.$?.removeNodes(ids) ?? false;
    }

    moveNodes(ids: readonly string[], position: MindmapPosition) {
        return this.$?.moveNodes(ids, position) ?? false;
    }

    balanceBranches() {
        return this.$?.balanceBranches() ?? false;
    }

    openMoveTo() {
        return this.$?.openMoveTo() ?? false;
    }

    closeMoveTo() {
        return this.$?.closeMoveTo() ?? false;
    }

    toggleNode(id: string, collapsed?: boolean) {
        return this.$?.toggleNode(id, collapsed) ?? false;
    }

    expandToLevel(level: number) {
        return this.$?.expandToLevel(level) ?? false;
    }

    expandAll() {
        return this.$?.expandAll() ?? false;
    }

    collapseAll() {
        return this.$?.collapseAll() ?? false;
    }

    canUndo() {
        return this.$?.canUndo() ?? false;
    }

    canRedo() {
        return this.$?.canRedo() ?? false;
    }

    undo() {
        return this.$?.undo() ?? false;
    }

    redo() {
        return this.$?.redo() ?? false;
    }

    selectNode(id: string | null) {
        return this.$?.selectNode(id) ?? false;
    }

    selectNodes(ids: readonly string[]) {
        return this.$?.selectNodes(ids) ?? false;
    }

    getSelectedIds() {
        return this.$?.getSelectedIds() ?? [];
    }

    setTag(ids: string | readonly string[], tag: MindmapTagInput, present = true) {
        return this.$?.setTag(ids, tag, present) ?? false;
    }

    updateTag(name: string, tag: MindmapTagInput) {
        return this.$?.updateTag(name, tag) ?? false;
    }

    getTagFilter() {
        return this.$?.getTagFilter() ?? null;
    }

    setTagFilter(name: string | null) {
        return this.$?.setTagFilter(name) ?? false;
    }

    setNodeSidebar(visible: boolean, pinned = false) {
        return this.$?.setNodeSidebar(visible, pinned) ?? false;
    }

    getBacklinks(id: string) {
        return this.$?.getBacklinks(id) ?? [];
    }

    editNode(id: string) {
        return this.$?.editNode(id) ?? false;
    }

    openSearch(query?: string, options?: MindmapSearchOptions) {
        return this.$?.openSearch(query, options) ?? false;
    }

    replaceText(query: string, value: string, options?: MindmapReplaceOptions) {
        return this.$?.replaceText(query, value, options) ?? 0;
    }

    closeSearch() {
        return this.$?.closeSearch() ?? false;
    }

    goToSearchResult(index?: number) {
        return this.$?.goToSearchResult(index) ?? false;
    }

    focusBranch(id?: string) {
        return this.$?.focusBranch(id) ?? false;
    }

    exitFocus() {
        return this.$?.exitFocus() ?? false;
    }

    canGoBack() {
        return this.$?.canGoBack() ?? false;
    }

    canGoForward() {
        return this.$?.canGoForward() ?? false;
    }

    goBack() {
        return this.$?.goBack() ?? false;
    }

    goForward() {
        return this.$?.goForward() ?? false;
    }

    setZoom(value: number) {
        return this.$?.setZoom(value) ?? false;
    }

    zoomIn() {
        return this.$?.zoomIn() ?? false;
    }

    zoomOut() {
        return this.$?.zoomOut() ?? false;
    }

    center() {
        return this.$?.center() ?? false;
    }

    setMinimap(visible: boolean) {
        return this.$?.setMinimap(visible) ?? false;
    }

    isAutoFit() {
        return this.$?.isAutoFit() ?? false;
    }

    setAutoFit(enabled: boolean) {
        return this.$?.setAutoFit(enabled) ?? false;
    }

    render(options?: Partial<MindmapOptions>, reset?: boolean) {
        super.render(options, reset);
        // The toolbar can change these settings without changing the last supplied props.
        if (options && Object.hasOwn(options, 'view')) {
            this.setView(options.view ?? 'map');
        }
        if (options && Object.hasOwn(options, 'taskFilter')) {
            this.setTaskFilter(options.taskFilter ?? 'all');
        }
        if (options && Object.hasOwn(options, 'autoFit')) {
            this.setAutoFit(!!options.autoFit);
        }
        if (options && Object.hasOwn(options, 'minimap')) {
            this.setMinimap(!!options.minimap);
        }
        if (options && ['layout', 'theme', 'density', 'animation'].some(key => Object.hasOwn(options, key))) {
            this.$?.syncAppearance(options);
        }
    }

    fit() {
        return this.$?.fit() ?? false;
    }

    fitSelection() {
        return this.$?.fitSelection() ?? false;
    }
}

Mindmap.register();
