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
  $null = Invoke-CheckCdp 1 'Emulation.setDeviceMetricsOverride' @{width=390;height=844;deviceScaleFactor=1;mobile=$true}
  $null = Invoke-CheckCdp 2 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/location-compact-check.html'}
  Start-Sleep -Seconds 1
  $null=Invoke-CheckCdp 3 'Runtime.evaluate' @{expression="document.querySelector('#current-location-search').focus()"}
  $null=Invoke-CheckCdp 4 'Input.insertText' @{text='jai'}
  Start-Sleep -Milliseconds 200
  $r=Invoke-CheckCdp 5 'Runtime.evaluate' @{expression="JSON.stringify({suggestions:[...document.querySelectorAll('.reg-select__option')].map(x=>x.innerText),width:document.documentElement.scrollWidth})";returnByValue=$true}
  $r.result.result.value
  $photoCheck=Invoke-CheckCdp 6 'Page.captureScreenshot' @{format='png'}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/location-autocomplete-mobile.png',[Convert]::FromBase64String($photoCheck.result.data))
  $null=Invoke-CheckCdp 7 'Runtime.evaluate' @{expression="document.querySelector('.reg-select__option').click()"}
  Start-Sleep -Milliseconds 200
  $r=Invoke-CheckCdp 8 'Runtime.evaluate' @{expression="JSON.stringify({saved:JSON.parse(document.body.dataset.locationState),removedCheckbox:!document.body.innerText.includes('Recommend jobs near my location'),manualFieldCount:document.querySelectorAll('.registration-select').length})";returnByValue=$true}
  $r.result.result.value
  $null=Invoke-CheckCdp 9 'Runtime.evaluate' @{expression="document.querySelector('.location-search-actions button').click()"}
  Start-Sleep -Milliseconds 200
  $r=Invoke-CheckCdp 10 'Runtime.evaluate' @{expression="JSON.stringify({manualFields:[...document.querySelectorAll('.registration-select .reg-select__single-value')].map(x=>x.textContent)})";returnByValue=$true}
  $r.result.result.value
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
