$root = $PSScriptRoot
$server = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
$server.Start()
Start-Process "http://127.0.0.1:$($server.LocalEndpoint.Port)/"
while ($true) {
  $client = $server.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $stream.ReadTimeout = 3000
    $reader = [IO.StreamReader]::new($stream)
    $line = $reader.ReadLine()
    $path = ($line.Split(' ')[1] -split '\?')[0].TrimStart('/')
    if (!$path) { $path = 'index.html' }
    if ($path -notmatch '^[a-zA-Z0-9_./-]+$' -or $path.Contains('..')) { throw 'Invalid path' }
    $file = Join-Path $root $path
    $status = '200 OK'
    $mime = switch ([IO.Path]::GetExtension($file)) { '.png' {'image/png'} '.css' {'text/css; charset=utf-8'} '.js' {'text/javascript'} '.mjs' {'text/javascript'} '.html' {'text/html; charset=utf-8'} '.wasm' {'application/wasm'} default {'application/octet-stream'} }
    if ([IO.File]::Exists($file)) { $data = [IO.File]::ReadAllBytes($file) } else { $data = [byte[]]@(); $status = '404 Not Found' }
    $header = [Text.Encoding]::ASCII.GetBytes("HTTP/1.1 $status`r`nContent-Type: $mime`r`nContent-Length: $($data.Length)`r`nConnection: close`r`n`r`n")
    $stream.Write($header,0,$header.Length)
    $stream.Write($data,0,$data.Length)
  } catch { } finally { $client.Close() }
}
