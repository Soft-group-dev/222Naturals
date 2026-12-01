<?php

namespace App\Http\Controllers;

use App\Models\Rfq;
use App\Models\RfqQuotation;
use App\Models\VendorProfile;
use App\Services\PricingCalculatorService;
use App\Services\RfqService;
use App\Support\MarketplaceMoney;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MarketplaceRfqController extends Controller
{
    public function __construct(private RfqService $rfqs) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->rfqs->buyerRequests($this->authenticatedUser($request)));
    }

    public function available(Request $request, VendorProfile $vendor): JsonResponse
    {
        return response()->json($this->rfqs->supplierRequests($this->authenticatedUser($request), $vendor));
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'specifications' => ['present', 'array', 'max:50'],
            'quantity' => ['required', 'integer', 'min:1', 'max:'.PricingCalculatorService::MAX_QUANTITY],
            'deadline' => ['required', 'string', 'date', 'after:now'],
            'currency' => ['sometimes', 'required', 'string', 'regex:/\A[A-Z]{3}\z/'],
            'target_price' => ['nullable', 'string', 'regex:'.MarketplaceMoney::FORMAT],
        ]);

        $rfq = $this->rfqs->create(
            $this->authenticatedUser($request),
            $request->string('title')->toString(),
            $request->array('specifications'),
            $request->integer('quantity'),
            CarbonImmutable::parse($request->string('deadline')->toString())->utc(),
            $request->string('currency', 'UZS')->toString(),
            $request->filled('target_price') ? $request->string('target_price')->toString() : null,
        );

        return response()->json($rfq, 201);
    }

    public function quotations(Request $request, Rfq $rfq): JsonResponse
    {
        return response()->json($this->rfqs->quotationsForBuyer($this->authenticatedUser($request), $rfq));
    }

    public function submit(Request $request, VendorProfile $vendor, Rfq $rfq): JsonResponse
    {
        $request->validate([
            'offered_price' => ['required', 'string', 'regex:'.MarketplaceMoney::FORMAT],
            'delivery_days' => ['required', 'integer', 'min:1', 'max:'.PricingCalculatorService::MAX_QUANTITY],
            'notes' => ['nullable', 'string', 'max:5000'],
        ]);

        $quotation = $this->rfqs->submitQuotation(
            $this->authenticatedUser($request), $vendor, $rfq,
            $request->string('offered_price')->toString(), $request->integer('delivery_days'),
            $request->filled('notes') ? $request->string('notes')->toString() : null,
        );

        return response()->json($quotation, 201);
    }

    public function accept(Request $request, Rfq $rfq, RfqQuotation $quotation): JsonResponse
    {
        $order = $this->rfqs->acceptQuotation($this->authenticatedUser($request), $rfq, $quotation);

        return response()->json($order->load('items'), 201);
    }
}
