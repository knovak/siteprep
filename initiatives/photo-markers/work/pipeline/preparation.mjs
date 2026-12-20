// Keep Retry in the keyboard sequence until the new attempt has finished.
export function prepareTools(pipeline, status, retry, readyText, onReady) {
  retry.setAttribute("aria-describedby", status.id);
  status.tabIndex = -1;
  async function prepare() {
    if (retry.hasAttribute("aria-disabled")) return;
    retry.setAttribute("aria-disabled", "true");
    status.textContent = "Preparing the local image tools…";
    try {
      await pipeline.ready();
    } catch (error) {
      status.textContent = error.message;
      retry.hidden = false;
      if (document.activeElement === document.body) retry.focus();
      return;
    } finally {
      retry.removeAttribute("aria-disabled");
    }
    status.textContent = readyText;
    // A user may already be typing elsewhere while the worker starts.
    if (document.activeElement === retry) status.focus();
    retry.hidden = true;
    onReady();
  }
  retry.addEventListener("click", prepare);
  return prepare();
}
