$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$taskNodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
$taskNode = if ($taskNodeCommand) { $taskNodeCommand.Source } else { Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe' }
if (-not (Test-Path -LiteralPath $taskNode)) { throw 'Zainstaluj Node.js 22.12 lub nowszy, a następnie uruchom skrypt ponownie.' }
if (-not (Test-Path -LiteralPath 'node_modules/vite/bin/vite.js')) {
  $taskPnpm = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
  if (-not $taskPnpm) { throw 'Uruchom pnpm install w folderze projektu. Instrukcja znajduje się w README.md.' }
  & $taskPnpm.Source install
  if ($LASTEXITCODE -ne 0) { throw 'Instalacja zależności nie powiodła się.' }
}
Write-Host 'PlaylistLab AI: otwórz adres wypisany poniżej. Zakończenie: Ctrl+C.'
& $taskNode 'node_modules/vite/bin/vite.js' --host 127.0.0.1
