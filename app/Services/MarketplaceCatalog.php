<?php

namespace App\Services;

use App\Enums\MarketplacePermission as Ability;
use App\Enums\ReviewStatus;
use App\Models\Product;
use App\Models\ProductSku;
use App\Models\User;
use App\Models\VendorProfile;
use App\Support\MarketplaceMoney;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MarketplaceCatalog
{
    private const IMAGES = 'product-images';

    public function __construct(private MarketplaceDocuments $documents) {}

    /** @return LengthAwarePaginator<int, Product> */
    public function published(string $search, string $kind = '', string $category = '', ?int $minPrice = null, ?int $maxPrice = null): LengthAwarePaginator
    {
        $priceFilter = $minPrice !== null || $maxPrice !== null;
        $matchingSkus = static fn ($query) => $query->where('stock', '>', 0)
            ->when($priceFilter, fn ($query) => $query->where('currency', 'UZS'))
            ->when($minPrice !== null, fn ($query) => $query->where('base_price', '>=', $minPrice))
            ->when($maxPrice !== null, fn ($query) => $query->where('base_price', '<=', $maxPrice));

        return $this->publishedProducts()->select(['id', 'vendor_id', 'title', 'sku', 'kind', 'category', 'description', 'image'])
            ->with(['vendorProfile:id,company_name,is_verified', 'skus' => fn ($query) => $matchingSkus($query)
                ->select(['id', 'product_id', 'sku_code', 'attributes', 'base_price', 'currency', 'stock', 'image'])
                ->orderBy('id')])
            ->when($priceFilter, fn ($query) => $query->whereHas('skus', $matchingSkus))
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('title', 'like', '%'.$search.'%')
                ->orWhereHas('vendorProfile', fn ($query) => $query->where('company_name', 'like', '%'.$search.'%'))))
            ->when($kind !== '', fn ($query) => $query->where('kind', $kind))
            ->when($category !== '', fn ($query) => $query->where('category', $category))
            ->latest('id')->paginate(16);
    }

    /** @return list<string> */
    public function categories(): array
    {
        $categories = $this->publishedProducts()->distinct()->orderBy('category')->pluck('category')->all();

        return array_values(array_filter($categories, is_string(...)));
    }

    /** @return Builder<Product> */
    public function publishedProducts(): Builder
    {
        return Product::query()->where('status', 'Faol')->where('moderation_status', ReviewStatus::Approved->value)
            ->whereHas('vendorProfile.user', fn ($query) => $query->whereNull('blocked_at'))
            ->whereHas('skus', fn ($query) => $query->where('stock', '>', 0));
    }

    public function registerVendor(User $actor, string $company): VendorProfile
    {
        Gate::forUser($actor)->authorize(Ability::CreateVendorProfile);

        return DB::transaction(function () use ($actor, $company): VendorProfile {
            $actor = User::query()->whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $existing = $actor->vendorProfile()->withTrashed()->first();

            if ($existing === null) {
                return $actor->vendorProfile()->create(['company_name' => $company]);
            }

            if ($existing->trashed() || $existing->company_name !== $company) {
                throw ValidationException::withMessages(['company_name' => 'Bu akkaunt uchun sotuvchi profili allaqachon mavjud.']);
            }

            return $existing->makeHidden('kyb_documents');
        }, attempts: 3);
    }

    /** @return LengthAwarePaginator<int, Product> */
    public function supplierProducts(User $actor, VendorProfile $vendor): LengthAwarePaginator
    {
        Gate::forUser($actor)->authorize(Ability::ManageProducts, $vendor);

        return $vendor->products()->with('skus.tieredPricings')->latest('id')->paginate(20);
    }

    /** @param array<string, mixed> $data */
    public function submitProduct(User $actor, VendorProfile $vendor, array $data, ?UploadedFile $cover = null): Product
    {
        Gate::forUser($actor)->authorize(Ability::ManageProducts, $vendor);
        Gate::forUser($actor)->authorize(Ability::ManageSkus, $vendor);

        return $this->withCover($cover, fn (?string $file): Product => DB::transaction(function () use ($vendor, $data, $file): Product {
            $product = $vendor->products()->create([
                'sku' => $data['sku_code'],
                'title' => $data['title'],
                'kind' => $data['kind'] ?? 'physical',
                'category' => $data['category'],
                'vendor' => $vendor->company_name,
                'description' => $data['description'] ?? null,
            ]);
            if ($file !== null) {
                $product->update(['image' => $this->imageUrl($product, $file)]);
            }
            $product->skus()->create([
                'sku_code' => $data['sku_code'],
                'base_price' => $this->skuPrice($data['base_price']),
                'currency' => $data['currency'],
                'stock' => $data['stock'],
            ]);

            return $product->load('skus');
        }, attempts: 3));
    }

    /** @param array<string, mixed> $data */
    public function reviseProduct(User $actor, Product $product, array $data, ?UploadedFile $cover = null): Product
    {
        Gate::forUser($actor)->authorize(Ability::ManageProducts, $product->vendorProfile()->first());
        unset($data['cover']);

        [$product, $previousImage] = $this->withCover($cover, fn (?string $file): array => DB::transaction(function () use ($actor, $product, $data, $file): array {
            $product = Product::query()->whereKey($product->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize(Ability::ManageProducts, $product->vendorProfile()->first());
            $previousImage = null;
            if ($file !== null) {
                $previousImage = $product->image;
                $data['image'] = $this->imageUrl($product, $file);
            }
            $product->fill($data)->forceFill([
                'moderation_status' => ReviewStatus::Pending->value, 'moderation_note' => null, 'reviewed_at' => null, 'reviewed_by' => null,
            ])->save();

            return [$product, $previousImage];
        }, attempts: 3));

        if (is_string($previousImage) && $previousImage === $this->imageUrl($product, basename($previousImage))
            && $previousImage !== $product->image) {
            Storage::disk('local')->delete('marketplace/'.self::IMAGES.'/'.basename($previousImage));
        }

        return $product;
    }

    public function productImage(Product $product, string $file, bool $canReview): StreamedResponse
    {
        abort_unless($product->image === $this->imageUrl($product, $file), 404);
        abort_unless($canReview || ($product->status === 'Faol'
            && $product->moderation_status === ReviewStatus::Approved->value
            && $product->vendorProfile()->whereHas('user', fn ($query) => $query->whereNull('blocked_at'))->exists()), 404);

        $disk = Storage::disk('local');
        $path = 'marketplace/'.self::IMAGES.'/'.$file;
        abort_unless($disk->exists($path), 404);

        return $disk->response($path, $file, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    private function imageUrl(Product $product, string $file): string
    {
        return route('marketplace.products.image', ['product' => $product, 'file' => $file], absolute: false);
    }

    /**
     * @template T
     *
     * @param  Closure(?string): T  $save
     * @return T
     */
    private function withCover(?UploadedFile $cover, Closure $save): mixed
    {
        return $cover === null ? $save(null) : $this->documents->store(
            [$cover], self::IMAGES, fn (array $files) => $save(basename($files[0]['path'])), 'cover',
        );
    }

    /** @param array<string, mixed> $data */
    public function addSku(User $actor, Product $product, array $data): ProductSku
    {
        Gate::forUser($actor)->authorize(Ability::ManageSkus, $product->vendorProfile()->first());

        $data['base_price'] = $this->skuPrice($data['base_price']);

        return DB::transaction(fn (): ProductSku => $product->skus()->create($data));
    }

    /** @param array<string, mixed> $data */
    public function reviseSku(User $actor, ProductSku $sku, array $data): ProductSku
    {
        return DB::transaction(function () use ($actor, $sku, $data): ProductSku {
            $sku = ProductSku::query()->whereKey($sku->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize(Ability::ManageSkus, $sku->product()->firstOrFail()->vendorProfile()->first());
            $sku->update([...$data, 'base_price' => $this->skuPrice($data['base_price'])]);

            return $sku;
        }, attempts: 3);
    }

    /** @param list<array{min_qty: int, max_qty?: int|null, unit_price: string}> $tiers */
    public function replaceTiers(User $actor, ProductSku $sku, array $tiers): void
    {
        usort($tiers, fn (array $first, array $second): int => $first['min_qty'] <=> $second['min_qty']);
        $previousMax = 0;
        foreach ($tiers as $tier) {
            $min = $tier['min_qty'];
            $max = $tier['max_qty'] ?? PricingCalculatorService::MAX_QUANTITY;

            if ($min <= $previousMax || $max < $min || MarketplaceMoney::parse($tier['unit_price'], 'tiers')->isZero()) {
                throw ValidationException::withMessages(['tiers' => 'Narx pog‘onalari kesishmasligi, narx va miqdorlar yaroqli bo‘lishi kerak.']);
            }

            $previousMax = $max;
        }

        DB::transaction(function () use ($actor, $sku, $tiers): void {
            $sku = ProductSku::query()->whereKey($sku->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize(Ability::ManageTieredPricing, $sku->product()->firstOrFail()->vendorProfile()->first());
            $sku->tieredPricings()->whereNotIn('min_qty', array_column($tiers, 'min_qty'))->delete();

            foreach ($tiers as $tier) {
                $pricing = $sku->tieredPricings()->withTrashed()->firstOrNew(['min_qty' => $tier['min_qty']]);
                $pricing->forceFill([
                    'max_qty' => $tier['max_qty'] ?? null, 'unit_price' => $tier['unit_price'], 'deleted_at' => null,
                ])->save();
            }
        }, attempts: 3);
    }

    private function skuPrice(mixed $value): string
    {
        if (! is_string($value) || ($price = MarketplaceMoney::parse($value, 'base_price'))->isZero()) {
            throw ValidationException::withMessages(['base_price' => 'Narx noldan katta bo‘lishi kerak.']);
        }

        return (string) $price;
    }
}
