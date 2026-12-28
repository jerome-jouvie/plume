// The loading screen of the web applications: shown as soon as the page opens, it follows the
// download of the WebAssembly file and goes once the application runs, or says why it cannot.
// A classic script, for a module only runs once everything it imports is there.
(() => {
  const app = document.title;
  const style = document.createElement("style");
  style.textContent = `
    #loading { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 24px; text-align: center; background: #17191c; color: #f2f2f2; font: 14px system-ui, sans-serif; }
    #loading h1 { margin: 0; font-size: 20px; }
    #loading p { margin: 0; color: #b4b8bf; }
    #loading progress { width: min(320px, 80vw); height: 8px; accent-color: #3b5bdb; }`;
  document.head.append(style);

  const screen = document.createElement("div");
  screen.id = "loading";
  const title = document.createElement("h1");
  title.textContent = app;
  const bar = document.createElement("progress");
  bar.setAttribute("aria-label", "Chargement");
  const text = document.createElement("p");
  text.setAttribute("role", "status");
  text.textContent = "Chargement…";
  screen.append(title, bar, text);
  document.body.append(screen);

  // Downloads the WebAssembly file while showing how far it is. The total is only
  // known when the server sends it uncompressed; otherwise the amount received is shown.
  const fetchWithProgress = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    const total = response.headers.get("Content-Encoding")
      ? 0
      : Number(response.headers.get("Content-Length"));
    let received = 0;
    const counter = new TransformStream({
      transform(chunk, controller) {
        received += chunk.byteLength;
        if (total) {
          bar.max = total;
          bar.value = received;
          text.textContent = `Chargement… ${Math.min(100, Math.round((100 * received) / total))} %`;
        } else {
          text.textContent = `Chargement… ${(received / 1e6).toFixed(1).replace(".", ",")} Mo`;
        }
        controller.enqueue(chunk);
      },
      flush() {
        text.textContent = "Démarrage…";
        bar.removeAttribute("value");
      },
    });
    return new Response(response.body.pipeThrough(counter), {
      headers: { "Content-Type": "application/wasm" },
    });
  };

  // Loads the application with the `init` of wasm-bindgen, starts it with `start` and returns
  // what `start` gives.
  window.loadApplication = async (init, wasmUrl, start) => {
    try {
      await init({ module_or_path: fetchWithProgress(wasmUrl) });
      const handle = await start();
      screen.remove();
      return handle;
    } catch (error) {
      bar.hidden = true;
      text.textContent = `Impossible de démarrer ${app}. Rechargez la page ou essayez un navigateur récent avec l'accélération graphique activée.`;
      throw error;
    }
  };
})();
