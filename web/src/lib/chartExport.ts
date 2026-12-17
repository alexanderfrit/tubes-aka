import { formatNumber, saveChartPng } from "./api";
import type { BenchmarkResponse, BenchmarkRow, CaseMetric } from "./types";

const LINEAR_COLOR = "#e1485b";
const BINARY_COLOR = "#0d9488";
const SORT_MARKER_COLOR = "#d97706";
const INK = "#0f172a";
const MUTED = "#475569";
const GRID = "#e2e8f0";

function niceTimeUnit(maxNs: number): { scale: number; unit: string } {
  if (maxNs >= 1_000_000) return { scale: 1_000_000, unit: "ms" };
  if (maxNs >= 1_000) return { scale: 1_000, unit: "µs" };
  return { scale: 1, unit: "ns" };
}

function formatCompactN(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1).replace(".", ",")}k`;
  }
  return formatNumber(n);
}

function drawPanelGridAndAxes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  xLabels: string[],
  yMax: number,
  yUnitLabel: string,
  title: string
): { plotX: number; plotY: number; plotW: number; plotH: number } {
  const padL = 62;
  const padR = 20;
  const padT = 56;
  const padB = 42;
  const plotX = x + padL;
  const plotY = y + padT;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = "600 15px 'Geist', 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(title, x + 16, y + 25);

  const safeYMax = yMax > 0 ? yMax * 1.15 : 1;
  ctx.font = "400 11px 'Geist Mono', monospace";
  for (let i = 0; i <= 4; i++) {
    const ratio = i / 4;
    const gy = plotY + plotH - ratio * plotH;
    ctx.strokeStyle = i === 0 ? "#94a3b8" : GRID;
    ctx.lineWidth = i === 0 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();

    const val = safeYMax * ratio;
    const label =
      val >= 100
        ? Math.round(val).toString()
        : val >= 10
        ? val.toFixed(1)
        : val.toFixed(2);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "right";
    ctx.fillText(label, plotX - 8, gy + 4);
  }

  ctx.fillStyle = MUTED;
  ctx.textAlign = "left";
  ctx.fillText(yUnitLabel, plotX + 2, plotY - 8);

  const count = xLabels.length;
  xLabels.forEach((lbl, idx) => {
    const px =
      count === 1 ? plotX + plotW / 2 : plotX + (idx / (count - 1)) * plotW;
    ctx.strokeStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(px, plotY);
    ctx.lineTo(px, plotY + plotH);
    ctx.stroke();

    ctx.fillStyle = MUTED;
    ctx.font = count > 8 ? "400 9.5px 'Geist Mono', monospace" : "400 11px 'Geist Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(lbl, px, plotY + plotH + 18);
  });

  return { plotX, plotY, plotW, plotH };
}

function drawSeries(
  ctx: CanvasRenderingContext2D,
  plot: { plotX: number; plotY: number; plotW: number; plotH: number },
  values: number[],
  yMax: number,
  color: string,
  dashed = false
): void {
  const safeMax = yMax > 0 ? yMax * 1.15 : 1;
  const count = values.length;
  const pts = values.map((v, idx) => {
    const px =
      count === 1
        ? plot.plotX + plot.plotW / 2
        : plot.plotX + (idx / (count - 1)) * plot.plotW;
    const py = plot.plotY + plot.plotH - (v / safeMax) * plot.plotH;
    return { px, py, v };
  });

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.setLineDash(dashed ? [6, 4] : []);
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.px, pt.py);
    else ctx.lineTo(pt.px, pt.py);
  });
  ctx.stroke();
  ctx.restore();

  pts.forEach((pt) => {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

function renderBenchmarkGridCanvas(
  bench: BenchmarkResponse,
  mainTitle: string,
  subtitle: string
): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak tersedia");

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = INK;
  ctx.font = "700 26px 'Geist', 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(mainTitle, 40, 48);

  ctx.fillStyle = MUTED;
  ctx.font = "400 15px 'Geist', 'Segoe UI', sans-serif";
  ctx.fillText(subtitle, 40, 74);

  // Legend
  ctx.fillStyle = LINEAR_COLOR;
  ctx.fillRect(1180, 38, 18, 5);
  ctx.fillStyle = INK;
  ctx.font = "600 14px 'Geist', sans-serif";
  ctx.fillText("Linear Search (Iteratif)", 1206, 45);

  ctx.fillStyle = BINARY_COLOR;
  ctx.fillRect(1390, 38, 18, 5);
  ctx.fillStyle = INK;
  ctx.fillText("Binary Search (Rekursif)", 1416, 45);

  const rows = bench.rows;
  const xLabels = rows.map((r) => formatCompactN(r.n));

  const cases: { key: keyof Pick<BenchmarkRow, "best" | "average" | "worst">; label: string }[] = [
    { key: "best", label: "Best Case O(1)" },
    { key: "average", label: "Average Case" },
    { key: "worst", label: "Worst Case (Target 'ZZZ')" },
  ];

  const colW = 492;
  const rowH = 415;
  const gapX = 22;
  const gapY = 24;
  const startX = 40;
  const startY = 102;

  // Row 1: Waktu eksekusi
  cases.forEach((c, idx) => {
    const px = startX + idx * (colW + gapX);
    const py = startY;
    const linNs = rows.map((r) => (r[c.key] as CaseMetric).lin_ns);
    const binNs = rows.map((r) => (r[c.key] as CaseMetric).bin_ns);
    const maxNs = Math.max(...linNs, ...binNs, 1);
    const { scale, unit } = niceTimeUnit(maxNs);
    const linScaled = linNs.map((v) => v / scale);
    const binScaled = binNs.map((v) => v / scale);
    const yMax = Math.max(...linScaled, ...binScaled, 0.01);

    const plot = drawPanelGridAndAxes(
      ctx,
      px,
      py,
      colW,
      rowH,
      xLabels,
      yMax,
      unit,
      `Waktu — ${c.label}`
    );
    drawSeries(ctx, plot, linScaled, yMax, LINEAR_COLOR);
    drawSeries(ctx, plot, binScaled, yMax, BINARY_COLOR);
  });

  // Row 2: Jumlah langkah perbandingan
  cases.forEach((c, idx) => {
    const px = startX + idx * (colW + gapX);
    const py = startY + rowH + gapY;
    const linSteps = rows.map((r) => (r[c.key] as CaseMetric).lin_steps);
    const binSteps = rows.map((r) => (r[c.key] as CaseMetric).bin_steps);
    const yMax = Math.max(...linSteps, ...binSteps, 1);

    const plot = drawPanelGridAndAxes(
      ctx,
      px,
      py,
      colW,
      rowH,
      xLabels,
      yMax,
      "langkah",
      `Langkah — ${c.label}`
    );
    drawSeries(ctx, plot, linSteps, yMax, LINEAR_COLOR);
    drawSeries(ctx, plot, binSteps, yMax, BINARY_COLOR);
  });

  return canvas.toDataURL("image/png");
}

function renderBreakEvenCanvas(
  fullBench: BenchmarkResponse,
  titleSuffix?: string
): string {
  if (!fullBench.rows.length) {
    throw new Error("Data benchmark kosong");
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak tersedia");

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const last = fullBench.rows[fullBench.rows.length - 1];
  ctx.fillStyle = INK;
  ctx.font = "700 26px 'Geist', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    titleSuffix
      ? `Analisis Titik Impas (Break-Even Point k*) — ${titleSuffix}`
      : "Analisis Titik Impas (Break-Even Point k*) — Mini ADR",
    40,
    48
  );
  ctx.fillStyle = MUTED;
  ctx.font = "400 15px 'Geist', sans-serif";
  ctx.fillText(
    `Memperhitungkan biaya awal MergeSort (${(last.sort_time_ns / 1_000_000).toFixed(2)} ms pada n = ${formatNumber(last.n)}) vs total k kueri pencarian`,
    40,
    74
  );

  // Left Panel: Total cumulative time on full n=119390
  const kStarAvg = Math.max(1, Math.round(last.k_star_avg));
  const maxK = Math.max(2500, Math.ceil((kStarAvg * 2) / 500) * 500);
  const kPoints = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * maxK));
  const linTotalMs = kPoints.map((k) => (k * last.average.lin_ns) / 1_000_000);
  const binTotalMs = kPoints.map(
    (k) => (last.sort_time_ns + k * last.average.bin_ns) / 1_000_000
  );
  const yMax = Math.max(...linTotalMs, ...binTotalMs);

  const leftPlot = drawPanelGridAndAxes(
    ctx,
    40,
    105,
    745,
    745,
    kPoints.map((k) => formatNumber(k)),
    yMax,
    "ms total",
    `Total Waktu Kumulatif k Kueri (n = ${formatNumber(last.n)}, Average Case)`
  );
  drawSeries(ctx, leftPlot, linTotalMs, yMax, LINEAR_COLOR);
  drawSeries(ctx, leftPlot, binTotalMs, yMax, BINARY_COLOR);

  // Mark exact k* intersection
  const ratioX = Math.min(1, kStarAvg / maxK);
  const crossX = leftPlot.plotX + ratioX * leftPlot.plotW;
  const crossMs = (kStarAvg * last.average.lin_ns) / 1_000_000;
  const crossY =
    leftPlot.plotY + leftPlot.plotH - (crossMs / (yMax * 1.15)) * leftPlot.plotH;

  ctx.save();
  ctx.strokeStyle = SORT_MARKER_COLOR;
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(crossX, leftPlot.plotY);
  ctx.lineTo(crossX, leftPlot.plotY + leftPlot.plotH);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = SORT_MARKER_COLOR;
  ctx.beginPath();
  ctx.arc(crossX, crossY, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = INK;
  ctx.font = "600 13px 'Geist Mono', monospace";
  ctx.textAlign = ratioX > 0.65 ? "right" : "left";
  ctx.fillText(
    `k* = ${formatNumber(kStarAvg)} kueri (${crossMs.toFixed(1)} ms)`,
    ratioX > 0.65 ? crossX - 10 : crossX + 10,
    leftPlot.plotY + 20
  );

  // Right Panel: Bar chart of k* across dataset sizes
  const rightX = 815;
  const rightY = 105;
  const rightW = 745;
  const rightH = 745;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(rightX, rightY, rightW, rightH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = "600 15px 'Geist', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Titik Impas k* (Jumlah Kueri Minimum agar Binary Unggul)", rightX + 20, rightY + 28);

  const pX = rightX + 68;
  const pY = rightY + 60;
  const pW = rightW - 92;
  const pH = rightH - 120;

  const kMaxBar = Math.max(
    ...fullBench.rows.map((r) => Math.max(r.k_star_avg, r.k_star_worst, 1))
  ) * 1.15;

  for (let i = 0; i <= 4; i++) {
    const r = i / 4;
    const gy = pY + pH - r * pH;
    ctx.strokeStyle = i === 0 ? "#94a3b8" : GRID;
    ctx.beginPath();
    ctx.moveTo(pX, gy);
    ctx.lineTo(pX + pW, gy);
    ctx.stroke();
    ctx.fillStyle = MUTED;
    ctx.font = "400 11px 'Geist Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(formatNumber(Math.round(kMaxBar * r)), pX - 8, gy + 4);
  }

  const groupW = pW / Math.max(1, fullBench.rows.length);
  fullBench.rows.forEach((row, idx) => {
    const gx = pX + idx * groupW;
    const barW = Math.min(26, groupW * 0.34);

    const hAvg = (Math.max(0, row.k_star_avg) / kMaxBar) * pH;
    ctx.fillStyle = BINARY_COLOR;
    ctx.fillRect(gx + groupW * 0.14, pY + pH - hAvg, barW, hAvg);

    const hWorst = (Math.max(0, row.k_star_worst) / kMaxBar) * pH;
    ctx.fillStyle = SORT_MARKER_COLOR;
    ctx.fillRect(gx + groupW * 0.14 + barW + 4, pY + pH - hWorst, barW, hWorst);

    ctx.fillStyle = MUTED;
    ctx.font =
      fullBench.rows.length > 8
        ? "400 9.5px 'Geist Mono', monospace"
        : "400 11px 'Geist Mono', monospace";
    ctx.textAlign = "center";
    const lbl = formatCompactN(row.n);
    ctx.fillText(lbl, gx + groupW / 2, pY + pH + 20);
  });

  // Legend inside right chart
  ctx.fillStyle = BINARY_COLOR;
  ctx.fillRect(pX + 14, pY + 12, 14, 14);
  ctx.fillStyle = INK;
  ctx.font = "500 13px 'Geist', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("k* Rata-rata (Average Case)", pX + 36, pY + 24);

  ctx.fillStyle = SORT_MARKER_COLOR;
  ctx.fillRect(pX + 250, pY + 12, 14, 14);
  ctx.fillStyle = INK;
  ctx.fillText("k* Terburuk (Worst Case)", pX + 272, pY + 24);

  return canvas.toDataURL("image/png");
}

export async function exportAllChartsToDisk(
  soal45: BenchmarkResponse,
  full: BenchmarkResponse
): Promise<string[]> {
  const specs = [
    {
      filename: "grafik_running_time_100_1000.png",
      dataUrl: renderBenchmarkGridCanvas(
        soal45,
        "Perbandingan Linear Search vs Binary Search (Skala Soal 45: n = 100 – 1.000)",
        "Diukur murni pada pemanggilan StrategiCari::cari() dengan std::chrono::steady_clock (C++)"
      ),
    },
    {
      filename: "grafik_running_time_full_scale.png",
      dataUrl: renderBenchmarkGridCanvas(
        full,
        "Perbandingan Linear Search vs Binary Search (Skala Penuh: n = 100 – 119.390)",
        "Menunjukkan kesesuaian O(n) vs O(log n) pada dataset nyata Hotel Booking Demand"
      ),
    },
    {
      filename: "grafik_breakeven_adr.png",
      dataUrl: renderBreakEvenCanvas(full),
    },
  ];

  const saved: string[] = [];
  for (const spec of specs) {
    await saveChartPng(spec.filename, spec.dataUrl);
    saved.push(spec.filename);
  }
  return saved;
}

export async function exportCustomChartsToDisk(
  customBench: BenchmarkResponse
): Promise<string[]> {
  if (!customBench.rows.length) {
    throw new Error("Belum ada titik uji pada mode Kustom");
  }
  const firstN = formatNumber(customBench.rows[0].n);
  const lastN = formatNumber(customBench.rows[customBench.rows.length - 1].n);
  const rangeText = firstN === lastN ? `n = ${firstN}` : `n = ${firstN} – ${lastN}`;
  const specs = [
    {
      filename: "grafik_running_time_kustom.png",
      dataUrl: renderBenchmarkGridCanvas(
        customBench,
        `Perbandingan Linear Search vs Binary Search (Skala Kustom: ${rangeText})`,
        `Diukur murni pada ${customBench.rows.length} titik uji kustom dengan std::chrono::steady_clock (C++)`
      ),
    },
    {
      filename: "grafik_breakeven_kustom.png",
      dataUrl: renderBreakEvenCanvas(customBench, `Skala Kustom (${rangeText})`),
    },
  ];

  const saved: string[] = [];
  for (const spec of specs) {
    await saveChartPng(spec.filename, spec.dataUrl);
    saved.push(spec.filename);
  }
  return saved;
}
