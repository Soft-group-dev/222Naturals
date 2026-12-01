<?php

namespace App\Services;

use App\Enums\MarketplacePermission as Ability;
use App\Enums\ReviewStatus;
use App\Models\Product;
use App\Models\User;
use App\Models\VendorProfile;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class MarketplaceModeration
{
    public function __construct(private MarketplaceDocuments $documents) {}

    /** @return LengthAwarePaginator<int, VendorProfile> */
    public function vendors(string $status): LengthAwarePaginator
    {
        return VendorProfile::query()
            ->with('user:id,name,email')
            ->when($status !== 'all', fn ($query) => $query->where('kyb_status', $status))
            ->latest('id')->paginate(20)->through(fn (VendorProfile $vendor) => $vendor
            ->makeHidden('kyb_documents')->setAttribute('documents', $this->documents->names($vendor->getAttribute('kyb_documents'))));
    }

    /** @return LengthAwarePaginator<int, Product> */
    public function products(string $status): LengthAwarePaginator
    {
        return Product::query()->select(['id', 'vendor_id', 'title', 'sku', 'vendor', 'category', 'description', 'image', 'moderation_status', 'moderation_note', 'reviewed_at'])
            ->with('vendorProfile:id,company_name')
            ->when($status !== 'all', fn ($query) => $query->where('moderation_status', $status))
            ->latest('id')->paginate(20);
    }

    /** @param list<UploadedFile> $files */
    public function submitKyb(User $actor, VendorProfile $vendor, string $license, string $address, array $files): void
    {
        Gate::forUser($actor)->authorize(Ability::SubmitVendorKyb, $vendor);

        $this->documents->store($files, 'kyb', fn (array $documents) => DB::transaction(function () use ($actor, $vendor, $license, $address, $documents): void {
            $vendor = VendorProfile::query()->whereKey($vendor->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor)->authorize(Ability::SubmitVendorKyb, $vendor);
            $vendor->forceFill([
                'license_number' => $license,
                'factory_address' => $address,
                'is_verified' => false,
                'kyb_status' => ReviewStatus::Pending->value,
                'kyb_documents' => $documents,
                'kyb_note' => null,
                'reviewed_by' => null,
                'reviewed_at' => null,
            ])->save();
        }, attempts: 3));
    }

    public function reviewVendor(User $reviewer, VendorProfile $vendor, ReviewStatus $decision, ?string $note): void
    {
        Gate::forUser($reviewer)->authorize(Ability::ReviewVendorKyb);

        DB::transaction(function () use ($reviewer, $vendor, $decision, $note): void {
            $vendor = VendorProfile::query()->whereKey($vendor->id)->lockForUpdate()->firstOrFail();
            $this->validateDecision($vendor->kyb_status, $decision, $note);

            if ($decision === ReviewStatus::Approved && ($vendor->license_number === null
                || $this->documents->names($vendor->getAttribute('kyb_documents')) === [])) {
                throw ValidationException::withMessages(['documents' => 'Tasdiqlash uchun litsenziya va uning hujjatlari kerak.']);
            }

            $vendor->forceFill([
                'kyb_status' => $decision->value,
                'is_verified' => $decision === ReviewStatus::Approved,
                'kyb_note' => $note,
                'reviewed_by' => $reviewer->id,
                'reviewed_at' => now(),
            ])->save();
        }, attempts: 3);
    }

    public function reviewProduct(User $reviewer, Product $product, ReviewStatus $decision, ?string $note): void
    {
        Gate::forUser($reviewer)->authorize(Ability::ModerateProducts);

        DB::transaction(function () use ($reviewer, $product, $decision, $note): void {
            $product = Product::query()->whereKey($product->id)->lockForUpdate()->firstOrFail();
            $this->validateDecision($product->moderation_status, $decision, $note);

            $product->forceFill([
                'moderation_status' => $decision->value,
                'moderation_note' => $note,
                'reviewed_by' => $reviewer->id,
                'reviewed_at' => now(),
            ])->save();
        }, attempts: 3);
    }

    private function validateDecision(string $current, ReviewStatus $decision, ?string $note): void
    {
        if ($current !== ReviewStatus::Pending->value || $decision === ReviewStatus::Pending) {
            throw ValidationException::withMessages(['decision' => 'Faqat navbatdagi ariza ko‘rib chiqiladi.']);
        }

        if ($decision === ReviewStatus::Rejected && trim($note ?? '') === '') {
            throw ValidationException::withMessages(['note' => 'Rad etish sababini kiriting.']);
        }
    }
}
