import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const CSV_PATH = path.join(ROOT, "data", "hotel_bookings.csv");
const CORE_DIR = path.join(ROOT, "src", "inti_algoritma");
const OUT_DATA_DIR = path.join(ROOT, "web", "public", "data");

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

async function main() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(
      `Dataset tidak ditemukan di ${CSV_PATH}. Ekstrak hotel_bookings.csv.zip terlebih dahulu.`
    );
  }

  await fsp.mkdir(OUT_DATA_DIR, { recursive: true });

  const csvRaw = await fsp.readFile(CSV_PATH, "utf8");
  const lines = csvRaw.split(/\r?\n/);
  const outRows = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = line.split(",");
    const clean = (val) => String(val ?? "").replace(/[\t\r\n]/g, " ");
    const hotel = clean(cols[0]);
    const year = clean(cols[3] || "0");
    const month = clean(cols[4]);
    const country = clean(cols[13]);
    const adr = clean(cols[27]);
    const status = clean(cols[30]);
    outRows.push(`${hotel}\t${year}\t${month}\t${country}\t${adr}\t${status}`);
  }

  const tsvPath = path.join(OUT_DATA_DIR, "hotel_compact.tsv");
  await fsp.writeFile(tsvPath, `${outRows.join("\n")}\n`, "utf8");

  const files = await Promise.all(
    CORE_FILES_META.map(async (meta) => {
      const content = await fsp.readFile(path.join(CORE_DIR, meta.name), "utf8");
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

  const corePath = path.join(OUT_DATA_DIR, "core_files.json");
  await fsp.writeFile(corePath, JSON.stringify({ ok: true, files }), "utf8");

  console.log(
    `[prepare_static_assets] TSV rows=${outRows.length} (${Math.round(
      Buffer.byteLength(outRows.join("\n")) / 1024
    )} KB), coreFiles=${files.length}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
