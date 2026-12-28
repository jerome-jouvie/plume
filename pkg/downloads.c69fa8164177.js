// The downloads of sound banks a web application asks its page for: fetched in the background,
// with progress, given up when the application no longer wants them. A classic script, shared by
// the web applications.
(() => {
  const fetchBytes = async (url, signal, progress) => {
    const response = await fetch(url, { signal, credentials: "omit" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    // Only the size of an uncompressed answer counts the bytes read.
    const total = response.headers.get("Content-Encoding")
      ? 0
      : Number(response.headers.get("Content-Length"));
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    let shown = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      if (performance.now() - shown >= 100) {
        shown = performance.now();
        progress(received, total);
      }
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  };

  // `next` gives the request to carry out, `wants` says whether it still is, `progress` shows it
  // and `finish` hands the file over (or nothing), returning whether it was used. With a
  // `cacheName`, what was used is kept and not downloaded again.
  window.followDownloads = ({ next, wants, progress, finish, cacheName }) => {
    let current = null;
    const run = async ({ id, url, file, cachedOnly }, signal) => {
      let cache;
      let kept;
      try {
        if (cacheName) {
          cache = await caches.open(cacheName);
          kept = await cache.match(url);
        }
      } catch (error) {
        console.warn("no cache of the sound banks", error);
      }
      try {
        let bytes;
        if (kept) bytes = new Uint8Array(await kept.arrayBuffer());
        else if (!cachedOnly) {
          bytes = await fetchBytes(url, signal, (done, total) => progress(id, done, total));
        }
        if (!wants(id)) return;
        if (!finish(id, file, bytes) || kept || !cache) return;
        try {
          await cache.put(url, new Response(new Blob([bytes])));
        } catch (error) {
          console.warn("the sound bank could not be kept", error);
        }
      } catch (error) {
        if (signal.aborted) return;
        console.warn("the sound bank could not be downloaded", error);
        finish(id, file, undefined);
      }
    };
    setInterval(() => {
      if (current && !wants(current.id)) {
        current.abort.abort();
        current = null;
      }
      const request = next();
      if (request) {
        current = { id: request.id, abort: new AbortController() };
        run(request, current.abort.signal);
      }
    }, 100);
  };
})();
