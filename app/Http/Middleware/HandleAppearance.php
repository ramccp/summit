<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\View;
use Symfony\Component\HttpFoundation\Response;

class HandleAppearance
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        View::share('appearance', in_array($request->cookie('appearance'), ['dawn', 'day', 'dusk', 'night'], true) ? $request->cookie('appearance') : 'auto');

        return $next($request);
    }
}
