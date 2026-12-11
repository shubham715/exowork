$profileCheck=Join-Path $PWD ('tmp/chrome-progress-'+[Guid]::NewGuid().ToString())
$chromeCheck = Start-Process -FilePath 'C:/Program Files/Google/Chrome/Application/chrome.exe' -ArgumentList @('--headless','--disable-gpu','--no-sandbox','--allow-file-access-from-files','--remote-debugging-port=9338',('--user-data-dir='+$profileCheck),'about:blank') -WindowStyle Hidden -PassThru
try {
  $targets = $null
  for ($probe = 0; $probe -lt 15; $probe++) { try { $targets = Invoke-RestMethod 'http://127.0.0.1:9338/json'; break } catch { Start-Sleep -Milliseconds 300 } }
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
  $null = Invoke-CheckCdp 2 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/profile-redesign-check.html'}
  for ($readyCheck=0; $readyCheck -lt 30; $readyCheck++) {
    $readyResult=Invoke-CheckCdp (100+$readyCheck) 'Runtime.evaluate' @{expression="Boolean(document.querySelector('.profile-tags'))";returnByValue=$true}
    if ($readyResult.result.result.value) { break }
    Start-Sleep -Milliseconds 500
  }
  Start-Sleep -Seconds 1
  $photoCheck=Invoke-CheckCdp 3 'Page.captureScreenshot' @{format='png'}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/profile-redesign-desktop.png',[Convert]::FromBase64String($photoCheck.result.data))
  $null = Invoke-CheckCdp 4 'Emulation.setDeviceMetricsOverride' @{width=390;height=1000;deviceScaleFactor=1;mobile=$true}
  Start-Sleep -Seconds 1
  $photoCheck=Invoke-CheckCdp 5 'Page.captureScreenshot' @{format='png'}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/profile-redesign-mobile.png',[Convert]::FromBase64String($photoCheck.result.data))
  $r=Invoke-CheckCdp 6 'Runtime.evaluate' @{expression="JSON.stringify({width:innerWidth,scroll:document.documentElement.scrollWidth,headings:[...document.querySelectorAll('h1,h2,h3')].map(x=>x.textContent),text:document.body.innerText.slice(0,300)})";returnByValue=$true}
  $r.result.result.value
  $null=Invoke-CheckCdp 7 'Runtime.evaluate' @{expression="[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Edit')&&x.textContent.includes('Work experience')).click()"}
  Start-Sleep -Milliseconds 200
  $r=Invoke-CheckCdp 8 'Runtime.evaluate' @{expression="JSON.stringify({editable:[...document.querySelectorAll('input,select,textarea')].map(x=>({value:x.value,type:x.type})),width:document.documentElement.scrollWidth})";returnByValue=$true}
  $r.result.result.value
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
