# Extract associated icons for given file paths as PNG data URLs (JSON array on stdout).
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
$paths = @()
if ($null -ne $__p -and $null -ne $__p.paths) {
  foreach ($x in @($__p.paths)) { $paths += [string]$x }
}
$out = @()
try { Add-Type -AssemblyName System.Drawing } catch {}
foreach ($p in $paths) {
  $dataUrl = ''
  try {
    if ($p -and (Test-Path -LiteralPath $p -PathType Leaf)) {
      $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($p)
      if ($null -ne $ico) {
        $bmp = $ico.ToBitmap()
        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $dataUrl = 'data:image/png;base64,' + [Convert]::ToBase64String($ms.ToArray())
        $ms.Dispose()
        $bmp.Dispose()
        $ico.Dispose()
      }
    }
  } catch {
    $dataUrl = ''
  }
  $out += [pscustomobject]@{ path = $p; dataUrl = $dataUrl }
}
$json = ConvertTo-Json -InputObject @($out) -Compress -Depth 4
if ($null -eq $json -or $json -eq '') { $json = '[]' }
[Console]::Out.Write($json)
