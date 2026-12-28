# Run from a PowerShell console: powershell -ExecutionPolicy Bypass -File automation/local/install.ps1
# No paid services; all installed dependencies are free. Does not start worker or expose ports automatically.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
function Require-Command($Name, $Package) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host "Instale $Package (gratuito) e abra um novo PowerShell."
    Write-Host "Comando opcional: winget install --id $Package --exact"
    throw "Dependencia ausente: $Name"
  }
}
Require-Command node OpenJS.NodeJS.LTS
Require-Command npm OpenJS.NodeJS.LTS
Require-Command ffmpeg Gyan.FFmpeg
Require-Command ffprobe Gyan.FFmpeg
$major = [int]((node -p "process.versions.node.split('.')[0]"))
if ($major -lt 22) { throw "Node.js 22+ necessario" }
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw "npm install falhou" }
npx playwright install chromium
if ($LASTEXITCODE -ne 0) { throw "Instalacao do Chromium falhou" }
if (-not (Test-Path config.json)) {
  $url = Read-Host "URL HTTPS do Cloudflare Worker (Enter para kinetica-mcp.edtonatto.workers.dev)"
  if (-not $url) { $url = "https://kinetica-mcp.edtonatto.workers.dev" }
  $secure = Read-Host "WORKER_TOKEN (o mesmo configurado no Cloudflare)" -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $workerToken = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  if ($workerToken.Length -lt 32) { throw "WORKER_TOKEN deve ter pelo menos 32 caracteres" }
  $lib = Read-Host "Pasta de videos (Enter para Videos\Kinetica)"
  if (-not $lib) { $lib = Join-Path ([Environment]::GetFolderPath('MyVideos')) "Kinetica" }
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $libraryToken = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
  $config = @{ cloudUrl=$url; workerId=("pc-"+[Guid]::NewGuid().ToString("N")); workerToken=$workerToken; libraryToken=$libraryToken; libraryPath=$lib; libraryPort=8765; ffmpeg="ffmpeg"; ffprobe="ffprobe" }
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot "config.json"),($config | ConvertTo-Json),$utf8)
  Write-Host "Configuracao salva. O token da biblioteca esta em config.json; nao compartilhe o arquivo."
}
$shortcutPath = Join-Path ([Environment]::GetFolderPath('Desktop')) "Kinetica Worker.lnk"
$wsh = New-Object -ComObject WScript.Shell
$shortcut = $wsh.CreateShortcut($shortcutPath)
$shortcut.TargetPath = (Get-Command node).Source
$shortcut.Arguments = '"' + (Join-Path $PSScriptRoot "worker.mjs") + '"'
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.Description = "Kinetica Studio - renderizador local"
$shortcut.Save()
Write-Host "Instalado. Abra Kinetica Worker na Area de Trabalho. Nenhum servico pago contratado."
