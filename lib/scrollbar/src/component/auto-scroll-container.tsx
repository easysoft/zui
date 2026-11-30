import {ZUI} from '@zui/core';
import type {JSX} from 'preact';
import {AutoScrollContainer as NativeContainer} from '../vanilla/auto-scroll-container';
import type {AutoScrollContainerOptions} from '../vanilla/auto-scroll-container';
import '../style/auto-scroll-container.css';

export type AutoScrollContainerProps = AutoScrollContainerOptions & Omit<JSX.HTMLAttributes<HTMLDivElement>, 'ref'>;

export function AutoScrollContainer({
    edgeSize = NativeContainer.DEFAULT.edgeSize,
    speed = NativeContainer.DEFAULT.speed,
    direction = NativeContainer.DEFAULT.direction,
    alwaysShowHints = NativeContainer.DEFAULT.alwaysShowHints,
    ...rootAttrs
}: AutoScrollContainerProps) {
    return <ZUI $use={NativeContainer.NAME} $options={{edgeSize, speed, direction, alwaysShowHints}} $rootAttrs={{tabIndex: 0, ...rootAttrs}} />;
}
