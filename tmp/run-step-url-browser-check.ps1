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
  $null = Invoke-CheckCdp 1 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/step-url-check.html?invite=synthetic&step=1'}
  Start-Sleep -Seconds 1
  $checks=[Collections.Generic.List[object]]::new()
  function Read-StepCheck($requestId,$label){$r=Invoke-CheckCdp $requestId 'Runtime.evaluate' @{expression="JSON.stringify({step:document.querySelector('h2').textContent,url:location.search,name:document.querySelector('input').value})";returnByValue=$true};$checks.Add(@{action=$label;result=$r.result.result.value})}
  $null=Invoke-CheckCdp 2 'Runtime.evaluate' @{expression="document.querySelector('#fill').click();document.querySelector('#next').click()"}
  Start-Sleep -Milliseconds 200
  Read-StepCheck 3 'Next to step 2'
  $null=Invoke-CheckCdp 4 'Runtime.evaluate' @{expression="document.querySelector('#next').click()"}
  Start-Sleep -Milliseconds 200
  Read-StepCheck 5 'Next to step 3'
  $null=Invoke-CheckCdp 6 'Runtime.evaluate' @{expression="document.querySelector('#previous').click()"}
  Start-Sleep -Milliseconds 200
  Read-StepCheck 7 'Previous to step 2'
  $null=Invoke-CheckCdp 8 'Runtime.evaluate' @{expression="history.back()"}
  Start-Sleep -Milliseconds 200
  Read-StepCheck 9 'Browser Back to step 3'
  $null=Invoke-CheckCdp 10 'Runtime.evaluate' @{expression="history.forward()"}
  Start-Sleep -Milliseconds 200
  Read-StepCheck 11 'Browser Forward to step 2'
  $null=Invoke-CheckCdp 12 'Page.reload' @{}
  Start-Sleep -Seconds 1
  Read-StepCheck 13 'Refresh stays at step 2'
  $null=Invoke-CheckCdp 14 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/step-url-check.html?invite=synthetic&step=5'}
  Start-Sleep -Seconds 1
  Read-StepCheck 15 'Unfinished step 5 clamped to step 3'
  $checks | ConvertTo-Json -Depth 5
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
