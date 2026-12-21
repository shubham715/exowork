@extends('emails.layout')

@section('content')
    <h1 class="mail-heading" style="margin:0 0 16px;font:700 23px/1.35 Arial,sans-serif;color:#19243b">{{ __('outgoing.invitation') }}</h1>
    <p>{{ __('outgoing.invited', ['center' => $partnerName ? __('outgoing.partner', ['center' => $centerName, 'partner' => $partnerName]) : $centerName]) }}</p>
    <p>{{ __('outgoing.training') }}</p>
    @include('emails.action', ['actionUrl' => $registrationUrl, 'actionText' => __('outgoing.register')])
    <p style="margin:20px 0 0;color:#667085;font-size:13px">{{ __('outgoing.unexpected') }}</p>
@endsection
