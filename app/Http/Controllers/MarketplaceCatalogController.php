<?php

namespace App\Http\Controllers;

use App\Enums\MarketplacePermission as Ability;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductSku;
use App\Models\VendorProfile;
use App\Services\DisputeService;
use App\Services\MarketplaceCatalog;
use App\Services\MarketplaceModeration;
use App\Services\PricingCalculatorService;
use App\Support\MarketplaceMoney;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MarketplaceCatalogController extends Controller
{
    public function __construct(private MarketplaceCatalog $catalog) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'q' => 'nullable|string|max:100',
            'kind' => 'nullable|in:physical,digital,service',
            'category' => 'nullable|string|max:40',
            'min_price' => 'nullable|integer|min:0|max:999999999999',
            'max_price' => 'nullable|integer|min:0|max:999999999999',
        ]);
        $minPrice = $request->filled('min_price') ? $request->integer('min_price') : null;
        $maxPrice = $request->filled('max_price') ? $request->integer('max_price') : null;
        if ($minPrice !== null && $maxPrice !== null && $minPrice > $maxPrice) {
            throw ValidationException::withMessages(['max_price' => 'Yuqori narx quyi narxdan kichik bo‘lmasligi kerak.']);
        }

        return response()->json($this->catalog->published(
            $request->string('q')->toString(),
            $request->string('kind')->toString(),
            $request->string('category')->toString(),
            $minPrice,
            $maxPrice,
        ));
    }

    public function register(Request $request): JsonResponse
    {
        $request->validate(['company_name' => 'required|string|max:255']);

        return response()->json($this->catalog->registerVendor($this->authenticatedUser($request), $request->string('company_name')->toString()), 201);
    }

    public function submitKyb(Request $request, VendorProfile $vendor, MarketplaceModeration $moderation): Response
    {
        $request->validate([
            'license_number' => 'required|string|max:255',
            'factory_address' => 'required|string|max:2000',
            'files' => 'required|array|list|max:5',
            'files.*' => 'required|file|mimes:pdf,png,jpg,jpeg,webp|max:5120',
        ]);
        $moderation->submitKyb(
            $this->authenticatedUser($request), $vendor,
            $request->string('license_number')->toString(), $request->string('factory_address')->toString(), $this->uploadedDocuments($request),
        );

        return response()->noContent();
    }

    public function supplierProducts(Request $request, VendorProfile $vendor): JsonResponse
    {
        return response()->json($this->catalog->supplierProducts($this->authenticatedUser($request), $vendor));
    }

    public function submitProduct(Request $request, VendorProfile $vendor): JsonResponse
    {
        $data = $request->validate($this->productRules() + $this->skuRules() + ['sku_code' => ['required', 'string', 'max:64', Rule::unique('products', 'sku'), Rule::unique('product_skus')]]);

        return response()->json($this->catalog->submitProduct($this->authenticatedUser($request), $vendor, $data, $request->file('cover')), 201);
    }

    public function reviseProduct(Request $request, Product $product): JsonResponse
    {
        return response()->json($this->catalog->reviseProduct($this->authenticatedUser($request), $product, $request->validate($this->productRules()), $request->file('cover')));
    }

    public function productImage(Request $request, Product $product, string $file): StreamedResponse
    {
        $actor = $request->user();
        $canReview = $actor !== null && ($actor->can(Ability::ModerateProducts)
            || $actor->can(Ability::ManageProducts, $product->vendorProfile()->first()));

        return $this->catalog->productImage($product, $file, $canReview);
    }

    public function addSku(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate($this->skuRules() + ['sku_code' => ['required', 'string', 'max:64', Rule::unique('product_skus')]]);

        return response()->json($this->catalog->addSku($this->authenticatedUser($request), $product, $data), 201);
    }

    public function reviseSku(Request $request, ProductSku $sku): JsonResponse
    {
        return response()->json($this->catalog->reviseSku($this->authenticatedUser($request), $sku, $request->validate($this->skuRules())));
    }

    public function tiers(Request $request, ProductSku $sku): Response
    {
        $request->validate([
            'tiers' => 'present|array|list|max:30',
            'tiers.*.min_qty' => ['required', 'integer', 'min:1', 'max:'.PricingCalculatorService::MAX_QUANTITY],
            'tiers.*.max_qty' => ['nullable', 'integer', 'min:1', 'max:'.PricingCalculatorService::MAX_QUANTITY],
            'tiers.*.unit_price' => ['required', 'string', 'regex:'.MarketplaceMoney::FORMAT, 'gt:0'],
        ]);
        $tiers = [];
        foreach (array_keys($request->array('tiers')) as $index) {
            $tiers[] = [
                'min_qty' => $request->integer("tiers.$index.min_qty"),
                'max_qty' => $request->filled("tiers.$index.max_qty") ? $request->integer("tiers.$index.max_qty") : null,
                'unit_price' => $request->string("tiers.$index.unit_price")->toString(),
            ];
        }

        $this->catalog->replaceTiers($this->authenticatedUser($request), $sku, $tiers);

        return response()->noContent();
    }

    public function openDispute(Request $request, Order $order, DisputeService $disputes): JsonResponse
    {
        $request->validate([
            'reason' => 'required|string|max:2000',
            'note' => 'nullable|string|max:5000',
            'files' => 'sometimes|array|list|max:5',
            'files.*' => 'required|file|mimes:pdf,png,jpg,jpeg,webp|max:5120',
        ]);

        return response()->json($disputes->open(
            $this->authenticatedUser($request), $order, $request->string('reason')->toString(),
            $request->filled('note') ? $request->string('note')->toString() : null, $this->uploadedDocuments($request),
        ), 201);
    }

    /** @return array<string, list<string>> */
    private function productRules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'kind' => ['sometimes', 'required', 'in:physical,digital,service'],
            'category' => ['required', 'string', 'max:40', 'regex:/\A[a-z0-9_-]+\z/'],
            'description' => ['nullable', 'string', 'max:8000'],
            'cover' => ['sometimes', 'required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }

    /** @return array<string, list<string>> */
    private function skuRules(): array
    {
        return [
            'base_price' => ['required', 'string', 'regex:'.MarketplaceMoney::FORMAT, 'gt:0'],
            'currency' => ['required', 'string', 'regex:/\A[A-Z]{3}\z/'],
            'stock' => ['required', 'integer', 'min:0', 'max:'.PricingCalculatorService::MAX_QUANTITY],
            'attributes' => ['nullable', 'array', 'max:30'],
        ];
    }
}
