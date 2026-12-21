@extends('emails.layout')

@section('content')
    <p style="margin:0 0 18px;color:#344054;font-size:16px">{{ $intro }}</p>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
        <tr><td bgcolor="#edf1ff" style="border-left:4px solid #315be8;border-radius:8px;padding:18px 20px">
            <h1 class="mail-heading" style="margin:0;font:700 23px/1.35 Arial,sans-serif;color:#19243b">{{ $job->title }}</h1>
            @if($details)
                <p style="margin:8px 0 0;font:400 14px/1.55 Arial,sans-serif;color:#475467">{{ $details }}</p>
            @endif
        </td></tr>
    </table>
    @if($job->description)
        <p style="margin:20px 0 0">{!! nl2br(e($job->description)) !!}</p>
    @endif
    @include('emails.action', ['actionUrl' => $url, 'actionText' => __('outgoing.apply')])
@endsection
