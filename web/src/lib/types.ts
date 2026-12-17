export interface CountryCount {
  code: string;
  count: number;
}

export interface InfoResponse {
  ok: boolean;
  cmd: string;
  total_rows: number;
  unique_countries: number;
  sort_full_ns: number;
  top_countries: CountryCount[];
  rare_countries: CountryCount[];
  error?: string;
}

export interface Reservasi {
  id_baris: number;
  hotel: string;
  year: number;
  month: string;
  country: string;
  adr: string;
  status: string;
}

export interface SearchResult {
  algorithm: string;
  found: boolean;
  index: number;
  steps: number;
  time_ns: number;
  sample_row: Reservasi | null;
}

export interface FrameWindowItem {
  index: number;
  id_baris: number;
  country: string;
  year: number;
  month: string;
  hotel: string;
}

export interface FrameLinear {
  step: number;
  index: number;
  country: string;
  matched: boolean;
  window: FrameWindowItem[];
}

export interface TraceLinear {
  total_steps: number;
  found: boolean;
  found_index: number;
  frames: FrameLinear[];
}

export type BinaryDecision = "MATCH" | "LEFT" | "RIGHT" | "NOT_FOUND";

export interface FrameBinary {
  step: number;
  depth: number;
  low: number;
  mid: number;
  high: number;
  mid_country: string;
  decision: BinaryDecision;
  id_baris: number;
  hotel: string;
  year: number;
  month: string;
}

export interface TraceBinary {
  total_steps: number;
  found: boolean;
  found_index: number;
  frames: FrameBinary[];
}

export type SearchMode = "both" | "linear" | "binary";

export interface SearchResponse {
  ok: boolean;
  cmd: string;
  target: string;
  n: number;
  bootstrapped?: boolean;
  dataset_rows?: number;
  mode: SearchMode;
  sort_time_ns: number;
  total_matches: number;
  matches: Reservasi[];
  linear: SearchResult | null;
  binary: SearchResult | null;
  linear_trace: TraceLinear;
  binary_trace: TraceBinary;
  error?: string;
}

export interface CaseMetric {
  lin_steps: number;
  lin_ns: number;
  bin_steps: number;
  bin_ns: number;
}

export interface BenchmarkRow {
  n: number;
  bootstrapped?: boolean;
  dataset_rows?: number;
  unique_countries: number;
  sort_time_ns: number;
  best_lin_target: string;
  best_bin_target: string;
  avg_mid_example: string;
  avg_mid_step: number;
  best: CaseMetric;
  average: CaseMetric;
  worst: CaseMetric;
  k_star_avg: number;
  k_star_worst: number;
}

export interface BenchmarkResponse {
  ok: boolean;
  cmd: string;
  preset: "soal45" | "full" | "custom";
  rows: BenchmarkRow[];
  error?: string;
}

export interface CoreFile {
  name: string;
  title: string;
  description: string;
  content: string;
  lineCount: number;
}

export interface CoreFilesResponse {
  ok: boolean;
  files: CoreFile[];
  error?: string;
}

export interface SaveChartResponse {
  ok: boolean;
  filename: string;
  bytes: number;
  path: string;
  error?: string;
}
