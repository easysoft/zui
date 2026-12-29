/** Browser resources emitted by one nested addon, relative to the host script. */
export interface AddonAssets {
    js: string;
    css?: string;
    dependencies: string[];
    exports: string[];
}

/** Execution state kept out of the serializable build plan. */
export interface BuildContext {
    workDir: string;
    entry: string;
    publicDir: string;
    outDir: string;
    nested?: boolean;
    addons?: Record<string, AddonAssets>;
    metadata?: {buildHash: string; buildTime: number};
}
