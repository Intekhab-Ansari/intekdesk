# IntekDesk All-in-One Desktop Launcher
# Starts the local Relay Server, Windows Host (--allow-input), and opens IntekDesk in native App-Window mode.

$ErrorActionPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$serverExe = Join-Path $root "target\release\intekdesk-server.exe"
$hostExe   = Join-Path $root "target\release\intekdesk-host.exe"
$desktopDir = Join-Path $root "desktop"

if (Test-Path $serverExe) {
    if (-not (Get-Process -Name "intekdesk-server" -ErrorAction SilentlyContinue)) {
        $env:INTEKDESK_BIND = "0.0.0.0:21116"
        $env:INTEKDESK_WS_BIND = "0.0.0.0:21117"
        Start-Process -FilePath $serverExe -WindowStyle Hidden
        Start-Sleep -Milliseconds 600
    }
}

# Forward USB-connected Android phone port 21116 to PC relay if adb is available
if (Get-Command "adb" -ErrorAction SilentlyContinue) {
    Start-Process -FilePath "adb" -ArgumentList "reverse","tcp:21116","tcp:21116" -WindowStyle Hidden
}

if (Test-Path $hostExe) {
    if (-not (Get-Process -Name "intekdesk-host" -ErrorAction SilentlyContinue)) {
        $env:INTEKDESK_SERVER = "127.0.0.1:21116"
        Start-Process -FilePath $hostExe -ArgumentList "--allow-input" -WindowStyle Hidden
    }
}

# Start Vite preview/dev server for Desktop UI if port 5173 is not listening
$listening = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
    Start-Process -FilePath "node" -ArgumentList "node_modules/vite/bin/vite.js","--host","127.0.0.1","--port","5173","--strictPort" -WorkingDirectory $desktopDir -WindowStyle Hidden
    Start-Sleep -Seconds 2
}

$url = "http://127.0.0.1:5173/"
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"

if (Test-Path $chrome) {
    Start-Process -FilePath $chrome -ArgumentList "--app=$url"
} elseif (Test-Path $edge) {
    Start-Process -FilePath $edge -ArgumentList "--app=$url"
} else {
    Start-Process $url
}
