/**
 * Lumiverse wraps the composer in a container with backdrop-filter and CSS
 * containment, and the StatusMenu body is scaled; both turn `position:fixed`
 * into "fixed to that box", so overlays rendered in place landed off-screen.
 * Every overlay is presented in the browser top layer via <dialog>.showModal(),
 * which no ancestor can clip or reposition, and gets Esc-to-close for free.
 */
export function layerOf(element) {
    const parent = element.parentElement;
    return parent instanceof HTMLDialogElement && parent.classList.contains('ffsm-layer') ? parent : null;
}
const layerClosedListeners = new Set();
/** Runs after any overlay closes; returns the unsubscribe function. */
export function onLayerClosed(listener) {
    layerClosedListeners.add(listener);
    return () => { layerClosedListeners.delete(listener); };
}
/** True while the player has an overlay of this menu open. */
export function layerIsOpen(root) {
    return Boolean(root?.querySelector('dialog.ffsm-layer[open]'));
}
export function openLayer(element, onCancel) {
    let layer = layerOf(element);
    if (!layer) {
        layer = document.createElement('dialog');
        layer.className = 'ffsm-layer';
        layer.addEventListener('close', () => layerClosedListeners.forEach(listener => listener()));
        element.replaceWith(layer);
        layer.appendChild(element);
    }
    layer.oncancel = event => { event.preventDefault(); onCancel(); };
    if (!layer.isConnected)
        return;
    if (!layer.open) {
        try {
            layer.showModal();
        }
        catch {
            layer.setAttribute('open', '');
        }
    }
}
export function closeLayer(element) {
    const layer = layerOf(element);
    if (layer?.open)
        layer.close();
}
/** Present a transient overlay; returns a dismiss function that removes it. */
export function presentOverlay(root, overlay) {
    root.appendChild(overlay);
    const dismiss = () => {
        const layer = layerOf(overlay);
        if (layer) {
            if (layer.open)
                layer.close();
            layer.remove();
        }
        else
            overlay.remove();
    };
    openLayer(overlay, dismiss);
    return dismiss;
}
//# sourceMappingURL=overlay-layer.js.map