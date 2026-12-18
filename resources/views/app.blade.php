<!doctype html>
@php
    $websiteSeo = app(\App\Services\WebsiteSeo::class)->settings();
    $publicWebsite = preg_match('~\A(?:/|how-it-works|jobs(?:/[^/]+)?)\z~', request()->decodedPath()) === 1;
    $pageSeo = $publicWebsite ? $websiteSeo : [];
@endphp
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" data-public-website="{{ $publicWebsite ? 'true' : 'false' }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        @if(config('services.google_maps_browser_key'))
            <meta name="google-maps-browser-key" content="{{ config('services.google_maps_browser_key') }}">
        @endif
        <meta name="theme-color" content="#ffffff">

        <title @if(($pageSeo['title'] ?? '') !== '') data-website-title @endif>{{ ($pageSeo['title'] ?? '') !== '' ? $pageSeo['title'] : config('app.name', 'EXOWORK') }}</title>
        @if(!empty($pageSeo['description']))
            <meta name="description" content="{{ $pageSeo['description'] }}">
        @endif
        @if(!empty($pageSeo['keywords']))
            <meta name="keywords" content="{{ $pageSeo['keywords'] }}">
        @endif
        @if(!empty($websiteSeo['favicon_data']))
            <link rel="icon" type="image/png" href="{{ route('website-seo.favicon', ['v' => sha1($websiteSeo['favicon_data'])]) }}">
        @else
            <link rel="icon" type="image/png" href="{{ asset(\App\Services\WebsiteSeo::DEFAULT_FAVICON) }}">
        @endif

        <?php
            $homepageSections = [];
            // Second section disabled. Uncomment to restore the audience gateway.
            // $homepageSections['showRoleGateway'] = true;
        ?>
        <script>window.exoworkHomepage = {{ Illuminate\Support\Js::from($homepageSections) }};</script>
        @viteReactRefresh
        @vite('resources/js/main.jsx')
        @if(!empty($pageSeo['css']))
            <link rel="stylesheet" href="{{ route('website-seo.css') }}">
        @endif
        {!! $pageSeo['head'] ?? '' !!}
    </head>
    <body>
        {!! $pageSeo['body_start'] ?? '' !!}
        <div id="root"></div>
        {!! $pageSeo['footer'] ?? '' !!}
    </body>
</html>
