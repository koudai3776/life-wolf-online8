# 🐺 LIFE WOLF / 人狼ONLINE のサーバーを裏で起動して、ブラウザで開く
. (Join-Path $PSScriptRoot 'common.ps1')

# もう動いているとき
#  ・サーバーのファイルが起動後に更新されていたら（bundleを取り込んだあと）→ 止めて起動しなおす
#  ・そうでなければ → ブラウザを開くだけ
if (Test-Server) {
  [System.Net.WebRequest]::DefaultWebProxy = New-Object System.Net.WebProxy
  $started = $null
  try { $started = (Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/status" -TimeoutSec 3).startedAt } catch {}
  $newest = Get-ChildItem (Join-Path $Root 'server') -Filter *.js | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
  $newestMs = ([DateTimeOffset]$newest.LastWriteTimeUtc).ToUnixTimeMilliseconds()
  if ($started -and $newestMs -le [int64]$started) { Start-Process $Url; exit 0 }

  try { Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:$Port/api/shutdown" -TimeoutSec 3 | Out-Null } catch {}
  for ($i = 0; $i -lt 12 -and (Test-Server); $i++) { Start-Sleep -Milliseconds 250 }
  if (Test-Server) {   # 古いサーバーなどで止まらなかったら、3000番を使っているプログラムを止める
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
      Select-Object -ExpandProperty OwningProcess -Unique |
      ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 500
  }
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Show-Msg "Node.js が見つかりませんでした。`nNode.js をインストールしてから、もう一度起動してください。" 'Error'; exit 1
}
if (-not (Test-Path (Join-Path $Root 'node_modules'))) {
  Show-Msg "最初に一度だけ、このフォルダでコマンドプロンプトを開いて`n  npm install`nを実行してください。" 'Warning'; exit 1
}

$logDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$out = Join-Path $logDir 'server.log'
$err = Join-Path $logDir 'server-error.log'

$p = Start-Process -FilePath $node.Source -ArgumentList 'server/server.js' -WorkingDirectory $Root `
       -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err -PassThru

# 起動を待ってからブラウザを開く（最大15秒）
for ($i = 0; $i -lt 60; $i++) {
  Start-Sleep -Milliseconds 250
  if (Test-Server) { Start-Process $Url; exit 0 }
  if ($p.HasExited) { break }
}

$tail = ''
if (Test-Path $err) { $tail = (Get-Content $err -Tail 8 -Encoding UTF8) -join "`n" }
Show-Msg "サーバーを起動できませんでした。`n`n$tail`n`n（くわしくは logs フォルダを見てください）" 'Error'
exit 1
