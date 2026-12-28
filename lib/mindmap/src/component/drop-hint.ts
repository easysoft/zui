import type {Translate} from '../i18n';
import type {Point} from '../layout';
import type {MindmapModel} from '../model';
import type {MindmapPosition} from '../types';

type Reason = 'dropCycle' | 'dropReadonly' | 'dropUnchanged' | 'dropOnNode' | 'dropOnRow';

interface Destination extends MindmapPosition {
    relative?: string;
    after?: boolean;
}

/** A single screen-space label follows the pointer across both panes, outside the scaled stage. */
export class DropHint {
    private _element = document.createElement('div');
    private _action = document.createElement('strong');
    private _path = document.createElement('bdi');
    private _copy = false;
    private _last?: Destination;
    private _reason?: Reason;
    private _width = 0;
    private _height = 0;
    private _point!: Point;
    private _frame!: DOMRect;

    constructor(host: HTMLElement, private _model: MindmapModel, private _ids: ReadonlySet<string>, private _translate: Translate) {
        const el = this._element;
        el.className = 'mindmap-drop-hint';
        el.hidden = true;
        el.setAttribute('role', 'status');
        el.setAttribute('aria-atomic', 'true');
        const path = document.createElement('span');
        path.append(this._path);
        el.append(this._action, path);
        host.append(el);
    }

    move(point: Point, frame: DOMRect, copy: boolean) {
        this._point = point;
        this._frame = frame;
        if (this._copy !== copy) {
            this.hide();
            this._copy = copy;
        }
        if (!this._element.hidden) {
            this._place();
        }
    }

    private _place() {
        const {left, top, right, bottom} = this._frame;
        const {x, y} = this._point;
        const minX = Math.max(0, left) + 8;
        const minY = Math.max(0, top) + 8;
        const maxX = Math.min(window.innerWidth, right) - this._width - 8;
        const maxY = Math.min(window.innerHeight, bottom) - this._height - 8;
        const dx = x + 14 <= maxX ? x + 14 : Math.max(minX, x - this._width - 14);
        const dy = y - this._height - 20 >= minY ? y - this._height - 20 : Math.min(maxY, y + (this._copy ? 32 : 20));
        this._element.style.transform = `translate(${Math.round(dx - left)}px, ${Math.round(dy - top)}px)`;
    }

    /** Recompute validity, path and dimensions only when the destination changes. */
    show(position: MindmapPosition, relative?: string, after?: boolean) {
        const {parentId, index, side} = position;
        const last = this._last;
        if (last && last.parentId === parentId && last.index === index && last.side === side && last.relative === relative && last.after === after) {
            return !this._reason;
        }
        this._last = {...position, relative, after};
        const parent = this._model.nodes.get(parentId)!;
        if (this._model.contains(this._ids, parentId)) {
            return this._reject('dropCycle');
        }
        if (parent.readonly) {
            return this._reject('dropReadonly');
        }
        if (!this._copy && !this._model.moveNodes([...this._ids], position)) {
            return this._reject('dropUnchanged');
        }
        if (!relative && index !== undefined && parent.children) {
            // Slots refer to the destination after detaching every moving branch.
            let slot = 0;
            for (const node of parent.children) {
                if (!this._copy && this._ids.has(node.id)) {
                    continue;
                }
                const preceding = slot++ < index;
                if (!side || node.side === side) {
                    relative = node.id;
                    after = preceding;
                    if (!preceding) {
                        break;
                    }
                }
            }
        }
        const path = this._model.path(relative ?? parentId);
        const names = (path.length > 1 ? path.slice(1) : path).map(node => node.text.trim() || node.id);
        const action = this._copy
            ? (relative ? (after ? 'copyBelow' : 'copyAbove') : 'copyInto')
            : (relative ? (after ? 'dropBelow' : 'dropAbove') : 'dropInto');
        this._reason = undefined;
        this._render(this._translate(action), names.join(' › '));
        return true;
    }

    reject(reason: Reason) {
        this._last = undefined;
        this._reject(reason);
    }

    private _reject(reason: Reason) {
        if (this._reason !== reason) {
            this._reason = reason;
            this._render(this._translate(this._copy ? 'cannotCopy' : 'cannotMove'), this._translate(reason));
        }
        return false;
    }

    private _render(action: string, path: string) {
        const el = this._element;
        this._action.textContent = action;
        this._path.textContent = path;
        el.classList.toggle('is-invalid', !!this._reason);
        el.hidden = false;
        this._width = el.offsetWidth;
        this._height = el.offsetHeight;
        this._place();
    }

    hide() {
        this._last = undefined;
        this._reason = undefined;
        this._element.hidden = true;
    }

    remove() {
        this._element.remove();
    }
}
