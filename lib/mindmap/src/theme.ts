import type {JSX} from 'preact';
import type {MindmapNodeTheme, MindmapOptions, MindmapTheme, MindmapThemeName} from './types';

const themes: Record<MindmapThemeName, MindmapTheme> = {
    default: {},
    ink: {
        background: '#faf8f1', color: '#322f2a', accent: '#a2392c', borderColor: '#dad5c7',
        fontFamily: '"Songti SC", STSong, SimSun, serif',
        branchColors: ['#474641', '#877561', '#596760', '#80625a', '#686b77'],
        branchWidth: 2, lineWidth: 1,
        root: {background: '#323532', borderRadius: 2, fontSize: 18},
        branch: {
            background: 'var(--mindmap-bg)', borderWidth: 0, borderRadius: 0, fontSize: 16,
            boxShadow: 'inset 0 -2px var(--mindmap-color)',
        },
        node: {borderRadius: 0, fontSize: 14},
    },
    forest: {
        background: '#f3f8f1', color: '#1e3d33', accent: '#126547', borderColor: '#c7ddce',
        branchColors: ['#268268', '#74903e', '#268582', '#60875e', '#b17a36', '#3a7950'],
        branchWidth: 3, lineWidth: 1.5,
        root: {borderRadius: 28, padding: '12px 22px'},
        branch: {borderRadius: 24, borderWidth: 1, background: 'color-mix(in srgb, var(--mindmap-color) 14%, white)'},
        node: {background: '#fff', borderRadius: 18, borderWidth: 1, borderColor: 'color-mix(in srgb, var(--mindmap-color) 35%, white)'},
    },
    candy: {
        background: '#fff7fb', color: '#442851', accent: '#8541ad', borderColor: '#ebd7ec',
        branchColors: ['#9464da', '#e46293', '#3397bd', '#dc7134', '#2c9e8d', '#667dd9'],
        branchWidth: 5, lineWidth: 3,
        root: {borderRadius: 15, boxShadow: '0 4px #582477'},
        branch: {borderRadius: 12, borderWidth: 2, boxShadow: '0 3px var(--mindmap-color)', background: '#fff'},
        node: {borderRadius: 9, background: 'color-mix(in srgb, var(--mindmap-color) 14%, white)'},
    },
    midnight: {
        background: '#101827', color: '#e2eafa', accent: '#85d9ff', borderColor: '#34445d',
        branchColors: ['#78b6ff', '#b39dff', '#54dfc0', '#ffbd72', '#ff90b2', '#89dbe9'],
        branchWidth: 3, lineWidth: 1.5, lineDash: '5 4',
        root: {borderRadius: 5, boxShadow: '0 0 20px #85d9ff33'},
        branch: {borderRadius: 5, borderWidth: 1, boxShadow: '0 0 12px color-mix(in srgb, var(--mindmap-color) 16%, transparent)'},
        node: {borderRadius: 4},
    },
};

export const themeNames = Object.keys(themes) as MindmapThemeName[];

function pixels(value?: number) {
    return value !== undefined && Number.isFinite(value) && value >= 0 ? `${value}px` : undefined;
}

/** Keep geometry and interaction styles under the component's control. */
function nodeStyle(base?: MindmapNodeTheme, overrides?: MindmapNodeTheme): JSX.CSSProperties | undefined {
    if (!base && !overrides) {
        return;
    }
    const {background, color, borderColor, borderWidth, borderRadius, padding, fontSize, fontWeight, boxShadow} = {...base, ...overrides};
    return {
        color, borderColor, borderRadius, padding, fontSize, fontWeight,
        '--mindmap-node-bg': background,
        '--mindmap-node-border': pixels(borderWidth),
        '--mindmap-node-shadow': boxShadow,
    };
}

export function resolveTheme(source?: MindmapOptions['theme']) {
    const options = typeof source === 'object' && source ? source : {};
    const preset = typeof source === 'string' ? source : options.base;
    const name = preset && Object.hasOwn(themes, preset) ? preset as MindmapThemeName : 'default';
    const base = themes[name];
    const theme = {...base, ...options};
    const colors = Array.isArray(options.branchColors) ? options.branchColors.filter(color => typeof color === 'string' && color.trim()) : [];
    const style: JSX.CSSProperties = {
        '--mindmap-bg': theme.background,
        '--mindmap-fg': theme.color,
        '--mindmap-accent': theme.accent,
        '--mindmap-border': theme.borderColor,
        '--mindmap-font-family': theme.fontFamily,
        '--mindmap-branch-width': pixels(theme.branchWidth),
        '--mindmap-line-width': pixels(theme.lineWidth),
        '--mindmap-line-dash': theme.lineDash,
    };
    return {
        name, source, style,
        branchColors: colors.length ? colors : base.branchColors,
        rootColor: theme.root?.background ?? base.root?.background,
        root: nodeStyle(base.root, options.root),
        branch: nodeStyle(base.branch, options.branch),
        node: nodeStyle(base.node, options.node),
    };
}
