@extends('emails.layout')

@section('content')
    @if(!empty($heading))
        <h1 class="mail-heading" style="margin:0 0 16px;font:700 23px/1.35 Arial,sans-serif;color:#19243b">{{ $heading }}</h1>
    @endif
    <div style="word-break:break-word;overflow-wrap:anywhere">{!! nl2br(e($messageBody)) !!}</div>
    @if(!empty($actionUrl) && str_contains($messageBody, $actionUrl))
        @include('emails.action', ['showFallback' => false])
    @endif
@endsection
