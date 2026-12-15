param([string]$ExtensionId,[switch]$Remove,[switch]$IncludeEdge)
$ErrorActionPreference='Stop'
$hostName='com.musicsort.codex'
$manifest=Join-Path $PSScriptRoot 'native.json'
$keys=@("Software\Google\Chrome\NativeMessagingHosts\$hostName","Software\Microsoft\Edge\NativeMessagingHosts\$hostName")
$reg=[Microsoft.Win32.Registry]::CurrentUser
if(!$IncludeEdge){$keys=@($keys[0])}
if($Remove){
 foreach($key in $keys){
  $item=$reg.OpenSubKey($key)
  if($item){
   $ours=$item.GetValue('') -eq $manifest
   $item.Close()
   if($ours){$reg.DeleteSubKey($key)}
  }
 }
 return
}
$root=(Get-Item -LiteralPath (Split-Path -Parent $PSScriptRoot)).FullName
if(!$ExtensionId){
 $sha=[Security.Cryptography.SHA256]::Create()
 $bytes=$sha.ComputeHash([Text.Encoding]::Unicode.GetBytes($root))
 $ExtensionId= -join ($bytes[0..15] | ForEach-Object { [char](97+($_ -shr 4));[char](97+($_ -band 15)) })
}
if($ExtensionId -cnotmatch '^[a-p]{32}$'){throw 'Invalid extension ID'}
$node=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$codex=(Get-Command codex.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if(!$codex){
 $app=(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).InstallLocation
 if(!$app){throw 'Codex not installed'}
 $codex=Join-Path $app 'app\resources\codex.exe'
}
if(!(Test-Path -LiteralPath $codex)){throw 'Codex not found'}
$utf8=New-Object Text.UTF8Encoding($false)
$launcher=Join-Path $PSScriptRoot 'launch.cmd'
[IO.File]::WriteAllText($launcher,"@echo off`r`n""$node"" ""%~dp0host.cjs""`r`n",[Text.Encoding]::ASCII)
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'runtime.json'),(@{codex=$codex}|ConvertTo-Json),$utf8)
$native=@{name=$hostName;description='MusicSort Codex playlist planner';path=$launcher;type='stdio';allowed_origins=@("chrome-extension://$ExtensionId/")}
[IO.File]::WriteAllText($manifest,($native|ConvertTo-Json),$utf8)
foreach($key in $keys){
 $item=$reg.CreateSubKey($key)
 $item.SetValue('',$manifest)
 if($item.GetValue('') -ne $manifest){throw 'Registration failed'}
 $item.Close()
}
Write-Output "MusicSort ready: $ExtensionId"
