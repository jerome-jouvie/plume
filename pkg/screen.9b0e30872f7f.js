// Keeps the screen awake while a web application is in full screen: a score is read with the
// hands on the instrument, not on the device.
(() => {
  let lock = null;
  let asking = false;

  // The browser drops the lock when the page is hidden, hence a new one when it comes back.
  const follow = async () => {
    const wanted = () => document.fullscreenElement && document.visibilityState === "visible";
    if (!("wakeLock" in navigator) || asking) return;
    if (wanted() && (!lock || lock.released)) {
      asking = true;
      try {
        lock = await navigator.wakeLock.request("screen");
      } catch {
        // Refused, on a low battery for one: the device keeps its own rule.
      }
      asking = false;
    }
    if (!wanted() && lock) {
      const held = lock;
      lock = null;
      await held.release();
    }
  };

  document.addEventListener("fullscreenchange", follow);
  document.addEventListener("visibilitychange", follow);
})();
