# 🐺 LIFE WOLF / 人狼ONLINE のサーバーを裏で起動して、ブラウザで開く
. (Join-Path $PSScriptRoot 'common.ps1')

# もう動いているときは、ブラウザを開くだけ
if (Test-Server) { Start-Process $Url; exit 0 }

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
