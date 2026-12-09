/**
 * Theme constants shared by the server layout (inline script in <head>) and
 * the client toggle. They live in a plain module because a value exported from
 * a "use client" file reaches a Server Component as a client reference, not as
 * the string, and the inline script would then be built with `undefined`.
 */
export const THEME_STORAGE_KEY = "mis-theme";

/** Runs before first paint: apply the stored choice so a dark-mode reader never sees a light flash. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t;}}catch(e){}})();`;
