<?php

namespace App\Http\Responses;

use App\Support\ReviewLoginDestination;
use Illuminate\Contracts\Support\Responsable;
use Laravel\Fortify\Contracts\LoginResponse;
use Laravel\Fortify\Contracts\RegisterResponse;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse;
use Laravel\Passkeys\Contracts\PasskeyLoginResponse;
use Symfony\Component\HttpFoundation\Response;

class StorefrontAuthenticationResponse implements LoginResponse, PasskeyLoginResponse, RegisterResponse, TwoFactorLoginResponse
{
    public function __construct(private readonly Responsable $response) {}

    public function toResponse($request): Response
    {
        $destination = $request->session()->pull(ReviewLoginDestination::SESSION_KEY);
        $request->session()->forget('url.intended');

        if (is_string($destination) && str_ends_with($destination, '#shop')) {
            $request->session()->put('url.intended', $destination);
        }

        try {
            return $this->response->toResponse($request);
        } finally {
            $request->session()->forget('url.intended');
        }
    }
}
