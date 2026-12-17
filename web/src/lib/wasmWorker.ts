interface WasmModule {
  initEngine(compactTsv: string): boolean;
  execCommand(cmdLine: string): string;
}

type InitMessage = { id: number; type: "INIT"; baseUrl: string };
type CmdMessage = { id: number; type: "CMD"; cmd: string };
type WorkerMessage = InitMessage | CmdMessage;

const workerScope = globalThis as unknown as {
  postMessage(payload: unknown): void;
  onmessage: ((event: MessageEvent<WorkerMessage>) => void) | null;
};

let engineInstance: WasmModule | null = null;
let initPromise: Promise<void> | null = null;

async function ensureInitialized(baseUrl: string): Promise<void> {
  if (engineInstance) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const cleanBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    const wasmJsUrl = `${cleanBase}wasm/hotel_engine.js`;
    const mod = (await import(/* @vite-ignore */ wasmJsUrl)) as {
      default: (opts: { locateFile: (path: string) => string }) => Promise<WasmModule>;
    };

    const instance = await mod.default({
      locateFile: (file: string) =>
        file.endsWith(".wasm")
          ? `${cleanBase}wasm/hotel_engine.wasm`
          : `${cleanBase}wasm/${file}`,
    });

    const tsvRes = await fetch(`${cleanBase}data/hotel_compact.tsv`);
    if (!tsvRes.ok) {
      throw new Error(`Gagal memuat dataset ringkas (${tsvRes.status})`);
    }
    const tsvText = await tsvRes.text();
    const ok = instance.initEngine(tsvText);
    if (!ok) {
      throw new Error("Gagal menginisialisasi engine C++ WebAssembly");
    }
    engineInstance = instance;
  })();

  return initPromise;
}

workerScope.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const msg = event.data;
  try {
    if (msg.type === "INIT") {
      await ensureInitialized(msg.baseUrl);
      workerScope.postMessage({ id: msg.id, ok: true });
      return;
    }

    if (!engineInstance) {
      throw new Error("Worker C++ WASM belum diinisialisasi");
    }
    const rawJson = engineInstance.execCommand(msg.cmd);
    const data = JSON.parse(rawJson) as { ok?: boolean; error?: string };
    if (data.ok === false) {
      workerScope.postMessage({
        id: msg.id,
        ok: false,
        error: data.error || "Perintah C++ WASM gagal",
      });
      return;
    }
    workerScope.postMessage({ id: msg.id, ok: true, data });
  } catch (err) {
    workerScope.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : "Kesalahan WebAssembly",
    });
  }
};
