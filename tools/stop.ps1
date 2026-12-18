# ⏻ LIFE WOLF / 人狼ONLINE のサーバーを止める
. (Join-Path $PSScriptRoot 'common.ps1')

if (-not (Test-Server)) { Show-Msg 'サーバーは動いていませんでした。'; exit 0 }

# まずはサーバーに「終わって」とお願いする（友達の画面にもお知らせが出る）
try {
  [System.Net.WebRequest]::DefaultWebProxy = New-Object System.Net.WebProxy
  Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:$Port/api/shutdown" -TimeoutSec 3 | Out-Null
} catch {}

for ($i = 0; $i -lt 12 -and (Test-Server); $i++) { Start-Sleep -Milliseconds 250 }

# それでも動いていたら、3000番を使っているプログラムを止める
if (Test-Server) {
  Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique |
    ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 500
}

if (Test-Server) { Show-Msg 'サーバーを止められませんでした。' 'Warning'; exit 1 }
Show-Msg 'サーバーを止めました。おつかれさまでした！'
