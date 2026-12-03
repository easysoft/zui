import {ComponentChildren, RenderableProps} from 'preact';
import {Icon, $, classes, getLang, i18n} from '@zui/core';
import '@zui/css-icons';
import {Pick} from '@zui/pick/react';
import {PickOptions, PickState, PickTriggerProps} from '@zui/pick';
import {ColorPickerOptions} from '../types';
import {ColorInput} from './color-input';

const labels = {
    zh_cn: {choose: '选择颜色', clear: '清除颜色'},
    zh_tw: {choose: '選擇顏色', clear: '清除顏色'},
    en: {choose: 'Choose a color', clear: 'Clear color'},
};

export class ColorPicker extends Pick<PickState, ColorPickerOptions> {
    static defaultProps = {
        ...Pick.defaultProps,
        className: 'rounded btn square size-sm ghost',
        popClass: 'color-picker-pop popup',
        colors: ['#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#0ea5e9', '#6366f1', '#a855f7', '#d946ef', '#ec4899'],
        closeBtn: true,
        popWidth: 'auto',
        popMinWidth: 184,
    } as Partial<PickOptions>;

    getDefaultState(props?: RenderableProps<ColorPickerOptions> | undefined): PickState {
        const state = super.getDefaultState(props);
        // 即便是 required，默认值也是空字符串，所以只考虑 state.value === undefined 的情况
        if (state.value === undefined && (props || this.props).required) {
            state.value = this.getColors()[0];
        }
        return state;
    }

    getColors() {
        const {colors} = this.props;
        if (typeof colors === 'string') {
            return colors.split(',').map(color => color.trim()).filter(Boolean);
        }
        return colors || [];
    }

    componentDidMount(): void {
        super.componentDidMount();
        this.syncColor();
    }

    syncColor() {
        const {syncBackground, syncBorder, syncColor, syncValue} = this.props;
        const cssValue = this.state.value || '';
        if (syncBackground) {
            $(syncBackground).css('backgroundColor', cssValue);
        }
        if (syncBorder) {
            $(syncBorder).css('borderColor', cssValue);
        }
        if (syncColor) {
            $(syncColor).css('color', cssValue);
        }
        if (syncValue) {
            const $value = $(syncValue);
            if ($value.is('input,textarea,select')) {
                $value.val(cssValue);
            } else {
                $value.text(cssValue);
            }
        }
    }

    _handleChange(value: string | undefined, prevValue: string | undefined) {
        super._handleChange(value || '', prevValue || '');
        this.syncColor();
    }

    _renderTrigger(props: ColorPickerOptions, state: PickState): ComponentChildren {
        const {icon, hint = ''} = props;
        const {value} = state;
        return [
            icon ? <Icon key="icon" icon={icon} title={hint} /> : <span className="color-picker-item bg-current ring ring-gray ring-inset" style={{background: value}} title={hint}></span>,
        ];
    }

    _getTriggerProps(props: ColorPickerOptions, state: PickState): PickTriggerProps {
        const triggerProps = super._getTriggerProps(props, state);
        triggerProps.style = $.extend({
            color: state.value,
        }, triggerProps.style);
        triggerProps.className = classes('color-picker', triggerProps.className, {disabled: props.disabled});
        triggerProps.attrs = {'aria-label': props.hint || i18n(labels, 'choose', labels.en.choose), ...triggerProps.attrs};
        return triggerProps;
    }

    _renderPop(props: ColorPickerOptions, state: PickState): ComponentChildren {
        const {closeBtn, heading, custom} = props;
        const customOptions = typeof custom === 'object' ? custom : undefined;
        const colors = this.getColors();
        const {value} = state;
        let headingView: ComponentChildren;
        if (heading) {
            headingView = (
                <div key="heading" className="color-picker-heading">
                    {heading}
                    {closeBtn ? <button type="button" className="btn ghost square rounded size-sm" data-dismiss="pick" aria-label={getLang('close', 'Close')}><span className="close"></span></button> : null}
                </div>
            );
        }
        const isCustomColor = value && !colors.includes(value);
        return [
            headingView,
            <div key="row" className={classes('color-picker-row', {'is-custom': isCustomColor})}>
                {colors.map(color => (<button key={color} type="button" className="btn color-picker-item" style={{backgroundColor: color}} data-pick-value={color} aria-label={color}>{value === color ? <Icon icon={{className: 'i-check', 'aria-hidden': true}} /> : null}</button>))}
                {custom ? (
                    <ColorInput
                        hint={getLang('more', 'More')}
                        {...customOptions}
                        className={classes('color-picker-item color-picker-custom', customOptions?.className)}
                        value={value || (customOptions?.value ?? customOptions?.defaultValue ?? '')}
                        icon={{className: 'i-check', 'aria-hidden': true}}
                        onChange={async (color, event) => {
                            const nextState = await this.setValue(color);
                            if (nextState) {
                                this.close();
                            } else {
                                this.forceUpdate();
                            }
                            customOptions?.onChange?.(color, event);
                        }}
                    />
                ) : null}
                <button type="button" className="btn color-picker-item" data-pick-value="" aria-label={i18n(labels, 'clear', labels.en.clear)}><Icon className="text-fore" icon={{className: 'i-trash', 'aria-hidden': true}} /></button>
            </div>,
        ];
    }
}
