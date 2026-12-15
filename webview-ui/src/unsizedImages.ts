// Images with no size of their own.
//
// The library's image node view wraps every <img> in an inline-block that sizes itself to the
// image (.g-md-img-size-node-view__wrapper) and sets no width unless the markdown gives one.
// An image without intrinsic dimensions - typically an SVG whose root has width="100%" and no
// height - then renders 0x0: the wrapper waits for the image's width and the image for the
// wrapper's. Browsers, GitHub and VS Code's markdown preview show such an image at full width.
//
// CSS can't tell these images apart from sized ones, so when an editor image loads (or its
// size is changed) and it is zero wide, its wrapper gets UNSIZED_IMAGE_CLASS, and
// unsizedImages.css lets that wrapper fill the line. Giving the image a size changes its style,
// so it is re-checked and the mark comes off.
import './unsizedImages.css';

export const UNSIZED_IMAGE_CLASS = 'gravity-unsized-image';
const WRAPPER_SELECTOR = '.g-md-img-size-node-view__wrapper';

function checkImage(img: HTMLImageElement): void {
  const wrapper = img.closest(WRAPPER_SELECTOR);
  if (!wrapper) return;
  // A broken image has nothing to show; leave its layout alone.
  if (!img.complete || img.naturalWidth === 0) return;
  // Hidden (e.g. the tab is in the background) nothing has a size yet, so a measurement would
  // mark every image. The extension's reloadImages on tab show reloads images and re-checks.
  const root = img.closest('.ProseMirror');
  if (!root || root.getBoundingClientRect().width === 0) return;
  // Measure without our class so a changed src (edited image, reloadImages) is judged afresh.
  wrapper.classList.remove(UNSIZED_IMAGE_CLASS);
  if (img.getBoundingClientRect().width === 0) wrapper.classList.add(UNSIZED_IMAGE_CLASS);
}

/**
 * Checks every editor image as it loads, and again when its inline style changes. Returns a
 * function that stops watching.
 */
export function watchUnsizedImages(doc: Document): () => void {
  // `load` doesn't bubble, so listen in the capture phase.
  const onLoad = (e: Event) => {
    if (e.target instanceof HTMLImageElement) checkImage(e.target);
  };
  doc.addEventListener('load', onLoad, true);
  // The library sizes an image through its inline style (the edit form's width/height, the
  // resize handles). Clearing the size changes only that style - no new load - and the image
  // would drop back to 0x0 until something reloaded it, so re-check on style changes too.
  const observer = new MutationObserver((records) => {
    for (const r of records) if (r.target instanceof HTMLImageElement) checkImage(r.target);
  });
  observer.observe(doc.body, {subtree: true, attributes: true, attributeFilter: ['style']});
  doc.querySelectorAll<HTMLImageElement>(`${WRAPPER_SELECTOR} img`).forEach(checkImage);
  return () => {
    doc.removeEventListener('load', onLoad, true);
    observer.disconnect();
  };
}
