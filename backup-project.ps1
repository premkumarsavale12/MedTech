$ErrorActionPreference = 'Stop'

$projectRoot = 'D:\Medical_Software'
$backupRoot = 'D:\Medical Backup'
$workingRoot = Join-Path $backupRoot '_working'
$timestamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$archivePath = Join-Path $backupRoot "Medical_Software_$timestamp.zip"
$workingProject = Join-Path $workingRoot 'Medical_Software'
$databaseDump = Join-Path $workingRoot 'MongoDB'
$logPath = Join-Path $backupRoot 'backup.log'

New-Item -ItemType Directory -Force -Path $backupRoot, $workingProject | Out-Null
Remove-Item -LiteralPath $workingProject -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $workingProject | Out-Null

Get-ChildItem -LiteralPath $projectRoot -Force |
    Where-Object { $_.Name -notin @('.git', 'node_modules', 'D:\Medical Backup') } |
    Copy-Item -Destination $workingProject -Recurse -Force

New-Item -ItemType Directory -Force -Path $databaseDump | Out-Null
$mongodump = Get-Command mongodump -ErrorAction SilentlyContinue
$backendEnv = Join-Path $projectRoot 'Medical_Back_end\.env'

if ($mongodump -and (Test-Path -LiteralPath $backendEnv)) {
    $mongoUri = (Get-Content -LiteralPath $backendEnv | Where-Object { $_ -match '^MONGO_URI=' } | Select-Object -First 1) -replace '^MONGO_URI=', ''
    if ($mongoUri) {
        & $mongodump.Source --uri="$mongoUri" --out="$databaseDump" 2>&1 | Out-File -FilePath $logPath -Append
    }
}
else {
    "$(Get-Date -Format s) MongoDB dump skipped: install mongodump and set MONGO_URI in Medical_Back_end\.env." | Out-File -FilePath $logPath -Append
}

Compress-Archive -Path (Join-Path $workingRoot '*') -DestinationPath $archivePath -CompressionLevel Optimal -Force
if (-not (Test-Path -LiteralPath $archivePath)) {
    throw "Backup archive was not created: $archivePath"
}
Remove-Item -LiteralPath $workingRoot -Recurse -Force

# Keep the latest 30 backup archives.
Get-ChildItem -LiteralPath $backupRoot -Filter 'Medical_Software_*.zip' -File |
    Sort-Object LastWriteTime -Descending |
    Select-Object -Skip 30 |
    Remove-Item -Force

"$(Get-Date -Format s) Backup created: $archivePath" | Out-File -FilePath $logPath -Append