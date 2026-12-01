<?php

namespace App\Support;

use Illuminate\Http\Request;

final class ReviewLoginDestination
{
    public const SESSION_KEY = 'storefront.review_destination';

    public static function remember(Request $request): void
    {
        $request->session()->forget(self::SESSION_KEY);

        $review = $request->query('review');
        if (! is_string($review) || ! preg_match('/\Acatalog-[1-9][0-9]{0,17}\z/', $review)) {
            return;
        }

        $query = ['review' => $review];
        $search = $request->query('q');
        if (is_string($search) && mb_strlen($search) <= 100 && $search !== '') {
            $query['q'] = $search;
        }

        $page = $request->query('page');
        if (is_string($page) && preg_match('/\A[1-9][0-9]{0,8}\z/', $page)) {
            $query['page'] = $page;
        }

        $kind = $request->query('kind');
        if (in_array($kind, ['physical', 'digital', 'service'], true)) {
            $query['kind'] = $kind;
        }

        $category = $request->query('category');
        if (is_string($category) && preg_match('/\A[a-z0-9_-]{1,40}\z/', $category)) {
            $query['category'] = $category;
        }

        $fromSearch = $request->query('from') === 'search';
        if ($fromSearch) {
            foreach (['min_price', 'max_price'] as $bound) {
                $price = $request->query($bound);
                if (is_string($price) && preg_match('/\A[0-9]{1,12}\z/', $price)) {
                    $query[$bound] = $price;
                }
            }
        }

        // Match the query order in Inertia's page URL so it retains the fragment.
        ksort($query);
        $url = route($fromSearch ? 'search' : 'home', $query, absolute: false).'#shop';

        $request->session()->put(self::SESSION_KEY, $url);
    }
}
