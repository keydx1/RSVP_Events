<?php

namespace App\Providers;

use App\Models\User;
use App\Support\FrontendUrl;
use Illuminate\Auth\Notifications\ResetPassword;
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
        // The reset email links to the SPA page, which reads the token and email
        // from the query string. Laravel's default would use a password.reset
        // route on the API host, which does not exist.
        ResetPassword::createUrlUsing(function (User $user, string $token) {
            return FrontendUrl::to('/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]));
        });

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
