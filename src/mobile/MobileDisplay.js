export function createMobileDisplay({ promptElement, enableButton, onPortrait }) {
  const mobileQuery = window.matchMedia('(pointer: coarse) and (max-width: 950px)');
  const portraitQuery = window.matchMedia('(orientation: portrait)');
  let wasPortrait = portraitQuery.matches;

  function updateOrientation() {
    const isMobile = mobileQuery.matches;
    const isPortrait = portraitQuery.matches;

    if (promptElement) {
      promptElement.hidden = !isMobile || !isPortrait;
    }

    if (isMobile && isPortrait && !wasPortrait) {
      onPortrait?.();
    }

    wasPortrait = isPortrait;
  }

  async function enterImmersiveMode() {
    if (!mobileQuery.matches) return;

    // Fullscreen must be requested from a user gesture. Unsupported browsers
    // simply keep their normal browser chrome and use the orientation prompt.
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // iOS Safari and some embedded browsers do not expose Fullscreen API.
    }

    try {
      if (screen.orientation?.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch {
      // Orientation lock is not available in every browser/device combination.
    }

    updateOrientation();
  }

  enableButton?.addEventListener('click', enterImmersiveMode);
  window.addEventListener('resize', updateOrientation);
  window.addEventListener('orientationchange', updateOrientation);
  mobileQuery.addEventListener?.('change', updateOrientation);

  updateOrientation();

  return {
    enterImmersiveMode,
    destroy() {
      enableButton?.removeEventListener('click', enterImmersiveMode);
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      mobileQuery.removeEventListener?.('change', updateOrientation);
    }
  };
}
