# Keeps a dated copy of what the website serves, one folder per build (Torkel, 2026-11-30: keep a dated copy of every
# pushed build). deploy_data.ps1 and deploy_harmonized_changed.ps1 call it after uploading; it can also be run by hand:
#   powershell -ExecutionPolicy Bypass -File archive_version.ps1 -Part harmonized|dictionary [-DryRun]
# - The version is the part's build stamp, written YYYY-MM-DD_HHMM: harmonized from data/harmonized/version.json.gz,
#   dictionary from data/meta.json.gz. The citation on the site names the same build date.
# - The copy goes to gs://survey-data-509608/data/versions/<part>/<version>/ and is made inside the bucket (nothing is
#   uploaded from here). It is made only when the bucket serves exactly the local build (MD5 of every file), and only of
#   the files the build makes (files left on the bucket by older builds stay out). It is then checked file by file.
#   Running it again for the same version copies only what is missing or different.
# - Then a row in versions.csv, and the tag pad-<part>-<version> on the site commit that is live (pushed to GitHub) and,
#   for the harmonized part, on the harmonization project's commit that holds the build's export (local; no remote).
#   An existing tag is never moved.
param(
  [Parameter(Mandatory = $true)][ValidateSet("harmonized", "dictionary")][string]$Part,
  [switch]$DryRun
)
$bucket = "gs://survey-data-509608"
$data = Join-Path $PSScriptRoot "site\data"
$project = Join-Path (Split-Path $PSScriptRoot -Parent) "Survey harmonization"
$env:CLOUDSDK_STORAGE_PROCESS_COUNT = "1"
$env:CLOUDSDK_STORAGE_THREAD_COUNT = "8"
$env:CLOUDSDK_CORE_DISABLE_PROMPTS = "1"

# ---- The local build: its files and its version ----
function Read-GzText([string]$path) {
  $fs = [IO.File]::OpenRead($path)
  try {
    $gz = New-Object IO.Compression.GZipStream($fs, [IO.Compression.CompressionMode]::Decompress)
    (New-Object IO.StreamReader($gz, [Text.Encoding]::UTF8)).ReadToEnd()
  } finally { $fs.Dispose() }
}
if ($Part -eq "harmonized") {
  $root = Join-Path $data "harmonized"
  $live = "data/harmonized"
  $stampFile = Join-Path $root "version.json.gz"
  $files = @(Get-ChildItem $root -Recurse -File)
} else {
  $root = $data
  $live = "data"
  $stampFile = Join-Path $data "meta.json.gz"
  $files = @(Get-ChildItem $data -Recurse -File | Where-Object { -not $_.FullName.StartsWith((Join-Path $data "harmonized") + "\") })
}
if (-not (Test-Path $stampFile)) { throw "No build stamp: $stampFile" }
$m = [regex]::Match((Read-GzText $stampFile), '"built"\s*:\s*"(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})')
if (-not $m.Success) { throw "No build stamp in $stampFile" }
$built = "$($m.Groups[1].Value) $($m.Groups[2].Value):$($m.Groups[3].Value)"
$version = "$($m.Groups[1].Value)_$($m.Groups[2].Value)$($m.Groups[3].Value)"
$dest = "data/versions/$Part/$version"

$md5 = [System.Security.Cryptography.MD5]::Create()
$local = @{}
foreach ($f in $files) {
  $rel = $f.FullName.Substring($root.Length + 1).Replace("\", "/")
  $local[$rel] = [Convert]::ToBase64String($md5.ComputeHash([IO.File]::ReadAllBytes($f.FullName)))
}
$bytes = ($files | Measure-Object -Property Length -Sum).Sum
Write-Host ("{0} {1}: {2} files ({3:N1} MB)" -f $Part, $version, $local.Count, ($bytes / 1MB))

# ---- What the bucket serves, and what the archive already holds ----
function Get-Remote([string[]]$patterns, [string]$prefix, [switch]$MayBeEmpty) {
  $out = @{}
  foreach ($p in $patterns) {
    $lines = gcloud storage objects list "$bucket/$p" --format="csv[no-heading](name,md5_hash)" 2>$null
    if ($LASTEXITCODE -ne 0 -and -not $MayBeEmpty) { throw "gcloud listing of $p failed ($LASTEXITCODE)" }
    foreach ($l in @($lines)) {
      if (-not $l) { continue }
      $q = $l -split ","
      if ($q[0].StartsWith("$prefix/")) { $out[$q[0].Substring($prefix.Length + 1)] = $q[1] }
    }
  }
  $out
}
$livePatterns = if ($Part -eq "harmonized") { @("data/harmonized/**") } else { @("data/q/**", "data/*.json.gz") }
$served = Get-Remote $livePatterns $live
$notServed = @($local.Keys | Where-Object { $served[$_] -ne $local[$_] })
if ($notServed.Count) {
  throw ("The bucket does not serve the local build of {0}: {1} of {2} files differ (first: {3}). Deploy first." -f $Part, $notServed.Count, $local.Count, $notServed[0])
}
$archived = Get-Remote @("$dest/**") $dest -MayBeEmpty
$todo = @($local.Keys | Where-Object { $archived[$_] -ne $local[$_] } | Sort-Object)
Write-Host ("Archive gs://survey-data-509608/{0}/: {1} of {2} files to copy" -f $dest, $todo.Count, $local.Count)
if ($DryRun) { return }

# ---- Copy inside the bucket, folder by folder ----
foreach ($g in ($todo | Group-Object { if ($_.Contains("/")) { $_.Substring(0, $_.LastIndexOf("/")) } else { "" } })) {
  $to = if ($g.Name) { "$bucket/$dest/$($g.Name)/" } else { "$bucket/$dest/" }
  $src = @($g.Group | ForEach-Object { "$bucket/$live/$_" })
  for ($i = 0; $i -lt $src.Count; $i += 150) {
    $batch = $src[$i..([Math]::Min($i + 149, $src.Count - 1))]
    gcloud storage cp @batch $to
    if ($LASTEXITCODE -ne 0) { throw "copy to $to failed ($LASTEXITCODE)" }
  }
}
$archived = Get-Remote @("$dest/**") $dest
$bad = @($local.Keys | Where-Object { $archived[$_] -ne $local[$_] })
if ($bad.Count) { throw ("The archive differs from the build in {0} files (first: {1})" -f $bad.Count, $bad[0]) }
Write-Host ("Archived {0} files of {1} {2}; every MD5 equals the build" -f $local.Count, $Part, $version)

# ---- Tags: the live site commit, and the harmonization commit with the export ----
$tag = "pad-$Part-$version"
# The live site code is what GitHub Pages serves: main on GitHub, whatever this worktree holds locally.
$siteTagged = ""
git -C $PSScriptRoot fetch -q origin main
if ($LASTEXITCODE -ne 0) {
  Write-Warning "Could not read main from GitHub: no site tag."
} else {
  $liveSite = (git -C $PSScriptRoot rev-parse origin/main).Trim()
  git -C $PSScriptRoot rev-parse -q --verify "refs/tags/$tag" | Out-Null
  if ($LASTEXITCODE -ne 0) { git -C $PSScriptRoot tag -a $tag $liveSite -m "PAD $Part, build ${built}: the site code live when this build was archived" }
  git -C $PSScriptRoot push -q origin "refs/tags/$tag"
  if ($LASTEXITCODE -ne 0) { Write-Warning "Pushing the tag $tag failed." }
  $siteTagged = (git -C $PSScriptRoot rev-list -n 1 $tag).Trim()
}
$harmTagged = ""
if ($Part -eq "harmonized" -and (Test-Path (Join-Path $project ".git"))) {
  $dirty = git -C $project status --porcelain -- export/harmonized
  if ($dirty) {
    Write-Warning "export/harmonized has uncommitted changes in the harmonization project: no tag there."
  } else {
    $commit = (git -C $project log -1 --format=%H -- export/harmonized).Trim()
    git -C $project rev-parse -q --verify "refs/tags/$tag" | Out-Null
    if ($LASTEXITCODE -ne 0) { git -C $project tag -a $tag $commit -m "PAD harmonized, build ${built}: the commit that holds this build's export" }
    $harmTagged = (git -C $project rev-list -n 1 $tag).Trim()
  }
}

# ---- versions.csv: one row per part and version ----
$csv = Join-Path $PSScriptRoot "versions.csv"
$header = "part,version,built,archived_at,bucket_path,files,megabytes,site_commit,harmonization_commit,tag"
$rows = @()
if (Test-Path $csv) { $rows = @(Get-Content $csv -Encoding UTF8 | Select-Object -Skip 1 | Where-Object { $_ -and -not $_.StartsWith("$Part,$version,") }) }
$mb = ([Math]::Round($bytes / 1MB, 1)).ToString("0.0", [Globalization.CultureInfo]::InvariantCulture)
$rows += (@($Part, $version, $built, (Get-Date -Format "yyyy-MM-dd HH:mm"), "gs://survey-data-509608/$dest/", $local.Count, $mb,
  $siteTagged, $harmTagged, $tag) -join ",")
$text = (@($header) + ($rows | Sort-Object)) -join "`n"
[IO.File]::WriteAllText($csv, $text + "`n", (New-Object Text.UTF8Encoding($false)))
Write-Host "versions.csv: $Part $version recorded (tag $tag)"
