<?php

namespace Tests\Feature;

use App\Enums\DisputeStatus;
use App\Enums\EscrowStatus;
use App\Enums\Incoterm;
use App\Enums\OrderStatus;
use App\Enums\RfqQuotationStatus;
use App\Enums\RfqStatus;
use App\Models\Order;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MarketplaceSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_marketplace_records_are_connected_and_preserve_order_history(): void
    {
        $supplier = User::factory()->create();
        $vendor = $supplier->vendorProfile()->create(['company_name' => 'Factory']);
        $staffUser = User::factory()->create();
        $member = $vendor->subAccounts()->create([
            'user_id' => $staffUser->id,
            'role_title' => 'Operator',
            'permissions' => ['orders.view'],
        ]);
        $product = $vendor->products()->create(['sku' => 'OIL', 'title' => 'Oil', 'vendor' => 'Factory']);
        $sku = $product->skus()->create([
            'sku_code' => 'OIL-250',
            'attributes' => ['size' => '250 ml'],
            'base_price' => '9.9901',
        ]);
        $tier = $sku->tieredPricings()->create(['min_qty' => 100, 'unit_price' => '8.1250']);

        $buyer = User::factory()->create();
        $rfq = $buyer->rfqs()->create([
            'title' => 'Oil order',
            'specifications' => ['size' => '250 ml'],
            'quantity' => 100,
            'deadline' => now()->addWeek(),
        ]);
        $quote = $rfq->quotations()->create([
            'vendor_id' => $vendor->id,
            'offered_price' => $tier->unit_price,
            'delivery_days' => 7,
            'status' => RfqQuotationStatus::Accepted,
        ]);
        $order = $quote->order()->create([
            'order_code' => 'B2B-1',
            'buyer_id' => $buyer->id,
            'vendor_id' => $vendor->id,
            'total_amount' => '812.5000',
            'incoterms' => Incoterm::FOB,
            'status' => OrderStatus::EscrowHeld,
        ]);
        $item = $order->items()->create([
            'product_sku_id' => $sku->id,
            'title' => $product->title,
            'sku_code' => $sku->sku_code,
            'attributes' => $sku->attributes,
            'quantity' => $rfq->quantity,
            'unit_price' => $quote->offered_price,
        ]);
        $order->escrowTransaction()->create(['amount' => $order->total_amount]);
        $dispute = $order->disputes()->create([
            'opened_by' => $buyer->id,
            'reason' => 'Damaged package',
            'evidence' => ['files' => ['photo.jpg']],
        ]);

        $order->refresh();
        $this->assertSame(['orders.view'], $member->fresh()->permissions);
        $this->assertTrue($staffUser->vendorSubAccounts()->firstOrFail()->vendor->is($vendor));
        $this->assertTrue($product->vendorProfile->is($vendor));
        $this->assertSame('9.9901', $sku->fresh()->base_price);
        $this->assertSame('8.1250', $sku->tieredPricings()->firstOrFail()->unit_price);
        $this->assertSame(RfqStatus::Open, $rfq->fresh()->status);
        $this->assertSame(['size' => '250 ml'], $order->rfqQuotation->rfq->specifications);
        $this->assertTrue($order->buyer->is($buyer));
        $this->assertSame(OrderStatus::EscrowHeld->value, $order->status);
        $this->assertSame(Incoterm::FOB, $order->incoterms);
        $this->assertSame('812.5000', $order->total_amount);
        $this->assertSame(EscrowStatus::Held, $order->escrowTransaction->status);
        $this->assertSame(DisputeStatus::Open, $dispute->fresh()->status);
        $this->assertSame(['files' => ['photo.jpg']], $order->disputes()->firstOrFail()->evidence);

        $sku->delete();
        $this->assertSame(0, $product->skus()->count());
        $this->assertTrue($order->items()->firstOrFail()->productSku->trashed());
        $this->assertSame('8.1250', $item->fresh()->unit_price);

        $buyer->delete();
        $this->assertNull($order->fresh()->buyer_id);
        $this->assertNull($dispute->fresh()->opened_by);
        $this->assertNull($rfq->fresh()->buyer_id);
    }

    public function test_legacy_order_values_and_single_escrow_constraint(): void
    {
        $order = Order::query()->create([
            'order_code' => 'LEGACY-1',
            'customer' => 'Legacy Buyer',
            'phone' => '998000000000',
            'item_title' => 'Legacy product',
            'amount' => 25000,
            'status' => 'Jarayonda',
        ])->refresh();

        $this->assertSame('Jarayonda', $order->status);
        $this->assertSame(25000, $order->amount);
        $this->assertNull($order->vendor_id);
        $this->assertNull($order->total_amount);

        $order->escrowTransaction()->create(['amount' => '25000.0000'])->delete();

        $this->expectException(UniqueConstraintViolationException::class);
        $order->escrowTransaction()->create(['amount' => '25000.0000']);
    }
}
