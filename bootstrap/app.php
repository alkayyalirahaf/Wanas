<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__ . '/../routes/web.php',
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',

    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->statefulApi();
        $middleware->alias([
            'admin' => \App\Http\Middleware\EnsureAdmin::class,
            'specialist' => \App\Http\Middleware\EnsureSpecialist::class,
            'facilitator' => \App\Http\Middleware\EnsureFacilitator::class,
            'member' => \App\Http\Middleware\EnsureMember::class,
            

        ]);


    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
