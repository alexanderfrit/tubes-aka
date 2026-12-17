import type {
  BenchmarkResponse,
  CoreFilesResponse,
  InfoResponse,
  SaveChartResponse,
  SearchMode,
  SearchResponse,
} from "./types";

export const IS_WASM_MODE = import.meta.env.VITE_ENGINE_MODE === "wasm";

export const DATASET_ROWS = 119_390;
export const MAX_N_SIZE = 500_000;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json()) as T & { ok?: boolean; error?: string };
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Request gagal (${res.status})`);
  }
  return data;
}

type WorkerPending = {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
};

let workerInstance: Worker | null = null;
let workerReadyPromise: Promise<Worker> | null = null;
let workerMsgSeq = 0;
const workerPending = new Map<number, WorkerPending>();
const wasmBenchmarkCache = new Map<string, BenchmarkResponse>();

function getWasmWorker(): Promise<Worker> {
  if (workerReadyPromise) return workerReadyPromise;

  workerReadyPromise = new Promise<Worker>((resolve, reject) => {
    const worker = new Worker(new URL("./wasmWorker.ts", import.meta.url), {
      type: "module",
    });

    worker.onmessage = (
      ev: MessageEvent<{ id: number; ok: boolean; data?: unknown; error?: string }>
    ) => {
      const { id, ok, data, error } = ev.data;
      const entry = workerPending.get(id);
      if (!entry) return;
      workerPending.delete(id);
      if (ok) {
        entry.resolve(data);
      } else {
        entry.reject(new Error(error || "Perintah engine C++ WASM gagal"));
      }
    };

    worker.onerror = (err) => {
      const message = err.message || "Worker C++ WebAssembly mengalami kegagalan";
      for (const [, p] of workerPending) {
        p.reject(new Error(message));
      }
      workerPending.clear();
      workerReadyPromise = null;
      workerInstance = null;
      reject(new Error(message));
    };

    const initId = ++workerMsgSeq;
    const baseUrl = new URL(
      import.meta.env.BASE_URL || "/",
      window.location.origin
    ).toString();

    workerPending.set(initId, {
      resolve: () => {
        workerInstance = worker;
        resolve(worker);
      },
      reject,
    });
    worker.postMessage({ id: initId, type: "INIT", baseUrl });
  });

  return workerReadyPromise;
}

async function runWasmCommand<T>(cmd: string): Promise<T> {
  const worker = workerInstance ?? (await getWasmWorker());
  return new Promise<T>((resolve, reject) => {
    const id = ++workerMsgSeq;
    workerPending.set(id, {
      resolve: (val) => resolve(val as T),
      reject,
    });
    worker.postMessage({ id, type: "CMD", cmd });
  });
}

export function fetchInfo(): Promise<InfoResponse> {
  if (IS_WASM_MODE) {
    return runWasmCommand<InfoResponse>("INFO");
  }
  return requestJson<InfoResponse>("/api/info");
}

export function fetchSearch(
  country: string,
  n: number,
  mode: SearchMode
): Promise<SearchResponse> {
  if (IS_WASM_MODE) {
    const cleanCountry =
      country.toUpperCase().replace(/[|\r\n]/g, "").trim() || "BWA";
    const cleanN = Math.max(1, Math.min(Math.round(n), MAX_N_SIZE));
    return runWasmCommand<SearchResponse>(
      `SEARCH|${cleanCountry}|${cleanN}|${mode}`
    );
  }
  const params = new URLSearchParams({
    country,
    n: String(n),
    mode,
  });
  return requestJson<SearchResponse>(`/api/search?${params.toString()}`);
}

export async function fetchBenchmark(
  preset: "soal45" | "full"
): Promise<BenchmarkResponse> {
  if (IS_WASM_MODE) {
    const cached = wasmBenchmarkCache.get(preset);
    if (cached) return cached;
    const res = await runWasmCommand<BenchmarkResponse>(`BENCHMARK|${preset}`);
    wasmBenchmarkCache.set(preset, res);
    return res;
  }
  return requestJson<BenchmarkResponse>(`/api/benchmark?preset=${preset}`);
}

export async function fetchCustomBenchmark(
  sizes: number[]
): Promise<BenchmarkResponse> {
  if (IS_WASM_MODE) {
    const clean = Array.from(
      new Set(
        sizes
          .map((v) => Math.round(v))
          .filter((v) => Number.isFinite(v) && v >= 1)
          .map((v) => Math.max(1, Math.min(v, MAX_N_SIZE)))
      )
    )
      .sort((a, b) => a - b)
      .slice(0, 15);
    const key = `custom:${clean.join(",")}`;
    const cached = wasmBenchmarkCache.get(key);
    if (cached) return cached;
    const res = await runWasmCommand<BenchmarkResponse>(
      `BENCHMARK_CUSTOM|${clean.join(",")}`
    );
    wasmBenchmarkCache.set(key, res);
    return res;
  }
  return requestJson<BenchmarkResponse>(
    `/api/benchmark?sizes=${encodeURIComponent(sizes.join(","))}`
  );
}

export function fetchCoreFiles(): Promise<CoreFilesResponse> {
  if (IS_WASM_MODE) {
    const base = import.meta.env.BASE_URL || "/";
    const cleanBase = base.endsWith("/") ? base : `${base}/`;
    return requestJson<CoreFilesResponse>(`${cleanBase}data/core_files.json`);
  }
  return requestJson<CoreFilesResponse>("/api/core-files");
}

export function saveChartPng(
  filename: string,
  dataUrl: string
): Promise<SaveChartResponse> {
  if (IS_WASM_MODE) {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return Promise.resolve({
      ok: true,
      filename,
      bytes: dataUrl.length,
      path: filename,
    });
  }
  return requestJson<SaveChartResponse>("/api/save-chart", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, dataUrl }),
  });
}

export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits,
  }).format(value);
}

export function formatDurationNs(ns: number): string {
  if (!Number.isFinite(ns) || ns < 0) return "-";
  if (ns < 1_000) {
    return `${ns.toFixed(1)} ns`;
  }
  if (ns < 1_000_000) {
    return `${(ns / 1_000).toFixed(2)} µs`;
  }
  if (ns < 1_000_000_000) {
    return `${(ns / 1_000_000).toFixed(2)} ms`;
  }
  return `${(ns / 1_000_000_000).toFixed(2)} s`;
}

export function formatSpeedup(linValue: number, binValue: number): string {
  if (!Number.isFinite(linValue) || !Number.isFinite(binValue) || binValue <= 0) {
    return "1×";
  }
  const ratio = linValue / binValue;
  if (ratio >= 100) {
    return `${Math.round(ratio).toLocaleString("id-ID")}×`;
  }
  if (ratio >= 10) {
    return `${ratio.toFixed(1)}×`;
  }
  return `${ratio.toFixed(2)}×`;
}
