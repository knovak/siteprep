/**
 * Site-level page script, for the generated TOC pages (the root deck index, the
 * demos, initiatives and skills pages, and the version browser).
 *
 * These pages used to load whichever deck sorted first alphabetically, which
 * meant renaming a deck could change how they looked and behaved. They load
 * this instead, so they depend on no deck at all.
 *
 * Two jobs: register the service worker, and render the shared nav bar. The
 * nav bar's "current" button is read from this script tag's
 * `data-nav-current` attribute.
 *
 * See shared/site_base/site_base.md.
 */
(() => {
  const thisScript = document.currentScript
    || document.querySelector('script[src$="site_base.js"]');

  if (!thisScript || !thisScript.src) return;

  // The script always lives in shared/site_base, even when the current
  // page is a nested skill guide or a sample on a branch preview.
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.register(new URL('../../sw.js', thisScript.src).href)
        .catch((err) => console.debug('Service worker registration failed', err));
    } catch (err) {
      console.debug('Service worker registration skipped', err);
    }
  }

  /* Shared nav bar. */
  const libraryBase = new URL('../nav_bar/', thisScript.src);
  const current = thisScript.getAttribute('data-nav-current') || undefined;
  const startSiteNav = () => {
    if (window.SiteNav) window.SiteNav.render({ current });
  };

  if (!document.querySelector('link[data-nav-bar]')) {
    const styles = document.createElement('link');
    styles.rel = 'stylesheet';
    styles.href = new URL('nav_bar.css', libraryBase).href;
    styles.setAttribute('data-nav-bar', '');
    document.head.appendChild(styles);
  }

  if (window.SiteNav) {
    startSiteNav();
    return;
  }

  const script = document.createElement('script');
  script.src = new URL('nav_bar.js', libraryBase).href;
  script.addEventListener('load', startSiteNav);
  script.addEventListener('error', () => {
    console.debug('Nav bar library failed to load', script.src);
  });
  document.head.appendChild(script);
})();
