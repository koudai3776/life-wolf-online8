# 🖥️ デスクトップに「LIFE WOLF」のアイコンを作る
. (Join-Path $PSScriptRoot 'common.ps1')

$desktop = [Environment]::GetFolderPath('Desktop')
$ps = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$ws = New-Object -ComObject WScript.Shell

function New-Link([string]$Name, [string]$Script, [string]$Icon, [string]$Desc) {
  $lnk = $ws.CreateShortcut((Join-Path $desktop "$Name.lnk"))
  $lnk.TargetPath = $ps
  $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $PSScriptRoot $Script)`""
  $lnk.WorkingDirectory = $Root
  $lnk.IconLocation = $Icon
  $lnk.Description = $Desc
  $lnk.WindowStyle = 7   # 最小化で起動（黒い画面を出さない）
  $lnk.Save()
}

New-Link 'LIFE WOLF' 'start.ps1' "$(Join-Path $Root 'public\icons\lifewolf.ico'),0" 'LIFE WOLF / 人狼ONLINE を起動'

Show-Msg "デスクトップに「LIFE WOLF」のアイコンを作りました！`n`nダブルクリックで起動して、ブラウザで開きます。`nゲームを更新したあとは、押したときに自動で再起動します。`n`n※フォルダの場所を移したときは、もう一度これを実行してください。"
