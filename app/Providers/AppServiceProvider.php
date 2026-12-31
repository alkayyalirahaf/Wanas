<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Database\Eloquent\Relations\Relation;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Relation::morphMap([
            'user' => \App\Models\User::class,
            'event' => \App\Models\Event::class,
            'group' => \App\Models\Group::class,
            'specialist' => \App\Models\Specialist::class,
            'review' => \App\Models\Review::class,
        ]);
    }
}
