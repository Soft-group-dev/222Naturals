<?php

namespace App\Http\Controllers;

use App\Models\ProductReview;
use App\Services\MarketplaceCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ProductReviewController extends Controller
{
    public function __construct(private readonly MarketplaceCatalog $catalog) {}

    public function index(Request $request, string $product): JsonResponse
    {
        $this->ensureProductIsPublic($product, $request->routeIs('marketplace.service-reviews.*'));

        $reviews = ProductReview::query()->where('product_key', $product);
        $mine = $request->user() === null ? null : (clone $reviews)
            ->where('user_id', $this->authenticatedUser($request)->id)->first(['rating', 'comment']);
        $count = (clone $reviews)->count();
        $average = $count === 0 ? null : round((float) (clone $reviews)->avg('rating'), 1);

        return response()->json([
            'average' => $average,
            'count' => $count,
            'mine' => $mine,
            'comments' => $reviews->whereNotNull('comment')->latest('updated_at')->orderByDesc('id')
                ->paginate(6, ['id', 'rating', 'comment']),
        ]);
    }

    public function update(Request $request, string $product): Response
    {
        $this->ensureProductIsPublic($product, $request->routeIs('marketplace.service-reviews.*'));
        $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ], [
            'rating.required' => 'Baho bering.',
            'rating.integer' => 'Bahoni 1 dan 5 gacha tanlang.',
            'rating.between' => 'Bahoni 1 dan 5 gacha tanlang.',
            'comment.max' => 'Izoh 1000 belgidan oshmasligi kerak.',
        ]);

        ProductReview::query()->upsert([[
            'product_key' => $product,
            'user_id' => $this->authenticatedUser($request)->id,
            'rating' => $request->integer('rating'),
            'comment' => $request->filled('comment') ? $request->string('comment')->toString() : null,
        ]], ['product_key', 'user_id'], ['rating', 'comment']);

        return response()->noContent();
    }

    private function ensureProductIsPublic(string $product, bool $servicesOnly): void
    {
        $id = substr($product, strlen('catalog-'));

        abort_unless($this->catalog->publishedProducts()
            ->when($servicesOnly, fn ($query) => $query->where('kind', 'service'))
            ->whereKey($id)->exists(), 404);
    }
}
