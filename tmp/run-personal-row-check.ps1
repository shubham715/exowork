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
  $null=Invoke-CheckCdp 1 'Emulation.setDeviceMetricsOverride' @{width=1280;height=1100;deviceScaleFactor=1;mobile=$false}
  $null=Invoke-CheckCdp 2 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/personal-split-check.html'}
  Start-Sleep -Seconds 3
  $null=Invoke-CheckCdp 3 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/personal-split-check.html'}
  Start-Sleep -Seconds 4
  Evaluate-Upload "JSON.stringify({error:document.body.dataset.error,text:document.body.innerText})"
  $before=Evaluate-Upload "JSON.stringify(fixtureRead())"
  $before
  if(!(($before|ConvertFrom-Json).personal)){throw 'Personal screen missing'}
  Evaluate-Upload "(async()=>{document.querySelector('.reg-footer .btn.primary').click();await new Promise(r=>setTimeout(r,200));return JSON.stringify(fixtureRead())})()"
  $state=Evaluate-Upload "(async()=>{const input=[...document.querySelectorAll('input')].find(x=>x.placeholder==='Enter your full name');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Synthetic Candidate');input.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,150));document.querySelector('.reg-footer .btn.primary').click();await new Promise(r=>setTimeout(r,500));return JSON.stringify(fixtureRead())})()"
  $state
  if(!(($state|ConvertFrom-Json).education)){throw 'Education screen missing'}
  foreach($size in @(@{width=1280;height=1100;name='desktop'},@{width=390;height=1000;name='mobile'})){
    $null=Invoke-CheckCdp 4 'Emulation.setDeviceMetricsOverride' @{width=$size.width;height=$size.height;deviceScaleFactor=1;mobile=($size.name -eq 'mobile')}
    $shot=Invoke-CheckCdp 5 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
    [IO.File]::WriteAllBytes(('C:/xampp/htdocs/exowork/app/tmp/education-split-'+$size.name+'.png'),[Convert]::FromBase64String($shot.result.data))
  }
  $back=Evaluate-Upload "(async()=>{document.querySelector('.reg-footer>.btn').click();await new Promise(r=>setTimeout(r,200));return JSON.stringify(fixtureRead())})()"
  $back
  if(($back|ConvertFrom-Json).name -ne 'Synthetic Candidate'){throw 'Personal values lost'}
  $shot=Invoke-CheckCdp 6 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/personal-split-mobile.png',[Convert]::FromBase64String($shot.result.data))
  $null=Invoke-CheckCdp 70 'Emulation.setDeviceMetricsOverride' @{width=1280;height=1100;deviceScaleFactor=1;mobile=$false}
  $shot=Invoke-CheckCdp 71 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
  [IO.File]::WriteAllBytes('C:/xampp/htdocs/exowork/app/tmp/personal-split-desktop.png',[Convert]::FromBase64String($shot.result.data))
  $alignment=Evaluate-Upload "JSON.stringify([...document.querySelector('.reg-personal-basic-row').children].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width}}))"
  $alignment
  $rects=$alignment|ConvertFrom-Json
  if($rects[0].y -ne $rects[1].y -or $rects[0].width -ne $rects[1].width){throw 'Name and DOB are not aligned'}
  Evaluate-Upload "(async()=>{document.querySelector('.reg-footer .btn.primary').click();await new Promise(r=>setTimeout(r,200));document.querySelector('.reg-footer .btn.primary').click();await new Promise(r=>setTimeout(r,400));return JSON.stringify(fixtureRead())})()"
  $failed=Evaluate-Upload "(async()=>{window.fixtureFailSave=true;[...document.querySelectorAll('.reg-session-actions button')].find(x=>x.textContent==='Log out').click();await new Promise(r=>setTimeout(r,800));return JSON.stringify({route:window.fixtureRoute,logouts:window.fixtureLogouts||0,error:document.querySelector('.reg-submit-error')?.textContent})})()"
  $failed
  if(($failed|ConvertFrom-Json).logouts -ne 0 -or !(($failed|ConvertFrom-Json).error)){throw 'Failed save did not prevent logout'}
  $result=Evaluate-Upload "(async()=>{window.fixtureFailSave=false;[...document.querySelectorAll('.reg-session-actions button')].find(x=>x.textContent==='Log out').click();await new Promise(r=>setTimeout(r,800));return JSON.stringify({route:window.fixtureRoute,logouts:window.fixtureLogouts||0,saved:JSON.parse(sessionStorage.getItem('synthetic-last-save'))})})()"
  $result
  if(($result|ConvertFrom-Json).route -ne '/login?role=candidate' -or ($result|ConvertFrom-Json).saved.last_step -ne 2){throw 'Save and logout did not complete'}
} finally {
  if ($socketCheck) { $socketCheck.Dispose() }
  Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
