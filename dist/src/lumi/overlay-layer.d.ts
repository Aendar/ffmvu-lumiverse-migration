/**
 * Lumiverse wraps the composer in a container with backdrop-filter and CSS
 * containment, and the StatusMenu body is scaled; both turn `position:fixed`
 * into "fixed to that box", so overlays rendered in place landed off-screen.
 * Every overlay is presented in the browser top layer via <dialog>.showModal(),
 * which no ancestor can clip or reposition, and gets Esc-to-close for free.
 */
export declare function layerOf(element: HTMLElement): HTMLDialogElement | null;
export declare function openLayer(element: HTMLElement, onCancel: () => void): void;
export declare function closeLayer(element: HTMLElement): void;
/** Present a transient overlay; returns a dismiss function that removes it. */
export declare function presentOverlay(root: ShadowRoot | HTMLElement, overlay: HTMLElement): () => void;
