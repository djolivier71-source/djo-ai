param($script,$dir)
$code=Get-Content -Raw $script
$code=$code.Replace("New-Object -ComObject WScript.Shell",'[pscustomobject]@{}|Add-Member -PassThru ScriptMethod CreateShortcut {param($p) $o=[pscustomobject]@{Path=$p;TargetPath="";WorkingDirectory="";IconLocation="";Description=""}; $o|Add-Member -PassThru ScriptMethod Save {"$($this.TargetPath)|$($this.IconLocation)"|Set-Content $this.Path}}').Replace("[Environment]::GetFolderPath('Desktop')",'$env:FAKE_DESKTOP').Replace("Start-Process -FilePath","Write-Host LANCEMENT").Replace('$PSScriptRoot',"'$dir'")
& ([scriptblock]::Create($code))
