/**
 * Lumiverse wraps the composer in a container with backdrop-filter and CSS
 * containment, and the StatusMenu body is scaled; both turn `position:fixed`
 * into "fixed to that box", so overlays rendered in place landed off-screen.
 * Every overlay is presented in the browser top layer via <dialog>.showModal(),
 * which no ancestor can clip or reposition, and gets Esc-to-close for free.
 */
export function layerOf(element: HTMLElement): HTMLDialogElement | null {
  const parent = element.parentElement;
  return parent instanceof HTMLDialogElement && parent.classList.contains('ffsm-layer') ? parent : null;
}

export function openLayer(element: HTMLElement, onCancel: () => void): void {
  let layer = layerOf(element);
  if (!layer) {
    layer = document.createElement('dialog');
    layer.className = 'ffsm-layer';
    element.replaceWith(layer);
    layer.appendChild(element);
  }
  layer.oncancel = event => { event.preventDefault(); onCancel(); };
  if (!layer.isConnected) return;
  if (!layer.open) {
    try { layer.showModal(); } catch { layer.setAttribute('open', ''); }
  }
}

export function closeLayer(element: HTMLElement): void {
  const layer = layerOf(element);
  if (layer?.open) layer.close();
}

/** Present a transient overlay; returns a dismiss function that removes it. */
export function presentOverlay(root: ShadowRoot | HTMLElement, overlay: HTMLElement): () => void {
  root.appendChild(overlay);
  const dismiss = () => {
    const layer = layerOf(overlay);
    if (layer) { if (layer.open) layer.close(); layer.remove(); } else overlay.remove();
  };
  openLayer(overlay, dismiss);
  return dismiss;
}
