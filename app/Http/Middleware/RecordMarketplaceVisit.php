<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class RecordMarketplaceVisit
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($request->isMethod('GET')
            && $response->isSuccessful()
            && $request->hasSession()
            && ! str_contains($request->header('Purpose', '').' '.$request->header('Sec-Purpose', ''), 'prefetch')) {
            $bucket = now('UTC')->startOfHour()->toDateTimeString();
            $session = $request->session();

            if ($session->get('marketplace_visit_bucket') !== $bucket) {
                rescue(function () use ($bucket, $session): void {
                    DB::table('marketplace_visit_hours')->insertOrIgnore([
                        'bucket_at' => $bucket,
                        'visitor_key' => hash_hmac('sha256', $session->getId().'|'.$bucket, config('app.key')),
                    ]);
                    $session->put('marketplace_visit_bucket', $bucket);
                });
            }
        }

        return $response;
    }
}
