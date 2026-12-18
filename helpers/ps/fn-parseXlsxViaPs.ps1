# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($__p.filePath)
try {
  $ss = @()
  $ssEntry = $zip.GetEntry('xl/sharedStrings.xml')
  if ($ssEntry) {
    $sr = New-Object System.IO.StreamReader($ssEntry.Open(), [System.Text.Encoding]::UTF8)
    [xml]$ssXml = $sr.ReadToEnd(); $sr.Close()
    foreach ($si in $ssXml.sst.si) {
      if ($si.t) { $ss += [string]$si.t }
      elseif ($si.r) { $ss += (($si.r | ForEach-Object { [string]$_.t }) -join '') }
      else { $ss += '' }
    }
  }
  $sheetNames = @()
  $wbEntry = $zip.GetEntry('xl/workbook.xml')
  if ($wbEntry) {
    $wbSr = New-Object System.IO.StreamReader($wbEntry.Open(), [System.Text.Encoding]::UTF8)
    [xml]$wbXml = $wbSr.ReadToEnd(); $wbSr.Close()
    foreach ($sh in $wbXml.workbook.sheets.sheet) {
      $sheetNames += [string]$sh.name
    }
  }
  $sheetEntries = @($zip.Entries | Where-Object { $_.FullName -match '^xl/worksheets/sheet\d+\.xml$' } | Sort-Object { [int]([regex]::Match($_.FullName, 'sheet(\d+)').Groups[1].Value) })
  $outSheets = @()
  for ($siIdx = 0; $siIdx -lt $sheetEntries.Count; $siIdx++) {
    $se = $sheetEntries[$siIdx]
    $sName = if ($siIdx -lt $sheetNames.Count -and $sheetNames[$siIdx]) { $sheetNames[$siIdx] } else { "Sheet$($siIdx + 1)" }
    $sr2 = New-Object System.IO.StreamReader($se.Open(), [System.Text.Encoding]::UTF8)
    [xml]$shXml = $sr2.ReadToEnd(); $sr2.Close()
    $rows = @()
    foreach ($row in $shXml.worksheet.sheetData.row) {
      $cells = @()
      foreach ($c in $row.c) {
        $val = ''
        if ($c.t -eq 's' -and $c.v -ne $null) {
          $idx = [int]$c.v
          if ($idx -ge 0 -and $idx -lt $ss.Count) { $val = $ss[$idx] }
        } elseif ($c.t -eq 'inlineStr' -and $c.is.t) {
          $val = [string]$c.is.t
        } elseif ($c.v -ne $null) {
          $val = [string]$c.v
        }
        $cells += $val.Trim()
      }
      if (($cells -join '').Trim()) { $rows += ,$cells }
    }
    if ($rows.Count -gt 0) {
      $outSheets += @{ name = $sName; rows = $rows }
    }
  }
  ConvertTo-Json -InputObject $outSheets -Depth 5 -Compress
} finally {
  $zip.Dispose()
}