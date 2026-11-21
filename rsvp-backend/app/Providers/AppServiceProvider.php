<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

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
        /*
         * Guest limit per invitation, not per IP. Hundreds of guests can open
         * their links from the same venue wifi at the same time; each token
         * keeps its own budget, so one crowded network never locks everyone
         * else out. Requests without a token (the public event and attendance
         * pages) fall back to a generous per-IP bucket that still blocks abuse.
         */
        RateLimiter::for('guest', function (Request $request) {
            $token = (string) $request->route('token');

            return $token !== ''
                ? Limit::perMinute(60)->by('guest:'.sha1($token))
                : Limit::perMinute(300)->by('guest-ip:'.$request->ip());
        });
    }
}
