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
  $null = Invoke-CheckCdp 1 'Emulation.setDeviceMetricsOverride' @{width=1200;height=1000;deviceScaleFactor=1;mobile=$false}
  $null = Invoke-CheckCdp 2 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/education-check.html'}
  Start-Sleep -Seconds 1
  $photoCheck=Invoke-CheckCdp 3 'Page.captureScreenshot' @{format='png'}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/education-desktop.png',[Convert]::FromBase64String($photoCheck.result.data))
  $null = Invoke-CheckCdp 4 'Emulation.setDeviceMetricsOverride' @{width=390;height=1000;deviceScaleFactor=1;mobile=$true}
  $photoCheck=Invoke-CheckCdp 5 'Page.captureScreenshot' @{format='png'}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/education-mobile.png',[Convert]::FromBase64String($photoCheck.result.data))
  $r=Invoke-CheckCdp 6 'Runtime.evaluate' @{expression="JSON.stringify({degree:document.body.innerText,contentWidth:document.documentElement.scrollWidth})";returnByValue=$true}
  $r.result.result.value
  $null=Invoke-CheckCdp 7 'Runtime.evaluate' @{expression="document.querySelector('input[value=ITI]').click()"}
  Start-Sleep -Milliseconds 200
  $r=Invoke-CheckCdp 8 'Runtime.evaluate' @{expression="JSON.stringify({type:'ITI',text:document.body.innerText,education:JSON.parse(document.body.dataset.education).education})";returnByValue=$true}
  $r.result.result.value
  $null=Invoke-CheckCdp 9 'Runtime.evaluate' @{expression="[...document.querySelectorAll('input[type=radio]')].find(x=>x.value==='12th pass').click()"}
  Start-Sleep -Milliseconds 200
  $r=Invoke-CheckCdp 10 'Runtime.evaluate' @{expression="JSON.stringify({type:'School',text:document.body.innerText})";returnByValue=$true}
  $r.result.result.value
  $null=Invoke-CheckCdp 11 'Runtime.evaluate' @{expression="[...document.querySelectorAll('.registration-select')].find(x=>x.querySelector('label').textContent.includes('Education board')).querySelector('input').focus()"}
  $null=Invoke-CheckCdp 12 'Input.dispatchKeyEvent' @{type='keyDown';key='ArrowDown';code='ArrowDown';windowsVirtualKeyCode=40}
  Start-Sleep -Milliseconds 100
  $r=Invoke-CheckCdp 13 'Runtime.evaluate' @{expression="JSON.stringify({boards:[...document.querySelectorAll('.reg-select__option')].map(x=>x.textContent),dateFields:[...document.querySelectorAll('.reg-education-dates .reg-select__control')].map(x=>({top:Math.round(x.getBoundingClientRect().top),height:x.getBoundingClientRect().height}))})";returnByValue=$true}
  $r.result.result.value
  $null=Invoke-CheckCdp 14 'Runtime.evaluate' @{expression="[...document.querySelectorAll('.reg-select__option')].find(x=>x.textContent.startsWith('RBSE')).click()"}
  Start-Sleep -Milliseconds 100
  $r=Invoke-CheckCdp 15 'Runtime.evaluate' @{expression="document.body.dataset.education";returnByValue=$true}
  $r.result.result.value
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
