import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const ENGINE_EXE = path.join(ROOT, "build", "hotel_engine.exe");
const CSV_PATH = path.join(ROOT, "data", "hotel_bookings.csv");
const DIST_DIR = path.join(__dirname, "dist");
const SCREENSHOTS_DIR = path.join(ROOT, "screenshots");
const CORE_DIR = path.join(ROOT, "src", "inti_algoritma");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const MAX_N_ALLOWED = 500000;
const MAX_CUSTOM_BENCH_CACHE = 36;

const ALLOWED_CHARTS = new Set([
  "grafik_running_time_100_1000.png",
  "grafik_running_time_full_scale.png",
  "grafik_breakeven_adr.png",
  "grafik_running_time_kustom.png",
  "grafik_breakeven_kustom.png",
]);

const CORE_FILES_META = [
  {
    name: "LinearSearch.h",
    title: "Linear Search (Iteratif)",
    description:
      "Periksa baris satu per satu dari indeks 0 sampai negara tujuan ditemukan.",
  },
  {
    name: "BinarySearch.h",
    title: "Binary Search (Rekursif)",
    description:
      "Belah rentang data terurut menjadi dua secara rekursif hingga ketemu atau rentang habis.",
  },
  {
    name: "KontrakStrategi.h",
    title: "Strategy Pattern & Timer",
    description:
      "Mendefinisikan struktur Reservasi, antarmuka StrategiCari, dan pengukur waktu std::chrono.",
  },
  {
    name: "UrutkanData.h",
    title: "Merge Sort Manual",
    description:
      "Mengurutkan reservasi berdasarkan kolom country secara menaik tanpa std::sort.",
  },
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

class EngineBridge {
  constructor(exePath, csvPath) {
    this.exePath = exePath;
    this.csvPath = csvPath;
    this.proc = null;
    this.rl = null;
    this.pending = [];
    this.tailPromise = Promise.resolve();
    this.shuttingDown = false;
    this.restartCount = 0;
  }

  ensureStarted() {
    if (this.proc && !this.proc.killed && this.proc.exitCode === null) {
      return;
    }
    if (!fs.existsSync(this.exePath)) {
      throw new Error(`Engine binary not found at ${this.exePath}`);
    }
    if (!fs.existsSync(this.csvPath)) {
      throw new Error(`Dataset CSV not found at ${this.csvPath}`);
    }

    const child = spawn(this.exePath, ["--csv", this.csvPath], {
      cwd: ROOT,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    const rl = readline.createInterface({
      input: child.stdout,
      crlfDelay: Infinity,
    });

    rl.on("line", (line) => {
      const next = this.pending.shift();
      if (!next) return;
      try {
        const parsed = JSON.parse(line);
        next.resolve(parsed);
      } catch (err) {
        next.reject(new Error(`Invalid JSON from engine: ${err.message}`));
      }
    });

    child.stderr.on("data", (chunk) => {
      const msg = chunk.toString().trim();
      if (msg) {
        console.error(`[hotel_engine stderr] ${msg}`);
      }
    });

    child.on("close", (code) => {
      while (this.pending.length > 0) {
        const waiter = this.pending.shift();
        waiter.reject(
          new Error(`hotel_engine.exe exited unexpectedly with code ${code}`)
        );
      }
      this.proc = null;
      this.rl = null;
      if (!this.shuttingDown && this.restartCount < 2) {
        this.restartCount += 1;
        console.warn(
          `[hotel_engine] Exited (${code}); auto-restarting attempt ${this.restartCount}...`
        );
        try {
          this.ensureStarted();
        } catch (err) {
          console.error(`[hotel_engine] Restart failed: ${err.message}`);
        }
      }
    });

    this.proc = child;
    this.rl = rl;
  }

  sendCommand(cmdLine) {
    const task = this.tailPromise.then(() => {
      this.ensureStarted();
      return new Promise((resolve, reject) => {
        if (!this.proc || !this.proc.stdin.writable) {
          reject(new Error("Engine stdin is not writable"));
          return;
        }
        this.pending.push({ resolve, reject });
        this.proc.stdin.write(`${cmdLine}\n`, "utf8", (err) => {
          if (err) {
            const idx = this.pending.findIndex((p) => p.resolve === resolve);
            if (idx !== -1) {
              this.pending.splice(idx, 1);
            }
            reject(err);
          }
        });
      });
    });
    this.tailPromise = task.catch(() => undefined);
    return task;
  }

  async shutdown() {
    this.shuttingDown = true;
    const child = this.proc;
    if (!child || child.exitCode !== null) {
      return;
    }
    try {
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          try {
            child.kill();
          } catch {
            // ignore
          }
          resolve();
        }, 1200);

        child.once("close", () => {
          clearTimeout(timer);
          resolve();
        });

        if (child.stdin.writable) {
          this.pending.push({ resolve: () => {}, reject: () => {} });
          child.stdin.write("QUIT\n", "utf8");
        }
      });
    } finally {
      if (this.rl) {
        this.rl.close();
      }
      this.proc = null;
    }
  }
}

const bridge = new EngineBridge(ENGINE_EXE, CSV_PATH);

let cachedInfo = null;
const benchmarkCache = new Map();

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error(`Invalid JSON body: ${err.message}`));
      }
    });
    req.on("error", reject);
  });
}

function sanitizeCountry(raw) {
  const cleaned = String(raw || "BWA")
    .toUpperCase()
    .replace(/[|\r\n]/g, "")
    .trim();
  return cleaned || "BWA";
}

function clampN(raw) {
  const parsed = Number.parseInt(String(raw || "1000"), 10);
  if (!Number.isFinite(parsed)) return 1000;
  return Math.max(1, Math.min(parsed, MAX_N_ALLOWED));
}

function parseCustomSizes(raw) {
  if (!raw) return null;
  const nums = String(raw)
    .split(",")
    .map((part) => Number.parseInt(part.trim(), 10))
    .filter((v) => Number.isFinite(v) && v >= 1)
    .map((v) => Math.max(1, Math.min(v, MAX_N_ALLOWED)));
  if (nums.length === 0) return [];
  const uniqueSorted = Array.from(new Set(nums)).sort((a, b) => a - b);
  return uniqueSorted.slice(0, 15);
}

function sanitizeMode(raw) {
  const m = String(raw || "both").toLowerCase();
  if (m === "linear" || m === "binary" || m === "both") {
    return m;
  }
  return "both";
}

async function handleApi(req, res, urlObj) {
  const { pathname, searchParams } = urlObj;

  if (req.method === "GET" && pathname === "/api/info") {
    if (!cachedInfo) {
      const data = await bridge.sendCommand("INFO");
      if (!data.ok) {
        sendJson(res, 500, data);
        return;
      }
      cachedInfo = data;
    }
    sendJson(res, 200, cachedInfo);
    return;
  }

  if (req.method === "GET" && pathname === "/api/search") {
    const country = sanitizeCountry(searchParams.get("country"));
    const n = clampN(searchParams.get("n"));
    const mode = sanitizeMode(searchParams.get("mode"));
    const data = await bridge.sendCommand(`SEARCH|${country}|${n}|${mode}`);
    sendJson(res, data.ok ? 200 : 500, data);
    return;
  }

  if (req.method === "GET" && pathname === "/api/benchmark") {
    const rawSizes = searchParams.get("sizes");
    if (rawSizes !== null) {
      const sizes = parseCustomSizes(rawSizes);
      if (!sizes || sizes.length === 0) {
        sendJson(res, 400, {
          ok: false,
          error: "Parameter sizes harus berisi minimal satu bilangan bulat valid (1–500.000).",
        });
        return;
      }
      const cacheKey = `custom:${sizes.join(",")}`;
      if (benchmarkCache.has(cacheKey)) {
        sendJson(res, 200, benchmarkCache.get(cacheKey));
        return;
      }
      const data = await bridge.sendCommand(`BENCHMARK_CUSTOM|${sizes.join(",")}`);
      if (data.ok) {
        if (benchmarkCache.size >= MAX_CUSTOM_BENCH_CACHE) {
          for (const k of benchmarkCache.keys()) {
            if (k.startsWith("custom:")) {
              benchmarkCache.delete(k);
              break;
            }
          }
        }
        benchmarkCache.set(cacheKey, data);
      }
      sendJson(res, data.ok ? 200 : 500, data);
      return;
    }

    const rawPreset = String(searchParams.get("preset") || "soal45");
    const preset = rawPreset === "full" ? "full" : "soal45";
    if (benchmarkCache.has(preset)) {
      sendJson(res, 200, benchmarkCache.get(preset));
      return;
    }
    const data = await bridge.sendCommand(`BENCHMARK|${preset}`);
    if (data.ok) {
      benchmarkCache.set(preset, data);
    }
    sendJson(res, data.ok ? 200 : 500, data);
    return;
  }

  if (req.method === "GET" && pathname === "/api/core-files") {
    const files = await Promise.all(
      CORE_FILES_META.map(async (meta) => {
        const filePath = path.join(CORE_DIR, meta.name);
        const content = await fsp.readFile(filePath, "utf8");
        const lineCount = content.replace(/\r\n/g, "\n").split("\n").length;
        return {
          name: meta.name,
          title: meta.title,
          description: meta.description,
          content,
          lineCount,
        };
      })
    );
    sendJson(res, 200, { ok: true, files });
    return;
  }

  if (req.method === "POST" && pathname === "/api/save-chart") {
    const body = await readJsonBody(req);
    const filename = String(body?.filename || "");
    const dataUrl = String(body?.dataUrl || "");
    if (!ALLOWED_CHARTS.has(filename)) {
      sendJson(res, 400, {
        ok: false,
        error: `Filename chart tidak diizinkan: ${filename}`,
      });
      return;
    }
    const prefix = "data:image/png;base64,";
    if (!dataUrl.startsWith(prefix)) {
      sendJson(res, 400, {
        ok: false,
        error: "DataUrl harus berformat PNG base64",
      });
      return;
    }
    const base64Data = dataUrl.slice(prefix.length);
    const buf = Buffer.from(base64Data, "base64");
    await fsp.mkdir(SCREENSHOTS_DIR, { recursive: true });
    const targetPath = path.join(SCREENSHOTS_DIR, filename);
    await fsp.writeFile(targetPath, buf);
    sendJson(res, 200, {
      ok: true,
      filename,
      bytes: buf.length,
      path: `screenshots/${filename}`,
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: `Endpoint tidak ditemukan: ${pathname}` });
}

async function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(
      "Build web/dist belum tersedia. Jalankan `npm run build` di folder web/ atau gunakan Vite dev server."
    );
    return;
  }

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(
    DIST_DIR,
    safePath === "/" || safePath === "\\" ? "index.html" : safePath
  );

  let stat = null;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    stat = null;
  }

  if (!stat || stat.isDirectory()) {
    filePath = path.join(DIST_DIR, "index.html");
    try {
      stat = await fsp.stat(filePath);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("index.html not found");
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || "application/octet-stream";
  const content = await fsp.readFile(filePath);
  res.writeHead(200, {
    "Content-Type": mime,
    "Content-Length": content.length,
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
  });
  res.end(content);
}

const server = http.createServer(async (req, res) => {
  try {
    const hostHeader = req.headers.host || `${HOST}:${PORT}`;
    const urlObj = new URL(req.url || "/", `http://${hostHeader}`);
    if (urlObj.pathname.startsWith("/api/")) {
      await handleApi(req, res, urlObj);
    } else {
      await serveStatic(req, res, urlObj.pathname);
    }
  } catch (err) {
    console.error("[server error]", err);
    if (!res.headersSent) {
      sendJson(res, 500, { ok: false, error: err.message });
    } else {
      res.end();
    }
  }
});

let shuttingDown = false;
async function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] Menerima ${signal}, menutup engine C++...`);
  server.close(() => {
    bridge
      .shutdown()
      .catch(() => undefined)
      .finally(() => process.exit(0));
  });
  setTimeout(() => {
    bridge
      .shutdown()
      .catch(() => undefined)
      .finally(() => process.exit(0));
  }, 1500);
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("exit", () => {
  if (bridge.proc && bridge.proc.exitCode === null) {
    try {
      bridge.proc.kill();
    } catch {
      // ignore
    }
  }
});

server.listen(PORT, HOST, () => {
  try {
    bridge.ensureStarted();
    console.log(`Grand Search Desk ready at http://localhost:${PORT}`);
  } catch (err) {
    console.error(`[server] Warning: engine start deferred: ${err.message}`);
    console.log(`Grand Search Desk ready at http://localhost:${PORT}`);
  }
});
