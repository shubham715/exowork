<?php

use App\Http\Middleware\ApplyCommunicationSettings;
use App\Http\Middleware\SetLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->encryptCookies(except: ['exowork_locale']);
        $middleware->trimStrings(except: [
            fn (\Illuminate\Http\Request $request) => $request->is('admin-api/website-seo', 'admin-api/website-seo/*'),
        ]);
        $middleware->prependToGroup('web', SetLocale::class);
        $middleware->prependToGroup('api', SetLocale::class);
        $middleware->append(ApplyCommunicationSettings::class);
        $middleware->appendToGroup('web', \App\Http\Middleware\GuardImpersonation::class);
        $middleware->appendToGroup('web', \App\Http\Middleware\TrackDemoSession::class);
        $middleware->prependToPriorityList(\Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests::class, \App\Http\Middleware\TrackDemoSession::class);
        $middleware->appendToGroup('web', \App\Http\Middleware\GuardBackendMember::class);
        $middleware->prependToPriorityList(\Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests::class, \App\Http\Middleware\GuardImpersonation::class);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
