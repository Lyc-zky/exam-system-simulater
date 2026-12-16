$Root = Split-Path -Parent $PSScriptRoot
$Target = Join-Path $Root "start.bat"
$Icon = Join-Path $Root "scripts\app.ico"
$ShortcutPath = Join-Path $Root "start.lnk"

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $Target
$Shortcut.WorkingDirectory = $Root
$Shortcut.IconLocation = "$Icon,0"
$Shortcut.Description = "启动广州中考公办高中录取模拟系统"
$Shortcut.Save()

Write-Host "已生成带图标的启动入口: $ShortcutPath"
