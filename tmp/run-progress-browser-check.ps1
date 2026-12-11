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
  $null = Invoke-CheckCdp 1 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/progress-check.html'}
  Start-Sleep -Seconds 3
  $answerCheck=Invoke-CheckCdp 2 'Runtime.evaluate' @{expression='JSON.stringify({result:document.body.dataset.progress,debug:document.body.innerText})';returnByValue=$true}
  $answerCheck.result.result.value
  $null = Invoke-CheckCdp 3 'Emulation.setDeviceMetricsOverride' @{width=390;height=844;deviceScaleFactor=1;mobile=$true}
  $null = Invoke-CheckCdp 4 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/auth-page-check.html'}
  Start-Sleep -Seconds 4
  $styleCheck=Invoke-CheckCdp 5 'Runtime.evaluate' @{expression="JSON.stringify([...document.querySelectorAll('body,.login-page,.login-page>main')].map(x=>{let s=getComputedStyle(x);return {element:x.tagName,background:s.backgroundColor,shadow:s.boxShadow,radius:s.borderRadius,width:Math.round(x.getBoundingClientRect().width)}}))";returnByValue=$true}
  $styleCheck.result.result.value
  $debugStyle=Invoke-CheckCdp 7 'Runtime.evaluate' @{expression="JSON.stringify({error:document.body.dataset.error,text:document.body.innerText,html:document.body.innerHTML.slice(0,600)})";returnByValue=$true}
  $debugStyle.result.result.value
  $photoCheck=Invoke-CheckCdp 6 'Page.captureScreenshot' @{format='png'}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/auth-page-mobile.png',[Convert]::FromBase64String($photoCheck.result.data))
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
