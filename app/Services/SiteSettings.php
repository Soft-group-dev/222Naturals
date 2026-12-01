<?php

namespace App\Services;

use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;

/**
 * @phpstan-type SiteProfile array{name: string, description: ?string, contact_phone: ?string, contact_email: ?string, support_hours: ?string, telegram_url: ?string, instagram_url: ?string, youtube_url: ?string}
 */
class SiteSettings
{
    /** @var SiteProfile|null */
    private ?array $profile = null;

    /** @return SiteProfile */
    public function profile(): array
    {
        if ($this->profile !== null) {
            return $this->profile;
        }

        $stored = DB::table('site_settings')->where('id', 1)->first();

        return $this->profile = $stored === null ? [
            'name' => Config::string('app.name'),
            'description' => 'O‘zbekistondagi tabiiy mahsulotlar, organik kosmetika va wellness xizmatlari rasmiy marketpleysi.',
            'contact_phone' => '+998 (78) 113-22-22',
            'contact_email' => null,
            'support_hours' => 'Har kuni: 09:00 – 21:00',
            'telegram_url' => 'https://t.me',
            'instagram_url' => 'https://instagram.com',
            'youtube_url' => 'https://youtube.com',
        ] : [
            'name' => $stored->name,
            'description' => $stored->description,
            'contact_phone' => $stored->contact_phone,
            'contact_email' => $stored->contact_email,
            'support_hours' => $stored->support_hours,
            'telegram_url' => $stored->telegram_url,
            'instagram_url' => $stored->instagram_url,
            'youtube_url' => $stored->youtube_url,
        ];
    }

    /** @param SiteProfile $profile */
    public function save(array $profile): void
    {
        $now = now();
        DB::table('site_settings')->upsert(
            [['id' => 1, ...$profile, 'created_at' => $now, 'updated_at' => $now]],
            ['id'],
            [...array_keys($profile), 'updated_at'],
        );

        $this->profile = $profile;
    }
}
