param([string]$OutputDirectory = (Join-Path $PSScriptRoot 'build'))
$ErrorActionPreference='Stop'
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if(!(Test-Path $csc)){throw 'C#-Compiler des .NET Frameworks fehlt.'}
New-Item -ItemType Directory -Force -Path $OutputDirectory|Out-Null
$src=Join-Path $PSScriptRoot 'xpl-relay'
$common='/nologo','/target:winexe','/optimize+','/codepage:65001','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll'
& $csc @common "/out:$OutputDirectory\XPLRelay.exe" "$src\Relay.cs" "$src\RelayTransfer.cs"
if($LASTEXITCODE){throw 'Relay-Build fehlgeschlagen'}
& $csc @common "/out:$OutputDirectory\Workshop.exe" "$src\Workshop.cs"
if($LASTEXITCODE){throw 'Workshop-Build fehlgeschlagen'}
Get-FileHash "$OutputDirectory\XPLRelay.exe","$OutputDirectory\Workshop.exe"
