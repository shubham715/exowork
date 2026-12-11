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
  $null = Invoke-CheckCdp 2 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/photo-refresh-check.html'}
  Start-Sleep -Seconds 1
  $dom=Invoke-CheckCdp 3 'DOM.getDocument' @{}
  $inputNode=Invoke-CheckCdp 4 'DOM.querySelector' @{nodeId=$dom.result.root.nodeId;selector='input[type=file]'}
  $null=Invoke-CheckCdp 5 'DOM.setFileInputFiles' @{nodeId=$inputNode.result.nodeId;files=@('C:/xampp/htdocs/exowork/app/tmp/camera-private-test.jpg')}
  Start-Sleep -Seconds 1
  $null=Invoke-CheckCdp 6 'Runtime.evaluate' @{expression='window.clearSyntheticLocal()';awaitPromise=$true}
  $null=Invoke-CheckCdp 7 'Page.reload' @{}
  Start-Sleep -Seconds 1
  $r=Invoke-CheckCdp 8 'Runtime.evaluate' @{expression="JSON.stringify({mode:'server photo after refresh with local files cleared',imageVisible:document.querySelector('.reg-photo-preview img')?.naturalWidth>0,nameVisible:document.body.innerText.includes('Synthetic Candidate'),filenameHidden:!document.body.innerText.includes('camera-private-test'),changePhotoVisible:document.body.innerText.includes('Change photo')})";returnByValue=$true}
  $r.result.result.value
  $photoCheck=Invoke-CheckCdp 9 'Page.captureScreenshot' @{format='png'}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/photo-refresh-mobile.png',[Convert]::FromBase64String($photoCheck.result.data))
  $null=Invoke-CheckCdp 10 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/photo-refresh-check.html?local=1'}
  Start-Sleep -Seconds 1
  $dom=Invoke-CheckCdp 11 'DOM.getDocument' @{}
  $inputNode=Invoke-CheckCdp 12 'DOM.querySelector' @{nodeId=$dom.result.root.nodeId;selector='input[type=file]'}
  $null=Invoke-CheckCdp 13 'DOM.setFileInputFiles' @{nodeId=$inputNode.result.nodeId;files=@('C:/xampp/htdocs/exowork/app/tmp/camera-private-test.jpg')}
  Start-Sleep -Seconds 1
  $null=Invoke-CheckCdp 14 'Page.reload' @{}
  Start-Sleep -Seconds 1
  $r=Invoke-CheckCdp 15 'Runtime.evaluate' @{expression="JSON.stringify({mode:'local photo after refresh without phone verification',imageVisible:document.querySelector('.reg-photo-preview img')?.naturalWidth>0,filenameHidden:!document.body.innerText.includes('camera-private-test')})";returnByValue=$true}
  $r.result.result.value
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
