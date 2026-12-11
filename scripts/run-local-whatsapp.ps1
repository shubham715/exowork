# Local development only. Run this alongside the Laravel server.
# Only the WhatsApp cron runs; unrelated scheduled campaigns are not started.
param([string]$PhpExecutable = 'C:\xampp\php\php.exe')
$projectDirectory = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectDirectory
$processorMutex = [System.Threading.Mutex]::new($false, 'Local\ExoworkLocalWhatsAppProcessor')
if (-not $processorMutex.WaitOne(0)) { $processorMutex.Dispose(); exit 0 }
$processorLog = Join-Path $projectDirectory 'storage\logs\local-whatsapp-processor.log'
$previousProcessorState = ''
try {
    while ($true) {
        & $PhpExecutable (Join-Path $PSScriptRoot 'local-whatsapp-ready.php') 2>> $processorLog
        $processorReady = $LASTEXITCODE -eq 0
        $processorState = if ($processorReady) { 'Ready: running WhatsApp cron once per minute.' } else { 'Waiting: local WhatsApp connection must be saved and enabled in admin settings.' }
        if ($processorState -ne $previousProcessorState) {
            Add-Content -LiteralPath $processorLog -Value ('{0:u} {1}' -f [DateTime]::UtcNow, $processorState)
            $previousProcessorState = $processorState
        }
        if ($processorReady) { & $PhpExecutable artisan whatsapp:cron *>> $processorLog }
        Start-Sleep -Seconds 60
    }
} finally {
    $processorMutex.ReleaseMutex()
    $processorMutex.Dispose()
}
