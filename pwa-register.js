// Register at the top-level game window. The same-origin iframe inherits the
// registration, and the install identity stays constant across game releases.
(() => {
  if (window.top !== window || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  // Don't interrupt the initial race loading, or reload an active multiplayer room.
  const register = () => navigator.serviceWorker.register(new URL('pwa-sw.js', location.href), {
    scope: './', updateViaCache: 'none'
  }).catch(error => console.warn('Hancock Racing app registration:', error.message));
  register();
})();
