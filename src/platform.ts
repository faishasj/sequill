/** Set by webpack's DefinePlugin: `true` in the web build, `false` in the desktop app's bundles. */
declare const SEQUILL_WEB: boolean | undefined;

export const IS_WEB: boolean = typeof SEQUILL_WEB !== "undefined" && SEQUILL_WEB === true;

/** Set by webpack's DefinePlugin in the web build: where the Run frame's page is served. */
declare const SEQUILL_RUN_ORIGIN: string | undefined;

/** Separate web Run origin; empty for desktop srcdoc frames. */
export const RUN_ORIGIN: string = typeof SEQUILL_RUN_ORIGIN !== "undefined" ? SEQUILL_RUN_ORIGIN : "";
