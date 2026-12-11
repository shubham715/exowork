$profileCheck=Join-Path $PWD ('tmp/chrome-progress-'+[Guid]::NewGuid().ToString())
$chromeCheck = Start-Process -FilePath 'C:/Program Files/Google/Chrome/Application/chrome.exe' -ArgumentList @('--headless','--disable-gpu','--no-sandbox','--allow-file-access-from-files','--remote-debugging-port=9327',('--user-data-dir='+$profileCheck),'about:blank') -WindowStyle Hidden -PassThru
try {
  $targets = $null
  for ($probe = 0; $probe -lt 15; $probe++) { try { $targets = Invoke-RestMethod 'http://127.0.0.1:9327/json'; break } catch { Start-Sleep -Milliseconds 300 } }
  $socketCheck = [System.Net.WebSockets.ClientWebSocket]::new()
  $socketCheck.ConnectAsync([Uri]($targets | Where-Object type -eq 'page' | Select-Object -First 1).webSocketDebuggerUrl,[Threading.CancellationToken]::None).GetAwaiter().GetResult()
  function Invoke-CheckCdp($requestId, $method, $arguments) {
    $payloadCheck = [Text.Encoding]::UTF8.GetBytes((@{id=$requestId;method=$method;params=$arguments} | ConvertTo-Json -Depth 8 -Compress))
    $socketCheck.SendAsync([ArraySegment[byte]]::new($payloadCheck),[Net.WebSockets.WebSocketMessageType]::Text,$true,[Threading.CancellationToken]::None).GetAwaiter().GetResult()
    do {
      $streamCheck=[IO.MemoryStream]::new()
      do { $bufferCheck=New-Object byte[] 65536; $receivedCheck=$socketCheck.ReceiveAsync([ArraySegment[byte]]::new($bufferCheck),[Threading.CancellationToken]::None).GetAwaiter().GetResult();$streamCheck.Write($bufferCheck,0,$receivedCheck.Count) } while (!$receivedCheck.EndOfMessage)
      $responseCheck=[Text.Encoding]::UTF8.GetString($streamCheck.ToArray()) | ConvertFrom-Json
    } while ($responseCheck.id -ne $requestId)
    return $responseCheck
  }
  foreach ($size in @(@{width=390;height=844;name='warmup'},@{width=390;height=1000;name='confirmed-mobile'},@{width=1280;height=1100;name='confirmed-desktop'})) {
    $null=Invoke-CheckCdp 1 'Emulation.setDeviceMetricsOverride' @{width=$size.width;height=$size.height;deviceScaleFactor=1;mobile=($size.name -eq 'mobile')}
    $null=Invoke-CheckCdp 2 'Page.navigate' @{url=('file:///C:/xampp/htdocs/exowork/app/tmp/work-status-check.html'+$(if($size.name.StartsWith('welcome')){'?welcome=1'}else{''}))}
    Start-Sleep -Seconds 5
    $result=Invoke-CheckCdp 3 'Runtime.evaluate' @{expression='JSON.stringify({width:innerWidth,content:document.documentElement.scrollWidth,text:document.body.innerText})';returnByValue=$true}
    $result.result.result.value
    $shot=Invoke-CheckCdp 4 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
    [IO.File]::WriteAllBytes(('C:/xampp/htdocs/exowork/app/tmp/work-status-'+$size.name+'.png'),[Convert]::FromBase64String($shot.result.data))
  }
  $click=Invoke-CheckCdp 8 'Runtime.evaluate' @{expression="document.querySelector('input[value=Experienced]').click();'clicked'";returnByValue=$true}
  Start-Sleep -Milliseconds 300
  $result=Invoke-CheckCdp 9 'Runtime.evaluate' @{expression="JSON.stringify({selected:document.querySelector('input:checked').value,text:document.getElementById('selected').textContent})";returnByValue=$true}
  $result.result.result.value
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
