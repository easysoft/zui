import {Component, ComponentChildren, JSX, RenderableProps, h as _h} from 'preact';
import {classes, $} from '@zui/core';
import type {PickState, PickTriggerProps} from '../types';

export const EVENT_PICK = Symbol('EVENT_PICK');

export class PickTrigger<S extends PickState = PickState, P extends PickTriggerProps<S> = PickTriggerProps<S>, STATE = object> extends Component<P, STATE> {
    _hasInput: boolean;

    _skipTriggerChange?: string | false;

    constructor(props: P) {
        super(props);
        this._handleClick = this._handleClick.bind(this);
        this._hasInput = !!document.getElementById(props.id);
    }

    get hasInput() {
        return this._hasInput;
    }

    protected _handleClick(event: MouseEvent) {
        const {togglePop, clickType, onClick, disabled, readonly} = this.props;
        if (disabled || readonly) {
            return;
        }
        let toggle: undefined | boolean = clickType === 'open' ? true : undefined;
        const $target = $(event.target as HTMLElement);
        const clickResult = onClick?.(event);
        if (event.defaultPrevented) {
            return;
        }
        if (typeof clickResult === 'boolean') {
            toggle = clickResult;
        } else {
            if ($target.closest('[data-dismiss="pick"]').length) {
                togglePop(false);
                return;
            }
            if ($target.closest('a,input').length) {
                return;
            }
        }
        const trigger = event.currentTarget as HTMLElement;
        const keyboard = event.detail === 0 && document.activeElement === trigger;
        requestAnimationFrame(async () => {
            if (!trigger.isConnected) {
                return;
            }
            const {open} = await togglePop(toggle);
            if (keyboard && open === true && document.activeElement === trigger) {
                const pop = document.getElementById(`pick-pop-${this.props.id}`);
                pop?.querySelector<HTMLElement>('button:enabled, a[href]:not(.disabled), input:enabled:not([type="hidden"]), select:enabled, textarea:enabled, [tabindex="0"]')?.focus({preventScroll: true});
            }
        });
    }

    protected _handleKeyDown = (event: KeyboardEvent) => {
        if (event.target !== event.currentTarget || event.isComposing || event.defaultPrevented || event.ctrlKey || event.metaKey || this.props.disabled || this.props.readonly) {
            return;
        }
        if (event.key === 'Escape' && this.props.state.open) {
            event.preventDefault();
            event.stopPropagation();
            void this.props.togglePop(false);
        } else if (['Enter', ' ', 'ArrowDown'].includes(event.key)) {
            event.preventDefault();
            (event.currentTarget as HTMLElement).click();
        }
    };

    protected _getClass(props: RenderableProps<P>) {
        const {state, className, disabled, readonly, pickerName, empty} = props;
        const {open: opened} = state;
        return classes(
            'pick',
            className,
            pickerName ? `${pickerName}-pick` : '',
            opened && 'is-open focus',
            disabled && 'disabled',
            readonly && 'readonly',
            empty ? 'is-empty-value' : '',
        );
    }

    protected _getProps(props: RenderableProps<P>): JSX.HTMLAttributes<HTMLElement> {
        const {id, style, attrs, disabled, readonly, state, tagName} = props;
        const expanded = state.open === true || state.open === 'opening';
        return {
            id: `pick-${id}`,
            className: this._getClass(props),
            style,
            role: tagName === 'button' ? undefined : 'button',
            ...(tagName === 'button' ? {type: 'button', disabled} : {}),
            tabIndex: disabled ? -1 : 0,
            'aria-disabled': disabled || readonly || undefined,
            'aria-expanded': expanded,
            'aria-controls': expanded ? `pick-pop-${id}` : undefined,
            onClick: this._handleClick,
            onKeyDown: this._handleKeyDown,
            ...attrs,
        };
    }

    protected _renderTrigger(props: RenderableProps<P>): ComponentChildren {
        const {children, state} = props;
        return children ?? (state.value as string);
    }

    protected _renderValue(props: RenderableProps<P>): ComponentChildren {
        const {name, state: {value = ''}, disabled, readonly, id, onRenderValue} = props;
        if (onRenderValue) {
            return onRenderValue.call(this, value, props);
        }

        if (name) {
            if (this._hasInput) {
                $(document.getElementById(id)).val(value);
            } else {
                return <input id={id} type="hidden" className="pick-value" name={name} value={value} readonly={readonly} disabled={disabled} />;
            }
        }
        return null;
    }

    componentDidMount(): void {
        const {id} = this.props;
        $(document.getElementById(id)).on(`change.zui.pick.${id} syncValue.zui.pick.${id}`, (event: Event, from?: symbol | {setValue?: string | string[]; silent?: boolean}) => {
            if (typeof from === 'symbol') {
                return;
            }
            if (event.type === 'syncValue' && this.props.onSetValue) {
                const value = ($.isPlainObject(from) && 'setValue' in from) ? from.setValue : $(event.target as HTMLElement).val();
                this.props.onSetValue(value as string | string[], $.isPlainObject(from) ? (from.silent ?? true) : true);
                return;
            }
            const value = ($.isPlainObject(from) && typeof from.setValue === 'string') ? from.setValue : (event.target as HTMLInputElement).value;
            this._skipTriggerChange = value;
            this.props.changeState({value} as Partial<S>);
        });
    }

    componentWillUnmount(): void {
        const {id} = this.props;
        $(document.getElementById(id)).off(`.zui.pick.${id}`);
    }

    componentDidUpdate(previousProps: Readonly<P>): void {
        const {id, state, name} = this.props;
        if (name && previousProps.state.value !== state.value) {
            if (this._skipTriggerChange !== state.value) {
                $(document.getElementById(id)).trigger('change', EVENT_PICK);
            }
            this._skipTriggerChange = false;
        }
    }

    render(props: RenderableProps<P>) {
        return _h(
            props.tagName || 'div',
            this._getProps(props),
            this._renderTrigger(props),
            this._renderValue(props),
        );
    }
}
