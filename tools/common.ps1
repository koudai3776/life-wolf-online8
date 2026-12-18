# LIFE WOLF 起動・終了で共通に使うもの
$Root = Split-Path -Parent $PSScriptRoot
$Port = 3000
$Url  = "http://localhost:$Port/"
Add-Type -AssemblyName System.Windows.Forms

function Show-Msg([string]$Text, [string]$Icon = 'Information') {
  [System.Windows.Forms.MessageBox]::Show($Text, 'LIFE WOLF', 'OK', $Icon) | Out-Null
}

# サーバーが動いているか（3000番につながるか）
function Test-Server {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $r = $c.BeginConnect('127.0.0.1', $Port, $null, $null)
    $ok = $r.AsyncWaitHandle.WaitOne(400) -and $c.Connected
    $c.Close()
    return $ok
  } catch { return $false }
}
