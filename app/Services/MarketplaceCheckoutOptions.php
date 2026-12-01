<?php

namespace App\Services;

class MarketplaceCheckoutOptions
{
    /** @return array<string, bool> */
    public function paymentMethods(): array
    {
        return [
            'invoice' => true,
            'bank_transfer' => $this->bankDetails() !== null,
            'payme' => (bool) config('marketplace.checkout.payme_enabled'),
            'click' => (bool) config('marketplace.checkout.click_enabled'),
        ];
    }

    public function bankDetails(): ?string
    {
        return trim((string) config('marketplace.checkout.bank_details')) ?: null;
    }

    public function pickupAddress(): ?string
    {
        $address = trim((string) config('marketplace.checkout.pickup_address'));

        return $address !== '' && mb_strlen($address) <= 255 ? $address : null;
    }

    public function providerHost(string $method): ?string
    {
        return match ($method) {
            'payme' => 'checkout.paycom.uz',
            'click' => 'my.click.uz',
            default => null,
        };
    }
}
