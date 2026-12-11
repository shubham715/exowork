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
  $null=Invoke-CheckCdp 1 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/employer-registration-check.html'}
  Start-Sleep -Seconds 4
  $null=Invoke-CheckCdp 2 'Page.navigate' @{url='file:///C:/xampp/htdocs/exowork/app/tmp/employer-registration-check.html'}
  Start-Sleep -Seconds 4
  Evaluate-Upload "JSON.stringify(fixtureRead())"
  foreach($size in @(@{width=1280;height=1000;name='desktop'},@{width=390;height=900;name='mobile'})){
    $null=Invoke-CheckCdp 4 'Emulation.setDeviceMetricsOverride' @{width=$size.width;height=$size.height;deviceScaleFactor=1;mobile=($size.name -eq 'mobile')}
    $state=Evaluate-Upload "JSON.stringify(fixtureRead())"
    $state
    if(($state|ConvertFrom-Json).overflow -or ($state|ConvertFrom-Json).banner -or ($state|ConvertFrom-Json).inputHeight -ne 42){throw 'Layout check failed'}
    $shot=Invoke-CheckCdp 5 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
    [IO.File]::WriteAllBytes(($PWD.Path+'/tmp/employer-registration-'+$size.name+'.png'),[Convert]::FromBase64String($shot.result.data))
  }
  Evaluate-Upload "(()=>{const set=(name,value)=>{const e=document.querySelector('input[name='+name+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};set('account_name','Synthetic Employer');set('email','synthetic@example.com');set('password','SyntheticPass123');return true})()"
  Start-Sleep -Milliseconds 300
  Evaluate-Upload "document.querySelector('.employer-create-account').click()"
  Start-Sleep -Milliseconds 300
  $state=Evaluate-Upload "JSON.stringify(fixtureRead())"
  $state
  if(($state|ConvertFrom-Json).heading -ne 'Tell us about your company'){throw 'Continue did not advance'}
  foreach($size in @(@{width=1280;height=1000;name='desktop'},@{width=390;height=900;name='mobile'})){
    $null=Invoke-CheckCdp 4 'Emulation.setDeviceMetricsOverride' @{width=$size.width;height=$size.height;deviceScaleFactor=1;mobile=($size.name -eq 'mobile')}
    $state=Evaluate-Upload "JSON.stringify(fixtureRead())"
    $state
    if(($state|ConvertFrom-Json).overflow){throw 'Company overflow'}
    $shot=Invoke-CheckCdp 5 'Page.captureScreenshot' @{format='png';captureBeyondViewport=$true}
    [IO.File]::WriteAllBytes(($PWD.Path+'/tmp/employer-company-'+$size.name+'.png'),[Convert]::FromBase64String($shot.result.data))
  }
  Evaluate-Upload "document.querySelector('.employer-signup-footer .ghost').click()"
  Start-Sleep -Milliseconds 300
  $name=Evaluate-Upload "document.querySelector('input[name=account_name]').value"
  if($name -ne 'Synthetic Employer'){throw 'Back lost entered data'}
} finally {
 if($socketCheck){$socketCheck.Dispose()}
 Stop-Process -Id $chromeCheck.Id -ErrorAction SilentlyContinue
}
