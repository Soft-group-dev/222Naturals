<?php

namespace App\Services;

use App\Enums\DisputeOutcome;
use App\Enums\DisputeStatus;
use App\Enums\EscrowStatus;
use App\Enums\MarketplacePermission as Ability;
use App\Enums\OrderStatus;
use App\Models\Dispute;
use App\Models\Order;
use App\Models\ProductSku;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class DisputeService
{
    public function __construct(private OrderEscrowService $orders, private MarketplaceDocuments $documents) {}

    /** @return LengthAwarePaginator<int, Dispute> */
    public function queue(string $status): LengthAwarePaginator
    {
        return Dispute::query()->with([
            'opener:id,name', 'order:id,order_code,vendor_id,buyer_id,total_amount,currency,status',
            'order.vendor:id,company_name', 'order.escrowTransaction:id,order_id,amount,status,gateway_ref,refund_ref',
        ])->when($status !== 'all', fn ($query) => $query->where('status', $status))
            ->latest('id')->paginate(20)->through(fn (Dispute $dispute) => $this->present($dispute));
    }

    /** @param list<UploadedFile> $files */
    public function open(User $opener, Order $order, string $reason, ?string $note, array $files): Dispute
    {
        $this->authorizeParticipant($opener, $order);

        return $this->documents->store($files, 'disputes', fn (array $documents): Dispute => DB::transaction(function () use ($opener, $order, $reason, $note, $documents): Dispute {
            $order = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $this->authorizeParticipant($opener, $order);
            $escrow = $order->escrowTransaction()->first();

            if (
                $escrow?->status !== EscrowStatus::Held || $escrow->held_at === null
                || ! in_array($order->status, [
                    OrderStatus::EscrowHeld->value, OrderStatus::InProduction->value, OrderStatus::Shipped->value, OrderStatus::Delivered->value,
                ], true)
                || $order->disputes()->where('status', '!=', DisputeStatus::Resolved->value)->exists()
            ) {
                throw ValidationException::withMessages(['order' => 'Bu buyurtma uchun nizo ochib bo‘lmaydi.']);
            }

            $dispute = $order->disputes()->create([
                'opened_by' => $opener->id,
                'reason' => $reason,
                'evidence' => ['note' => $note, 'files' => $documents],
                'previous_order_status' => $order->status,
            ]);
            $order->update(['status' => OrderStatus::Disputed]);

            return $this->present($dispute);
        }, attempts: 3));
    }

    public function startReview(User $reviewer, Dispute $dispute): void
    {
        Gate::forUser($reviewer)->authorize(Ability::ResolveDisputes);

        DB::transaction(function () use ($dispute): void {
            $dispute = Dispute::query()->whereKey($dispute->id)->lockForUpdate()->firstOrFail();

            if ($dispute->status->value === DisputeStatus::Open->value) {
                $dispute->update(['status' => DisputeStatus::UnderReview]);
            }
        }, attempts: 3);
    }

    public function resolve(User $reviewer, Dispute $dispute, DisputeOutcome $outcome, string $decision, ?string $reference): void
    {
        Gate::forUser($reviewer)->authorize(Ability::ResolveDisputes);

        try {
            DB::transaction(function () use ($reviewer, $dispute, $outcome, $decision, $reference): void {
                $order = Order::query()->whereKey($dispute->order_id)->lockForUpdate()->firstOrFail();
                $dispute = $order->disputes()->whereKey($dispute->id)->lockForUpdate()->firstOrFail();
                $escrow = $order->escrowTransaction()->firstOrFail();

                if ($dispute->status->value === DisputeStatus::Resolved->value && $dispute->outcome === $outcome->value
                    && ($outcome === DisputeOutcome::Release || $escrow->refund_ref === $reference)) {
                    return;
                }

                if ($order->status !== OrderStatus::Disputed->value || $dispute->status->value === DisputeStatus::Resolved->value
                    || $escrow->status !== EscrowStatus::Held || $escrow->held_at === null || $order->total_amount !== $escrow->amount) {
                    throw ValidationException::withMessages(['outcome' => 'Bu nizo uchun faol eskrou mablag‘i mavjud emas.']);
                }

                if ($outcome === DisputeOutcome::Release) {
                    $this->orders->settleHeldFunds($order, $escrow);
                } else {
                    if ($reference === null || trim($reference) === '' || strlen($reference) > 191) {
                        throw ValidationException::withMessages(['refund_ref' => 'Tasdiqlangan qaytarim identifikatorini kiriting.']);
                    }

                    $this->restoreUnshippedStock($order, $dispute->previous_order_status);
                    $escrow->update(['status' => EscrowStatus::Refunded, 'refunded_at' => now(), 'refund_ref' => $reference]);
                    $order->update(['status' => OrderStatus::Refunded]);
                }

                $dispute->update([
                    'status' => DisputeStatus::Resolved,
                    'outcome' => $outcome->value,
                    'admin_decision' => $decision,
                    'resolved_by' => $reviewer->id,
                    'resolved_at' => now(),
                ]);
            }, attempts: 3);
        } catch (UniqueConstraintViolationException $error) {
            if ($outcome !== DisputeOutcome::Refund) {
                throw $error;
            }

            throw ValidationException::withMessages(['refund_ref' => 'Bu qaytarim identifikatori avval ishlatilgan.']);
        }
    }

    private function present(Dispute $dispute): Dispute
    {
        $evidence = $dispute->getAttribute('evidence');
        $dispute->makeHidden('evidence');
        $dispute->setAttribute('evidence_note', is_array($evidence) ? ($evidence['note'] ?? null) : null);
        $dispute->setAttribute('documents', $this->documents->names(is_array($evidence) ? ($evidence['files'] ?? null) : null));

        return $dispute;
    }

    private function authorizeParticipant(User $actor, Order $order): void
    {
        if ($order->buyer_id !== $actor->id) {
            Gate::forUser($actor)->authorize(Ability::ManageVendorOrders, $order->vendor()->first());
        }
    }

    private function restoreUnshippedStock(Order $order, ?string $previousStatus): void
    {
        if (! in_array($previousStatus, [OrderStatus::EscrowHeld->value, OrderStatus::InProduction->value], true)) {
            return;
        }

        foreach ($order->items()->whereNotNull('product_sku_id')->orderBy('product_sku_id')->get() as $item) {
            ProductSku::withTrashed()->whereKey($item->product_sku_id)->increment('stock', $item->quantity);
        }
    }
}
