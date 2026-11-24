# Tiny static file server for Leonida Tracker (no Node or Python, no admin rights needed).
#   powershell -ExecutionPolicy Bypass -File tools\serve.ps1          -> this PC only, http://localhost:8080
#   powershell -ExecutionPolicy Bypass -File tools\serve.ps1 -Lan     -> also reachable from phones on your Wi-Fi
# It only serves files from this folder, read-only.
param([int]$Port = 8080, [switch]$Lan)

$root = (Resolve-Path (Split-Path -Parent $PSScriptRoot)).Path.TrimEnd('\') + '\'
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
            '.json'='application/json'; '.png'='image/png'; '.svg'='image/svg+xml'; '.webp'='image/webp'; '.ico'='image/x-icon';
            '.md'='text/plain; charset=utf-8' }

function Get-LanIPs {
  try {
    Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
      Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.InterfaceAlias -notmatch 'vEthernet|Loopback|VirtualBox|VMware|WSL' } |
      Select-Object -ExpandProperty IPAddress
  } catch {
    [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
      Where-Object { $_.AddressFamily -eq 'InterNetwork' -and $_.ToString() -notmatch '^(127\.|169\.254\.)' } |
      ForEach-Object { $_.ToString() }
  }
}

$lanUrls = @()
if ($Lan) { $lanUrls = @(Get-LanIPs | ForEach-Object { "http://${_}:$Port/" }) }
$lanJson = [System.Text.Encoding]::UTF8.GetBytes((@{ lan = [bool]$Lan; urls = $lanUrls } | ConvertTo-Json -Compress))

$addr = if ($Lan) { [System.Net.IPAddress]::Any } else { [System.Net.IPAddress]::Loopback }
$listener = New-Object System.Net.Sockets.TcpListener($addr, $Port)
$listener.Start()

Write-Host ""
Write-Host "  Leonida Tracker is running." -ForegroundColor Magenta
Write-Host "  On this PC:   http://localhost:$Port/"
if ($Lan) {
  if ($lanUrls.Count) { foreach ($u in $lanUrls) { Write-Host "  On your phone: $u" -ForegroundColor Green } }
  else { Write-Host "  Couldn't find this PC's Wi-Fi address (are you connected?)" -ForegroundColor Yellow }
  Write-Host "  (Phone must be on the same Wi-Fi. If Windows asks about the firewall, allow Private networks only.)"
}
Write-Host "  Close this window to stop."
Write-Host ""

function Send-Response($stream, [int]$code, [string]$status, [string]$type, [byte[]]$body, [bool]$head) {
  $hdr = "HTTP/1.1 $code $status`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $h = [System.Text.Encoding]::ASCII.GetBytes($hdr)
  $stream.Write($h, 0, $h.Length)
  if (-not $head -and $body.Length) { $stream.Write($body, 0, $body.Length) }
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 5000
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
      $line = $reader.ReadLine()
      while ($true) { $h = $reader.ReadLine(); if ($null -eq $h -or $h -eq '') { break } }
      if (-not $line) { continue }
      $parts = $line.Split(' ')
      $method = $parts[0]; $target = if ($parts.Length -gt 1) { $parts[1] } else { '/' }
      $head = $method -eq 'HEAD'
      if ($method -ne 'GET' -and -not $head) { Send-Response $stream 405 'Method Not Allowed' 'text/plain' @() $false; continue }
      $rel = [Uri]::UnescapeDataString(($target -split '\?')[0]).TrimStart('/')
      if ($rel -eq 'lan-info.json') { Send-Response $stream 200 'OK' 'application/json' $lanJson $head; continue }
      if ($rel -eq '') { $rel = 'index.html' }
      $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
      if (-not $path.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or $rel -match '(^|[\\/])\.' -or -not (Test-Path -LiteralPath $path -PathType Leaf)) {
        Send-Response $stream 404 'Not Found' 'text/plain' ([System.Text.Encoding]::ASCII.GetBytes('Not found')) $head; continue
      }
      $ext = [IO.Path]::GetExtension($path).ToLower()
      $type = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
      Send-Response $stream 200 'OK' $type ([IO.File]::ReadAllBytes($path)) $head
    } catch {
      # ignore broken connections
    } finally {
      $client.Close()
    }
  }
} finally { $listener.Stop() }
