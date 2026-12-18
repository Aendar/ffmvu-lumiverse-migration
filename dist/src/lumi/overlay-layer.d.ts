/**
 * Lumiverse wraps the composer in a container with backdrop-filter and CSS
 * containment, and the StatusMenu body is scaled; both turn `position:fixed`
 * into "fixed to that box", so overlays rendered in place landed off-screen.
 * Every overlay is presented in the browser top layer via <dialog>.showModal(),
 * which no ancestor can clip or reposition, and gets Esc-to-close for free.
 */
export declare function layerOf(element: HTMLElement): HTMLDialogElement | null;
/** Runs after any overlay closes; returns the unsubscribe function. */
export declare function onLayerClosed(listener: () => void): () => void;
/** True while the player has an overlay of this menu open. */
export declare function layerIsOpen(root: ShadowRoot | HTMLElement | null): boolean;
export declare function openLayer(element: HTMLElement, onCancel: () => void): void;
export declare function closeLayer(element: HTMLElement): void;
/** Present a transient overlay; returns a dismiss function that removes it. */
export declare function presentOverlay(root: ShadowRoot | HTMLElement, overlay: HTMLElement): () => void;
