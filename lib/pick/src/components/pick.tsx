import {Component, ComponentChildren, ComponentType, RefObject, RenderableProps, createRef} from 'preact';
import {$, nextGid} from '@zui/core';
import type {PickOptions, PickPopProps, PickState, PickTriggerProps} from '../types';
import {PickTrigger} from './pick-trigger';
import {PickPop} from './pick-pop';
import '../style';

export class Pick<S extends PickState = PickState, O extends PickOptions<S> = PickOptions<S>> extends Component<O, S> {
    static Trigger = PickTrigger;

    static Pop = PickPop;

    static defaultProps: Partial<PickOptions> = {
        popContainer: 'body',
        popClass: 'popup',
        popWidth: '100%',
        popPlacement: 'auto',
        popMinWidth: 50,
        popMinHeight: 32,
        popMaxHeight: 300,
        limitPopInScreen: true,
        clickType: 'open',
    };

    protected _id: string;

    protected _toggleTimer = 0;

    protected _toggleResolve?: () => void;

    protected _toggleVersion = 0;

    protected _pop: RefObject<PickPop<S, PickPopProps<S>>> = createRef();

    protected _trigger = createRef<PickTrigger>();

    constructor(props: O) {
        super(props);

        this._id = props.id ?? `_pick${nextGid()}`;
        this.changeState = this.changeState.bind(this);
        this.state = this.getDefaultState(props);
    }

    get id() {
        return this._id;
    }

    get pop() {
        return this._pop.current;
    }

    get trigger() {
        return this._trigger.current;
    }

    get value() {
        return this.props.value ?? this.state.value;
    }

    getDefaultState(props?: RenderableProps<O>): S {
        const {value, defaultValue = ''} = props || this.props;
        return {
            value: String(value ?? defaultValue),
            open: false,
        } as S;
    }

    resetState(props?: RenderableProps<O>, init?: boolean) {
        const defaultState = this.getDefaultState(props);
        if (init) {
            this.state = defaultState;
        } else {
            this.changeState(defaultState);
        }
    }

    changeState(state: Partial<S> | ((prevState: Readonly<S>) => Partial<S>), callback?: () => void): Promise<S> {
        return new Promise<S>((resolve) => {
            this.setState(state, () => {
                callback?.();
                resolve(this.state);
            });
        });
    }

    protected _clearToggleTimer() {
        if (this._toggleTimer) {
            clearTimeout(this._toggleTimer);
            this._toggleTimer = 0;
        }
        const resolve = this._toggleResolve;
        this._toggleResolve = undefined;
        resolve?.();
    }

    protected _waitForToggle(delay: number) {
        return new Promise<void>((resolve) => {
            this._toggleResolve = resolve;
            this._toggleTimer = window.setTimeout(() => {
                this._toggleTimer = 0;
                this._toggleResolve = undefined;
                resolve();
            }, delay);
        });
    }

    toggle = async (open?: boolean, state?: Partial<S>): Promise<S> => {
        if (this.props.disabled || this.props.readonly) {
            open = false;
        }
        const {state: currentState} = this;
        const isOpen = currentState.open === true || currentState.open === 'opening';
        if (typeof open === 'boolean' && open === isOpen) {
            if (state) {
                await this.changeState(state);
            }
            return this.state;
        }

        const toggleVersion = ++this._toggleVersion;
        this._clearToggleTimer();

        let newState = await this.changeState((prevState) => {
            open = open ?? !prevState.open;

            return {
                open: open ? 'opening' : 'closing',
                ...state,
            } as Partial<S>;
        });
        if (toggleVersion !== this._toggleVersion) {
            return this.state;
        }
        const {open: openState} = newState;

        if (openState === 'closing') {
            await this._waitForToggle(200);
            if (toggleVersion !== this._toggleVersion) {
                return this.state;
            }
            const trigger = document.getElementById(`pick-${this.id}`);
            const active = document.activeElement;
            const restoreFocus = trigger?.contains(active) || this.pop?.element?.contains(active);
            newState = await this.changeState({open: false} as Partial<S>);
            if (restoreFocus && trigger && trigger.tabIndex >= 0 && document.activeElement === document.body) {
                trigger.focus({preventScroll: true});
            }
        } else if (openState === 'opening') {
            await this._waitForToggle(50);
            if (toggleVersion !== this._toggleVersion) {
                return this.state;
            }
            newState = await this.changeState({open: true} as Partial<S>);
        }

        return newState;
    };

    open(state?: Partial<S>) {
        return this.toggle(true, state);
    }

    close(state?: Partial<S>) {
        return this.toggle(false, state);
    }

    protected _getTriggerProps(props: RenderableProps<O>, state: Readonly<S>): PickTriggerProps<S> & {ref?: RefObject<PickTrigger>} {
        return {
            id: this.id,
            ref: this._trigger,
            state: state,
            className: props.className,
            pickerName: props.pickerName,
            style: props.style,
            name: props.name,
            tagName: props.tagName,
            attrs: props.attrs,
            disabled: props.disabled,
            readonly: props.readonly,
            clickType: props.clickType,
            onRenderValue: props.onRenderValue,
            onSetValue: (value, silent) => this.setValue(value, silent),
            onClick: props.onClick,
            changeState: this.changeState,
            togglePop: this.toggle,
        };
    }

    protected _getPopProps(props: RenderableProps<O>, state: Readonly<S>): PickPopProps<S> {
        return {
            id: this.id,
            state: state,
            className: props.popClass,
            pickerName: props.pickerName,
            style: props.popStyle,
            disabled: props.disabled,
            readonly: props.readonly,
            changeState: this.changeState,
            togglePop: this.toggle,
            placement: props.popPlacement,
            container: props.popContainer,
            width: props.popWidth,
            height: props.popHeight,
            minHeight: props.popMinHeight,
            maxHeight: props.popMaxHeight,
            maxWidth: props.popMaxWidth,
            minWidth: props.popMinWidth,
            limitInScreen: props.limitPopInScreen,
            onClickItem: props.onClickItem,
            header: props.popHeader,
            footer: props.popFooter,
            onLayout: props.onPopLayout ? (element) => {
                const layout = {
                    left: element.offsetLeft,
                    top: element.offsetTop,
                    width: element.offsetWidth,
                    height: element.offsetHeight,
                };
                const nextLayout = props.onPopLayout?.call(this, layout);
                if (nextLayout) {
                    $(element).css(nextLayout);
                }
            } : undefined,
        };
    }

    protected _renderTrigger(_props: RenderableProps<O>, _state: Readonly<S>): ComponentChildren {
        return null;
    }

    protected _renderPop(_props: RenderableProps<O>, _state: Readonly<S>): ComponentChildren {
        return null;
    }

    protected _afterRender(firstRender = false) {
        this.props.afterRender?.call(this, {firstRender});
    }

    protected _getPop(props: RenderableProps<O>): ComponentType<PickPopProps<S>> {
        return props.Pop || ((this.constructor as typeof Pick).Pop as ComponentType<PickPopProps<S>>);
    }

    protected _getTrigger(props: RenderableProps<O>): ComponentType<PickTriggerProps<S>> {
        return props.Trigger || ((this.constructor as typeof Pick).Trigger as ComponentType<PickTriggerProps<S>>);
    }

    protected _isEmptyValue() {
        const {value} = this.state;
        return value === undefined || value === null || value === '';
    }

    protected _handleChange(value: string, oldValue: string) {
        const {onChange} = this.props;
        if (onChange) {
            onChange.call(this, value, oldValue);
        }
    }

    protected _handlePopToggle(opened: boolean) {
        const {onPopShown, onPopHidden} = this.props;
        if (opened === true && onPopShown) {
            onPopShown.call(this);
        } else if (!opened && onPopHidden) {
            onPopHidden.call(this);
        }
    }

    async setValue(value: unknown, silent?: boolean) {
        value = value == null ? '' : String(value);
        const {beforeChange} = this.props;
        if (beforeChange) {
            const result = await beforeChange.call(this, value as string, this.state.value);
            if (result === false) {
                return;
            } else if (typeof result === 'string') {
                value = result;
            }
        }
        if (silent) {
            const trigger = this._trigger.current;
            if (trigger) {
                trigger._skipTriggerChange = value as string;
            }
        }
        return this.changeState({value} as Partial<S>);
    }

    componentDidMount() {
        this._afterRender(true);

        const {value, defaultValue} = this.props;
        const initialValue = value ?? defaultValue ?? '';
        const currentValue = this.state.value;
        if (initialValue !== currentValue) {
            this._handleChange(currentValue, initialValue);
        }
    }

    componentWillUpdate(_nextProps: Readonly<O>, nextState: Readonly<S>): void {
        const {open: opened} = this.state;
        const {open: nextOpened} = nextState;
        if (!opened === !nextOpened) {
            return;
        }
        const {onPopShow, onPopHide} = this.props;
        if (nextOpened && onPopShow) {
            onPopShow.call(this);
        } else if (!nextOpened && onPopHide) {
            onPopHide.call(this);
        }
    }

    componentDidUpdate(previousProps: Readonly<O>, previousState: Readonly<S>): void {
        if (previousProps.value !== this.props.value && this.props.value !== undefined) {
            this.setValue(this.props.value);
            return;
        }

        const {open: opened, value} = this.state;
        const {open: prevOpened, value: prevValue} = previousState;
        if (!!opened !== !!prevOpened) {
            this._handlePopToggle(!!opened);
        }
        if (value !== prevValue) {
            this._handleChange(value, prevValue);
        }
        this._afterRender();
    }

    componentWillUnmount(): void {
        this.props.beforeDestroy?.call(this);
        ++this._toggleVersion;
        this._clearToggleTimer();
    }

    render(props: RenderableProps<O>, state: Readonly<S>) {
        const {open: opened} = state;
        const Trigger = this._getTrigger(props);
        let popView: ComponentChildren;
        if (opened && (!props.hidePopWhenEmpty || !this._isEmptyValue())) {
            const Pop = this._getPop(props);
            popView = (
                <Pop key="pop" ref={this._pop} {...this._getPopProps(props, state)}>
                    {this._renderPop(props, state)}
                </Pop>
            );
        }
        return [
            <Trigger key="pick" {...this._getTriggerProps(props, state)}>
                {this._renderTrigger(props, state)}
            </Trigger>,
            popView,
        ];
    }
}
