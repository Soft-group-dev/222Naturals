<?php

namespace App\Http\Controllers;

use App\Enums\DisputeOutcome;
use App\Enums\ReviewStatus;
use App\Models\Dispute;
use App\Models\Product;
use App\Models\VendorProfile;
use App\Services\DisputeService;
use App\Services\MarketplaceDocuments;
use App\Services\MarketplaceModeration;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminModerationController extends Controller
{
    public function __construct(private MarketplaceModeration $moderation, private DisputeService $disputes) {}

    public function vendors(Request $request): JsonResponse
    {
        $request->validate(['status' => 'sometimes|required|in:all,pending,approved,rejected']);

        return response()->json($this->moderation->vendors($request->string('status', 'pending')->toString()));
    }

    public function reviewVendor(Request $request, VendorProfile $vendor): Response
    {
        $this->validateReview($request);
        $this->moderation->reviewVendor(
            $this->authenticatedUser($request), $vendor,
            ReviewStatus::from($request->string('decision')->toString()),
            $request->filled('note') ? $request->string('note')->toString() : null,
        );

        return response()->noContent();
    }

    public function vendorDocument(VendorProfile $vendor, int $index, MarketplaceDocuments $documents): StreamedResponse
    {
        return $documents->download($vendor->getAttribute('kyb_documents'), $index, 'kyb');
    }

    public function products(Request $request): JsonResponse
    {
        $request->validate(['status' => 'sometimes|required|in:all,pending,approved,rejected']);

        return response()->json($this->moderation->products($request->string('status', 'pending')->toString()));
    }

    public function reviewProduct(Request $request, Product $product): Response
    {
        $this->validateReview($request);
        $this->moderation->reviewProduct(
            $this->authenticatedUser($request), $product,
            ReviewStatus::from($request->string('decision')->toString()),
            $request->filled('note') ? $request->string('note')->toString() : null,
        );

        return response()->noContent();
    }

    public function disputes(Request $request): JsonResponse
    {
        $request->validate(['status' => 'sometimes|required|in:all,open,under_review,resolved']);

        return response()->json($this->disputes->queue($request->string('status', 'all')->toString()));
    }

    public function reviewDispute(Request $request, Dispute $dispute): Response
    {
        $this->disputes->startReview($this->authenticatedUser($request), $dispute);

        return response()->noContent();
    }

    public function resolveDispute(Request $request, Dispute $dispute): Response
    {
        $request->validate([
            'outcome' => ['required', Rule::enum(DisputeOutcome::class)],
            'decision' => ['required', 'string', 'max:5000'],
            'refund_ref' => ['required_if:outcome,refund', 'nullable', 'string', 'max:191'],
        ]);

        $this->disputes->resolve(
            $this->authenticatedUser($request), $dispute,
            DisputeOutcome::from($request->string('outcome')->toString()),
            $request->string('decision')->toString(),
            $request->filled('refund_ref') ? $request->string('refund_ref')->toString() : null,
        );

        return response()->noContent();
    }

    public function disputeDocument(Dispute $dispute, int $index, MarketplaceDocuments $documents): StreamedResponse
    {
        $evidence = $dispute->getAttribute('evidence');

        return $documents->download(is_array($evidence) ? ($evidence['files'] ?? null) : null, $index, 'disputes');
    }

    private function validateReview(Request $request): void
    {
        $request->validate([
            'decision' => ['required', 'in:approved,rejected'],
            'note' => ['required_if:decision,rejected', 'nullable', 'string', 'max:5000'],
        ]);
    }
}
