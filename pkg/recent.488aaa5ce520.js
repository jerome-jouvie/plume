// The content of the last files opened in a web application, kept on the device so that they can
// be opened again: a page has no way back to a file on disk. The application keeps the list; this
// script keeps the copies and hands one over when asked.
(() => {
  window.recentFiles = (app, handle) => {
    const cacheName = `pupitre-${app}-recent`;
    const key = (name) => `./recent/${encodeURIComponent(name)}`;
    // Where the browser refuses (private window, no room), the files are chosen again.
    const withCache = async (action) => {
      try {
        return await action(await caches.open(cacheName));
      } catch (error) {
        console.warn("the recent files cannot be kept", error);
        return undefined;
      }
    };
    const open = async (name) => {
      handle.file_chosen(name);
      const kept = await withCache((cache) => cache.match(key(name)));
      if (kept) {
        handle.open_file(name, new Uint8Array(await kept.arrayBuffer()));
      } else {
        handle.recent_missing(name);
        alert(`${name} : ce fichier n'est plus gardé par le navigateur. Ouvrez-le à nouveau.`);
      }
    };
    setInterval(() => {
      const wanted = handle.take_recent_request();
      if (wanted) open(wanted);
      for (let gone = handle.take_dropped_recent(); gone; gone = handle.take_dropped_recent()) {
        const name = gone;
        withCache((cache) => cache.delete(key(name)));
      }
    }, 100);
    return {
      keep: (name, bytes) =>
        withCache((cache) => cache.put(key(name), new Response(new Blob([bytes])))),
    };
  };
})();
