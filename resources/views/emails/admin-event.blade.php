@extends('emails.layout')

@section('content')
    <h1 class="mail-heading" style="margin:0 0 16px;font:700 23px/1.35 Arial,sans-serif;color:#19243b">{{ $greeting ?: $subject }}</h1>
    @foreach($introLines as $line)
        <p style="margin:0 0 10px">{{ $line }}</p>
    @endforeach
    @include('emails.action')
    @foreach($outroLines as $line)
        <p style="margin:14px 0 0">{{ $line }}</p>
    @endforeach
@endsection
