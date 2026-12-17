$ErrorActionPreference = "Stop"

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

# 1. Ekstrak dataset asli jika belum ada
$CsvPath = Join-Path $Root "data\hotel_bookings.csv"
$ZipPath = Join-Path $Root "hotel_bookings.csv.zip"
if (-not (Test-Path $CsvPath)) {
    if (-not (Test-Path $ZipPath)) {
        throw "Dataset hotel_bookings.csv.zip tidak ditemukan!"
    }
    Write-Host "[1/4] Mengekstrak dataset hotel_bookings.csv..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Force -Path (Join-Path $Root "data") | Out-Null
    Expand-Archive -Path $ZipPath -DestinationPath (Join-Path $Root "data") -Force
} else {
    Write-Host "[1/4] Dataset hotel_bookings.csv sudah tersedia." -ForegroundColor DarkGray
}

# 2. Kompilasi engine C++ jika belum ada atau ada perubahan kode
$BuildDir = Join-Path $Root "build"
New-Item -ItemType Directory -Force -Path $BuildDir | Out-Null
$EngineExe = Join-Path $BuildDir "hotel_engine.exe"
$CppSources = @(
    "src\engine\PembacaCSV.cpp",
    "src\engine\PerekamAnimasi.cpp",
    "src\engine\main_engine.cpp"
)

$NeedsCppBuild = -not (Test-Path $EngineExe)
if (-not $NeedsCppBuild) {
    $ExeTime = (Get-Item $EngineExe).LastWriteTime
    $CppFiles = Get-ChildItem -Path (Join-Path $Root "src") -Recurse -Include *.cpp,*.h
    foreach ($f in $CppFiles) {
        if ($f.LastWriteTime -gt $ExeTime) {
            $NeedsCppBuild = $true
            break
        }
    }
}

if ($NeedsCppBuild) {
    Write-Host "[2/4] Mengompilasi engine C++ (g++)..." -ForegroundColor Cyan
    & g++ -std=c++17 -O2 -fno-optimize-sibling-calls -static -Wall -Wextra @CppSources -o $EngineExe
    if ($LASTEXITCODE -ne 0) {
        throw "Kompilasi engine C++ gagal!"
    }
} else {
    Write-Host "[2/4] Binary hotel_engine.exe sudah mutakhir." -ForegroundColor DarkGray
}

# 3. Pastikan dependensi dan bundle web (React 19 + Liquid Glass UI) mutakhir
$WebDir = Join-Path $Root "web"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js tidak ditemukan! Pasang Node.js 20+ terlebih dahulu."
}

if (-not (Test-Path (Join-Path $WebDir "node_modules"))) {
    Write-Host "[3/4] Memasang dependensi web (npm install)..." -ForegroundColor Cyan
    Push-Location $WebDir
    try {
        & npm install
        if ($LASTEXITCODE -ne 0) {
            throw "npm install gagal!"
        }
    } finally {
        Pop-Location
    }
}

$DistIndex = Join-Path $WebDir "dist\index.html"
$NeedsWebBuild = -not (Test-Path $DistIndex)
if (-not $NeedsWebBuild) {
    $DistTime = (Get-Item $DistIndex).LastWriteTime
    $WebSources = Get-ChildItem -Path (Join-Path $WebDir "src") -Recurse -File
    $WebSources += Get-Item (Join-Path $WebDir "index.html"), (Join-Path $WebDir "package.json")
    foreach ($wf in $WebSources) {
        if ($wf.LastWriteTime -gt $DistTime) {
            $NeedsWebBuild = $true
            break
        }
    }
}

if ($NeedsWebBuild) {
    Write-Host "[3/4] Membangun antarmuka Web Liquid Glass..." -ForegroundColor Cyan
    Push-Location $WebDir
    try {
        & npm run build
        if ($LASTEXITCODE -ne 0) {
            throw "Build antarmuka web gagal!"
        }
    } finally {
        Pop-Location
    }
} else {
    Write-Host "[3/4] Bundle web\dist sudah mutakhir." -ForegroundColor DarkGray
}

# 4. Jalankan server bridge Node <-> C++ dan buka browser
$Url = "http://localhost:3000"
Write-Host "[4/4] Menjalankan Grand Search Desk di $Url (Tekan Ctrl+C untuk berhenti)..." -ForegroundColor Green
Start-Job -ScriptBlock {
    param($TargetUrl)
    Start-Sleep -Milliseconds 1200
    Start-Process $TargetUrl
} -ArgumentList $Url | Out-Null

& node (Join-Path $WebDir "server.mjs")
