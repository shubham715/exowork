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
  function Evaluate-Upload($expression) {
    $answer=Invoke-CheckCdp 50 'Runtime.evaluate' @{expression=$expression;awaitPromise=$true;returnByValue=$true}
    if($answer.result.exceptionDetails){throw ($answer.result.exceptionDetails | ConvertTo-Json -Depth 8)}
    return $answer.result.result.value
  }
  $null=Invoke-CheckCdp 1 'Emulation.setDeviceMetricsOverride' @{width=1280;height=1000;deviceScaleFactor=1;mobile=$false}
  $null=Invoke-CheckCdp 2 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/upload-flow-check.html'}
  Start-Sleep -Seconds 3
  $null=Invoke-CheckCdp 3 'Page.reload' @{}
  Start-Sleep -Seconds 2
  Evaluate-Upload "(async()=>{for(let i=0;i<50&&!window.testReady;i++)await new Promise(r=>setTimeout(r,100));await attachTestFile('photo');await new Promise(r=>setTimeout(r,500));return JSON.stringify(await inspectFiles())})()"
  $desktop=Evaluate-Upload "JSON.stringify([...document.querySelectorAll('.reg-photo-actions button')].map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}))"
  $desktop
  $rects=$desktop|ConvertFrom-Json
  if($rects[0].y -ne $rects[1].y -or $rects[0].width -ne $rects[1].width){throw 'Desktop photo actions are not aligned'}
  $shot=Invoke-CheckCdp 4 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/upload-photo-desktop.png',[Convert]::FromBase64String($shot.result.data))
  Evaluate-Upload "(async()=>{document.getElementById('step-toggle').click();await new Promise(r=>setTimeout(r,200));await attachTestFile('resume');await new Promise(r=>setTimeout(r,300));await attachTestFile('certificate');await new Promise(r=>setTimeout(r,500));return JSON.stringify(await inspectFiles())})()"
  $null=Invoke-CheckCdp 5 'Page.reload' @{}
  Start-Sleep -Seconds 2
  $restored=Evaluate-Upload "(async()=>{for(let i=0;i<50&&!window.testReady;i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,300));return JSON.stringify(await inspectFiles())})()"
  $restored
  $parsed=$restored|ConvertFrom-Json
  if(!$parsed.photoLoaded -or !$parsed.files.photo.readable -or !$parsed.files.resume.readable -or !$parsed.files.certificate.readable){throw 'File restore check failed'}
  Evaluate-Upload "(async()=>{document.getElementById('step-toggle').click();await new Promise(r=>setTimeout(r,300));return JSON.stringify(await inspectFiles())})()"
  $shot=Invoke-CheckCdp 6 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/upload-documents-desktop.png',[Convert]::FromBase64String($shot.result.data))
  $null=Invoke-CheckCdp 7 'Emulation.setDeviceMetricsOverride' @{width=390;height=1000;deviceScaleFactor=1;mobile=$true}
  $shot=Invoke-CheckCdp 8 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/upload-documents-mobile.png',[Convert]::FromBase64String($shot.result.data))
  Evaluate-Upload "(async()=>{[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Remove resume').click();await new Promise(r=>setTimeout(r,300));await attachTestFile('resume');await new Promise(r=>setTimeout(r,300));return JSON.stringify(await inspectFiles())})()"
  Evaluate-Upload "(async()=>{const links=[...document.querySelectorAll('.reg-document-actions a')];const sizes=await Promise.all(links.map(async a=>(await (await fetch(a.href)).blob()).size));document.getElementById('step-toggle').click();await new Promise(r=>setTimeout(r,300));return JSON.stringify({openedFileSizes:sizes,...await inspectFiles()})})()"
  $shot=Invoke-CheckCdp 9 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/upload-photo-mobile.png',[Convert]::FromBase64String($shot.result.data))
  Evaluate-Upload "JSON.stringify([...document.querySelectorAll('.reg-photo-actions button')].map(b=>{const r=b.getBoundingClientRect(),s=getComputedStyle(b);return {text:b.innerText,x:r.x,y:r.y,width:r.width,height:r.height,border:s.borderColor,color:s.color}}))"
  $measure=Evaluate-Upload "JSON.stringify([...document.querySelectorAll('.reg-photo-actions button')].map(b=>{let r=b.getBoundingClientRect();return {y:r.y,width:r.width,height:r.height,color:getComputedStyle(b).color,border:getComputedStyle(b).borderTopColor}}))"
  $buttons=$measure|ConvertFrom-Json
  if($buttons[0].y -ne $buttons[1].y -or $buttons[0].width -ne $buttons[1].width -or $buttons[1].height -lt 44 -or $buttons[1].border -ne 'rgb(214, 77, 88)'){throw ('Mobile photo actions are not aligned or red: '+$measure)}
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
