<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $preference = $request->cookie('exowork_locale');
        app()->setLocale(in_array($preference, ['en', 'hi'], true) ? $preference : 'en');

        return $next($request);
    }
}
