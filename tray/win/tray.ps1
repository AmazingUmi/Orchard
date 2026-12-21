# Windows tray icon (display side), run by the built-in Windows PowerShell 5.1:
#   powershell.exe -NoProfile -Sta -ExecutionPolicy Bypass -File tray.ps1 <icon folder>
# Display only, no planning logic. See tray/index.js for the stdin/stdout protocol.
# Keep this file ASCII: PowerShell 5.1 reads a script without a BOM in the system code page.
# Do not name the automatic pipeline-input variable here: PowerShell would then consume stdin itself.
param([Parameter(Mandatory = $true)][string]$IconDir)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$stdout = [Console]::OpenStandardOutput()
$stderr = [Console]::OpenStandardError()
$state = @{ Read = $null; Pending = $null; Model = $null; White = $null; Ticks = 0; Error = $null }
$tray = $null

function Send-Line([string]$line) {
  try {
    $bytes = [Text.Encoding]::ASCII.GetBytes($line + "`n")
    $stdout.Write($bytes, 0, $bytes.Length)
    $stdout.Flush()
  } catch { [Windows.Forms.Application]::ExitThread() } # Orchard is gone
}

# The taskbar can be dark while apps are light. Before Windows 10 1903 the value is missing and the taskbar is dark.
function Test-WhiteIcon {
  $key = 'HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
  [Microsoft.Win32.Registry]::GetValue($key, 'SystemUsesLightTheme', 0) -ne 1
}

function Get-OrchardIcon([string]$name, [bool]$white, [int]$size) {
  $key = "$name/$white/$size"
  if (-not $icons.ContainsKey($key)) {
    $suffix = if ($white) { '-white' } else { '' }
    $icons[$key] = New-Object Drawing.Icon -ArgumentList (Join-Path $IconDir "$name$suffix.ico"), $size, $size
  }
  $icons[$key]
}

function Update-TrayIcon {
  $tray.Icon = Get-OrchardIcon $state.Model.icon $state.White $traySize
}

function Add-MenuItem([string]$title, [string]$command, [string]$icon, [bool]$current) {
  $item = New-Object Windows.Forms.ToolStripMenuItem
  $item.Text = $title.Replace('&', '&&')
  if ($icon) { $item.Image = (Get-OrchardIcon $icon $false 16).ToBitmap() }
  $item.Checked = $current
  if ($command) {
    $item.Tag = $command
    $item.Add_Click({ param($source, $e) Send-Line $source.Tag })
  } else { $item.Enabled = $false }
  [void]$menu.Items.Add($item)
}

function Show-Model($model) {
  $state.Model = $model
  $old = @($menu.Items)
  $menu.Items.Clear()
  foreach ($item in $old) {
    if ($item.Image) { $item.Image.Dispose() }
    $item.Dispose()
  }
  Add-MenuItem $model.header '' '' $false
  [void]$menu.Items.Add((New-Object Windows.Forms.ToolStripSeparator))
  $blocks = @($model.items)
  foreach ($b in $blocks) { Add-MenuItem $b.title "start $($b.id)" $b.icon $b.current }
  if ($blocks.Count -eq 0) { Add-MenuItem $model.empty '' '' $false }
  [void]$menu.Items.Add((New-Object Windows.Forms.ToolStripSeparator))
  Add-MenuItem $model.open 'open' '' $false
  Add-MenuItem $model.quit 'quit' '' $false

  $tip = [string]$model.header
  $tray.Text = $tip.Substring(0, [Math]::Min(63, $tip.Length)) # .NET Framework throws above 63
  Update-TrayIcon
  $tray.Visible = $true
}

try {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  [Windows.Forms.Application]::EnableVisualStyles()

  $icons = @{}
  # powershell.exe is not DPI aware, so SystemInformation always reports 16. Pick the size from the real DPI.
  $dpi = [Microsoft.Win32.Registry]::GetValue('HKEY_CURRENT_USER\Control Panel\Desktop\WindowMetrics', 'AppliedDPI', 96)
  if (-not $dpi) { $dpi = 96 }
  $traySize = [int][Math]::Min(32, [Math]::Round(16 * $dpi / 96))
  $state.White = Test-WhiteIcon

  $menu = New-Object Windows.Forms.ContextMenuStrip
  $tray = New-Object Windows.Forms.NotifyIcon
  $tray.ContextMenuStrip = $menu
  # Right click shows the menu, left click opens Orchard.
  $tray.Add_MouseClick({ param($source, $e) if ($e.Button -eq [Windows.Forms.MouseButtons]::Left) { Send-Line 'open' } })

  # [Console]::In blocks even in ReadLineAsync, so read the raw stream and poll it from the UI thread.
  $reader = New-Object IO.StreamReader -ArgumentList ([Console]::OpenStandardInput()), ([Text.Encoding]::ASCII)
  $state.Read = $reader.ReadLineAsync()

  $timer = New-Object Windows.Forms.Timer
  $timer.Interval = 100
  $timer.Add_Tick({
    try {
      while ($state.Read.IsCompleted) {
        $line = $state.Read.Result
        if ($null -eq $line) { [Windows.Forms.Application]::ExitThread(); return } # Orchard has quit
        $state.Pending = $line
        $state.Read = $reader.ReadLineAsync()
      }
      # Leave an open menu alone; show the newest content once it closes.
      if ($state.Pending -and -not $menu.Visible) {
        $line = $state.Pending
        $state.Pending = $null
        Show-Model (ConvertFrom-Json $line)
      }
      $state.Ticks++
      if ($state.Ticks % 50 -eq 0 -and $state.Model) {
        $white = Test-WhiteIcon
        if ($white -ne $state.White) { $state.White = $white; Update-TrayIcon }
      }
    } catch {
      $state.Error = $_
      [Windows.Forms.Application]::ExitThread()
    }
  })
  $timer.Start()
  [Windows.Forms.Application]::Run()
  $timer.Stop()
} catch { $state.Error = $_ }
finally {
  # Without this the icon stays in the tray until the pointer passes over it.
  if ($tray) { $tray.Visible = $false; $tray.Dispose() }
}

if ($state.Error) {
  $bytes = [Text.Encoding]::UTF8.GetBytes([string]$state.Error)
  $stderr.Write($bytes, 0, $bytes.Length)
  $stderr.Flush()
  exit 1
}
exit 0
