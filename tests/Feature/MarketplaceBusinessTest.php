<?php

namespace Tests\Feature;

use App\Enums\MarketplaceRole;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Rfq;
use App\Models\RfqQuotation;
use App\Models\Role;
use App\Models\User;
use App\Models\VendorProfile;
use Database\Seeders\MarketplaceRbacSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MarketplaceBusinessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(MarketplaceRbacSeeder::class);
    }

    public function test_tiered_pricing_handles_boundaries_gaps_and_open_ranges(): void
    {
        $vendor = $this->supplier()->vendorProfile()->firstOrFail();
        $product = $vendor->products()->create(['sku' => 'CATALOG', 'title' => 'Oil', 'vendor' => 'Factory']);
        $product->forceFill(['moderation_status' => 'approved'])->save();
        $sku = $product->skus()->create(['sku_code' => 'OIL-01', 'base_price' => '12.3456', 'stock' => 100]);
        $sku->tieredPricings()->create(['min_qty' => 5, 'max_qty' => 9, 'unit_price' => '10.0001']);
        $sku->tieredPricings()->create(['min_qty' => 20, 'unit_price' => '8.0050']);
        $url = route('marketplace.skus.price', $sku);

        $this->getJson($url.'?quantity=5')->assertUnauthorized();
        $this->actingAs(User::factory()->create());
        $this->getJson($url.'?quantity=0')->assertUnprocessable();
        $this->getJson($url.'?quantity=4')->assertOk()->assertJsonPath('unit_price', '12.3456')->assertJsonPath('tier_id', null);
        $this->getJson($url.'?quantity=5')->assertOk()->assertJsonPath('subtotal', '50.0005');
        $this->getJson($url.'?quantity=9')->assertOk()->assertJsonPath('unit_price', '10.0001');
        $this->getJson($url.'?quantity=10')->assertOk()->assertJsonPath('unit_price', '12.3456');
        $this->getJson($url.'?quantity=50')->assertOk()->assertJsonPath('subtotal', '400.2500');
    }

    public function test_cart_checkout_shows_the_storefront_and_places_only_valid_orders(): void
    {
        $this->get(route('checkout'))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('welcome')->where('initialPage', 'checkout'));
        $this->postJson(route('marketplace.checkout.store'))->assertUnauthorized();

        $vendor = $this->supplier()->vendorProfile()->firstOrFail();
        $product = $vendor->products()->create(['sku' => 'CART', 'title' => 'Oil', 'vendor' => 'Factory']);
        $product->forceFill(['moderation_status' => 'approved'])->save();
        $first = $product->skus()->create(['sku_code' => 'CART-01', 'base_price' => '15.0000', 'stock' => 10]);
        $second = $product->skus()->create(['sku_code' => 'CART-02', 'base_price' => '40.0000', 'stock' => 10]);
        $items = [
            ['sku_id' => $first->id, 'quantity' => 2],
            ['sku_id' => $second->id, 'quantity' => 1],
        ];
        $buyer = User::factory()->create();
        $this->actingAs($buyer)->getJson(route('marketplace.checkout.quote', ['items' => $items]))
            ->assertOk()->assertJsonPath('totals.UZS', '70.0000')->assertJsonPath('requires_shipping', true);

        $url = route('marketplace.checkout.store');
        $payload = [
            'request_key' => (string) Str::uuid(),
            'customer' => 'Order Recipient',
            'phone' => '+998 90 555 55 55',
            'shipping_address' => 'Toshkent, 1-uy',
            'items' => [
                [...$items[0], 'expected_subtotal' => '30.0000', 'expected_currency' => 'UZS'],
                [...$items[1], 'expected_subtotal' => '39.0000', 'expected_currency' => 'UZS'],
            ],
        ];
        $this->postJson($url, [...$payload, 'shipping_address' => null])
            ->assertUnprocessable()->assertJsonValidationErrors('shipping_address');
        $this->postJson($url, $payload)->assertUnprocessable()->assertJsonValidationErrors('price');
        $this->assertDatabaseCount('orders', 0);

        $payload['items'][1]['expected_subtotal'] = '40.0000';
        $orders = $this->postJson($url, $payload)->assertCreated()->assertJsonCount(2, 'orders')->json('orders');
        $this->postJson($url, $payload)->assertCreated()->assertJsonPath('orders', $orders);
        $this->assertDatabaseCount('orders', 2);
        $this->assertDatabaseHas('orders', [
            'id' => $orders[0]['id'],
            'buyer_id' => $buyer->id,
            'customer' => 'Order Recipient',
            'fulfillment' => 'Toshkent, 1-uy',
            'status' => 'pending',
        ]);
    }

    public function test_checkout_accepts_real_payment_methods_only_when_available_and_reconciles_payment_as_a_group(): void
    {
        $vendor = $this->supplier()->vendorProfile()->firstOrFail();
        $product = $vendor->products()->create(['sku' => 'DIGITAL-CART', 'title' => 'Video course', 'vendor' => 'Studio', 'kind' => 'digital']);
        $product->forceFill(['moderation_status' => 'approved'])->save();
        $first = $product->skus()->create(['sku_code' => 'DIGITAL-BASIC', 'base_price' => '149000.0000', 'stock' => 10]);
        $second = $product->skus()->create(['sku_code' => 'DIGITAL-PLUS', 'base_price' => '89000.0000', 'stock' => 10]);
        $buyer = User::factory()->create();
        $finance = $this->userWithRole(MarketplaceRole::SuperAdmin);
        $url = route('marketplace.checkout.store');
        $payload = [
            'request_key' => (string) Str::uuid(),
            'customer' => 'Checkout Customer',
            'phone' => '+998 90 555 55 55',
            'email' => 'checkout@example.test',
            'delivery_method' => 'digital',
            'payment_method' => 'payme',
            'note' => 'Course access at this address',
            'items' => [
                ['sku_id' => $first->id, 'quantity' => 2, 'expected_subtotal' => '298000.0000', 'expected_currency' => 'UZS'],
                ['sku_id' => $second->id, 'quantity' => 1, 'expected_subtotal' => '89000.0000', 'expected_currency' => 'UZS'],
            ],
        ];

        $this->getJson(route('marketplace.checkout.options'))->assertOk()
            ->assertJsonPath('payment_methods.payme', false)->assertJsonPath('payment_methods.invoice', true);
        $this->actingAs($buyer)->postJson($url, $payload)->assertUnprocessable()->assertJsonValidationErrors('payment_method');

        config(['marketplace.checkout.payme_enabled' => true, 'marketplace.checkout.bank_details' => 'Verified bank details']);
        $receipt = $this->postJson($url, $payload)->assertCreated()->assertJsonPath('total', '387000.0000')
            ->assertJsonPath('delivery_method', 'digital')->assertJsonPath('address', null)->json();
        $reference = $receipt['reference'];
        $order = $receipt['orders'][0]['id'];
        $this->postJson($url, $payload)->assertCreated()->assertJsonPath('reference', $reference);
        $this->postJson($url, [...$payload, 'note' => 'Updated'])->assertUnprocessable()->assertJsonValidationErrors('request_key');
        $this->assertDatabaseHas('orders', ['id' => $order, 'pillar' => 'digital', 'status' => 'pending']);
        $this->assertSame(10, $first->fresh()->stock);

        $linkUrl = route('admin.payments.checkouts.link', ['checkout' => $reference]);
        $confirmUrl = route('admin.payments.checkouts.confirm', ['checkout' => $reference]);
        $receiptUrl = route('marketplace.checkout.receipt', ['checkout' => $reference]);
        $check = ['reference' => 'verified-payme-1', 'amount' => '387000.0000', 'currency' => 'UZS'];
        $this->putJson($confirmUrl, $check)->assertForbidden();
        $this->actingAs(User::factory()->create())->getJson($receiptUrl)->assertNotFound();
        $this->actingAs($finance)->getJson(route('admin.payments'))->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.marketplace_checkout.orders_count', 2);
        $this->putJson($confirmUrl, $check)->assertUnprocessable()->assertJsonValidationErrors('reference');
        $this->putJson($linkUrl, ['url' => 'https://checkout.paycom.uz.example.test/invoice'])
            ->assertUnprocessable()->assertJsonValidationErrors('url');
        $link = 'https://checkout.paycom.uz/example';
        $this->putJson($linkUrl, ['url' => $link])->assertOk();
        $this->actingAs($buyer)->getJson($receiptUrl)->assertOk()->assertJsonPath('payment_url', $link);
        $this->actingAs($finance)->putJson($confirmUrl, [...$check, 'amount' => '1'])
            ->assertUnprocessable()->assertJsonValidationErrors('amount');
        $this->putJson($confirmUrl, $check)->assertOk();
        $this->putJson($confirmUrl, $check)->assertOk();
        $this->assertSame(8, $first->fresh()->stock);
        $this->assertDatabaseCount('escrow_transactions', 2);
        $this->actingAs($buyer)->getJson($receiptUrl)->assertJsonPath('payment_reference', 'verified-payme-1')
            ->assertJsonPath('orders.0.status', 'escrow_held')->assertJsonPath('orders.1.status', 'escrow_held');

        $bank = $this->postJson($url, [...$payload, 'request_key' => (string) Str::uuid(), 'payment_method' => 'bank_transfer'])
            ->assertCreated()->assertJsonPath('bank_details', 'Verified bank details')->json('reference');
        $this->actingAs($finance)->putJson(route('admin.payments.checkouts.confirm', ['checkout' => $bank]), $check)
            ->assertUnprocessable()->assertJsonValidationErrors('reference');
        $this->assertDatabaseCount('escrow_transactions', 2);
    }

    public function test_escrow_holds_verified_amount_and_releases_net_balance_once(): void
    {
        config(['marketplace.commission_basis_points' => 575]);
        $supplier = $this->supplier();
        $vendor = $supplier->vendorProfile()->firstOrFail();
        $product = $vendor->products()->create(['sku' => 'HOLD', 'title' => 'Oil', 'vendor' => 'Factory']);
        $product->forceFill(['moderation_status' => 'approved'])->save();
        $sku = $product->skus()->create(['sku_code' => 'HOLD-01', 'base_price' => '12.3456', 'stock' => 10]);
        $buyer = User::factory()->create();
        $otherBuyer = User::factory()->create();
        $finance = $this->userWithRole(MarketplaceRole::SuperAdmin);
        $otherSupplier = $this->supplier();
        $storeUrl = route('marketplace.orders.store', $sku);
        $cart = ['quantity' => 3, 'request_key' => (string) Str::uuid()];

        $this->actingAs($buyer);
        $orderId = $this->postJson($storeUrl, [...$cart, 'unit_price' => '0.01'])
            ->assertCreated()->assertJsonPath('status', 'pending')->assertJsonPath('total_amount', '37.0368')
            ->assertJsonPath('commission_fee', '2.1296')->json('id');
        $this->postJson($storeUrl, $cart)->assertCreated()->assertJsonPath('id', $orderId);
        $this->postJson($storeUrl, [...$cart, 'request_key' => strtoupper($cart['request_key'])])
            ->assertCreated()->assertJsonPath('id', $orderId);
        $this->postJson($storeUrl, [...$cart, 'quantity' => 4])->assertUnprocessable()->assertJsonValidationErrors('request_key');
        $this->assertSame(10, $sku->fresh()->stock);
        $hold = route('marketplace.orders.hold', $orderId);
        $fulfillment = route('marketplace.orders.fulfillment', $orderId);
        $release = route('marketplace.orders.release', $orderId);
        $payment = ['gateway_ref' => 'gateway-verified-1', 'amount' => '37.0368', 'currency' => 'UZS'];

        $this->putJson($hold, $payment)->assertForbidden();
        $this->actingAs($finance)->putJson($hold, [...$payment, 'amount' => '1'])->assertUnprocessable()->assertJsonValidationErrors('amount');
        $this->putJson($hold, [...$payment, 'currency' => 'USD'])->assertUnprocessable();
        $escrowId = $this->putJson($hold, $payment)->assertOk()->assertJsonPath('status', 'held')->json('id');
        $this->putJson($hold, $payment)->assertOk()->assertJsonPath('id', $escrowId);
        $this->assertSame(7, $sku->fresh()->stock);

        $duplicate = $this->actingAs($buyer)->postJson($storeUrl, [...$cart, 'request_key' => (string) Str::uuid()])
            ->assertCreated()->json('id');
        $this->actingAs($finance)->putJson(route('marketplace.orders.hold', $duplicate), $payment)
            ->assertUnprocessable()->assertJsonValidationErrors('gateway_ref');
        $this->assertSame(7, $sku->fresh()->stock);
        $this->assertDatabaseHas('orders', ['id' => $duplicate, 'status' => 'pending']);

        $this->actingAs($buyer)->putJson($release)->assertUnprocessable();
        $this->actingAs($otherSupplier)->putJson($fulfillment, ['status' => 'shipped'])->assertForbidden();
        $this->actingAs($supplier)->putJson($fulfillment, ['status' => 'delivered'])->assertUnprocessable();
        foreach ([OrderStatus::InProduction, OrderStatus::Shipped, OrderStatus::Delivered] as $status) {
            $this->putJson($fulfillment, ['status' => $status->value])->assertOk()->assertJsonPath('status', $status->value);
        }

        $this->actingAs($otherBuyer)->getJson(route('marketplace.orders.show', $orderId))->assertForbidden();
        $this->putJson($release)->assertForbidden();
        $this->getJson(route('marketplace.vendors.balances', $vendor))->assertForbidden();

        $this->actingAs($buyer)->putJson($release)->assertOk()->assertJsonPath('status', 'released');
        $this->putJson($release)->assertOk()->assertJsonPath('status', 'released');
        $this->getJson(route('marketplace.orders.show', $orderId))->assertOk()->assertJsonPath('status', 'completed');
        $this->actingAs($supplier)->getJson(route('marketplace.vendors.balances', $vendor))
            ->assertOk()->assertJsonPath('balances.UZS', '34.9072');
        $this->assertDatabaseCount('vendor_balance_entries', 1);
    }

    public function test_rfq_acceptance_creates_one_order_from_the_agreed_quote(): void
    {
        $buyer = User::factory()->create();
        $otherBuyer = User::factory()->create();
        $supplier = $this->supplier();
        $vendor = $supplier->vendorProfile()->firstOrFail();
        $competitor = $this->supplier();
        $otherVendor = $competitor->vendorProfile()->firstOrFail();
        $rfqId = $this->actingAs($buyer)->postJson(route('marketplace.rfqs.store'), [
            'title' => 'Oil quotation',
            'specifications' => ['volume' => '250 ml'],
            'quantity' => 100,
            'currency' => 'USD',
            'target_price' => '2.5000',
            'deadline' => now()->addDay()->toAtomString(),
        ])->assertCreated()->assertJsonPath('status', 'open')->json('id');

        $this->actingAs($supplier)->getJson(route('marketplace.vendors.rfqs.index', $vendor))
            ->assertOk()->assertJsonPath('data.0.id', $rfqId);
        $submit = route('marketplace.vendors.rfqs.quotations.store', [$vendor, $rfqId]);
        $quote = ['offered_price' => '2.3456', 'delivery_days' => 5, 'notes' => 'Packed in cartons'];
        $quoteId = $this->postJson($submit, $quote)->assertCreated()->json('id');
        $this->postJson($submit, $quote)->assertCreated()->assertJsonPath('id', $quoteId);
        $this->postJson($submit, [...$quote, 'offered_price' => '2.9999'])->assertUnprocessable();
        $otherQuote = $this->actingAs($competitor)
            ->postJson(route('marketplace.vendors.rfqs.quotations.store', [$otherVendor, $rfqId]), $quote)
            ->assertCreated()->json('id');

        $issue = route('marketplace.rfqs.quotations.accept', [$rfqId, $quoteId]);
        $this->actingAs($otherBuyer)->putJson($issue)->assertForbidden();
        $this->getJson(route('marketplace.rfqs.quotations.index', $rfqId))->assertForbidden();
        $this->actingAs($buyer)->getJson(route('marketplace.rfqs.quotations.index', $rfqId))
            ->assertOk()->assertJsonPath('total', 2);
        $orderId = $this->putJson($issue)->assertCreated()->assertJsonPath('status', 'pending')
            ->assertJsonPath('total_amount', '234.5600')->assertJsonPath('currency', 'USD')
            ->assertJsonPath('items.0.attributes.specifications.volume', '250 ml')->json('id');
        $this->putJson($issue)->assertCreated()->assertJsonPath('id', $orderId);
        $this->putJson(route('marketplace.rfqs.quotations.accept', [$rfqId, $otherQuote]))->assertUnprocessable();

        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseHas('rfqs', ['id' => $rfqId, 'status' => 'awarded']);
        $this->assertDatabaseHas('rfq_quotations', ['id' => $quoteId, 'status' => 'accepted']);
        $this->assertDatabaseHas('rfq_quotations', ['id' => $otherQuote, 'status' => 'rejected']);
    }

    public function test_expired_or_mismatched_rfqs_cannot_create_orders(): void
    {
        $buyer = User::factory()->create();
        $supplier = $this->supplier();
        $vendor = $supplier->vendorProfile()->firstOrFail();
        $first = $this->createRfq($buyer, now()->subMinute());
        $second = $this->createRfq($buyer, now()->addHour());
        $quote = $this->seedQuotation($first, $vendor);

        $this->actingAs($supplier)->getJson(route('marketplace.vendors.rfqs.index', $vendor))
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $second->id);
        $this->actingAs($buyer)->putJson(route('marketplace.rfqs.quotations.accept', [$first, $quote]))->assertUnprocessable();
        $this->putJson(route('marketplace.rfqs.quotations.accept', [$second, $quote]))->assertNotFound();
        $this->assertSame(0, Order::query()->count());
    }

    private function supplier(): User
    {
        $user = $this->userWithRole(MarketplaceRole::Supplier);
        $user->vendorProfile()->create(['company_name' => 'Factory '.$user->id]);

        return $user;
    }

    private function userWithRole(MarketplaceRole $role): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::query()->where('name', $role->value)->firstOrFail());

        return $user;
    }

    private function createRfq(User $buyer, \DateTimeInterface $deadline): Rfq
    {
        return $buyer->rfqs()->create(['title' => 'Oil', 'specifications' => [], 'quantity' => 2, 'deadline' => $deadline]);
    }

    private function seedQuotation(Rfq $rfq, VendorProfile $vendor): RfqQuotation
    {
        return $rfq->quotations()->create(['vendor_id' => $vendor->id, 'offered_price' => '8.0000', 'delivery_days' => 3]);
    }
}
