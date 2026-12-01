<?php

namespace Tests\Feature;

use App\Enums\MarketplaceRole;
use App\Models\CommissionRule;
use App\Models\Order;
use App\Models\ProductSku;
use App\Models\Role;
use App\Models\User;
use App\Models\VendorProfile;
use Carbon\CarbonImmutable;
use Database\Seeders\MarketplaceRbacSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MarketplaceAdministrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(MarketplaceRbacSeeder::class);
    }

    public function test_only_super_admin_can_update_the_public_site_profile(): void
    {
        $superAdmin = $this->account(MarketplaceRole::SuperAdmin);
        $admin = $this->account(MarketplaceRole::Admin);
        $profile = [
            'name' => 'Tabiiy Market',
            'description' => 'Tabiiy mahsulotlar do‘koni.',
            'contact_phone' => '+998 (90) 123-45-67',
            'contact_email' => 'support@example.com',
            'support_hours' => '09:00 – 18:00',
            'telegram_url' => 'https://t.me/tabiiymarket',
            'instagram_url' => null,
            'youtube_url' => null,
        ];
        $url = route('admin.site-settings.update');

        $this->putJson($url, $profile)->assertUnauthorized();
        $this->actingAs($admin)->get(route('admin'))->assertInertia(fn (Assert $page) => $page
            ->component('marketplace-admin')->where('access.site-settings', false));
        $this->putJson($url, $profile)->assertForbidden();
        $this->actingAs($this->account(MarketplaceRole::Supplier))->putJson($url, $profile)->assertForbidden();
        $this->assertDatabaseCount('site_settings', 0);

        $this->actingAs($superAdmin)->get(route('admin', ['section' => 'site-settings']))->assertInertia(fn (Assert $page) => $page
            ->component('marketplace-admin')->where('access.site-settings', true)
            ->where('siteProfile.name', config('app.name')));
        $this->putJson($url, [...$profile, 'telegram_url' => 'http://t.me/tabiiymarket'])
            ->assertUnprocessable()->assertJsonValidationErrors('telegram_url');
        $this->putJson($url, $profile)->assertNoContent();
        $this->putJson($url, [...$profile, 'contact_phone' => null])->assertNoContent();
        $this->assertDatabaseCount('site_settings', 1);
        $this->assertDatabaseHas('site_settings', ['name' => 'Tabiiy Market', 'contact_email' => 'support@example.com', 'contact_phone' => null]);

        $this->post(route('logout'))->assertRedirect();
        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->component('welcome')->where('name', 'Tabiiy Market')->where('siteProfile', [...$profile, 'contact_phone' => null]));
    }

    public function test_search_filters_published_products_by_matching_in_stock_uzs_variants(): void
    {
        $vendor = $this->account(MarketplaceRole::Supplier)->vendorProfile()->create(['company_name' => 'Floral Farm']);
        $original = $this->sku($vendor, 'HONEY-BASE');
        $product = $original->product()->firstOrFail();
        $matched = $product->skus()->create(['sku_code' => 'HONEY-UZS', 'base_price' => '150.0000', 'currency' => 'UZS', 'stock' => 4]);
        $product->skus()->create(['sku_code' => 'HONEY-USD', 'base_price' => '150.0000', 'currency' => 'USD', 'stock' => 4]);
        $product->skus()->create(['sku_code' => 'HONEY-SOLD-OUT', 'base_price' => '150.0000', 'currency' => 'UZS', 'stock' => 0]);
        $this->sku($vendor, 'HONEY-CHEAPER');

        $filters = ['q' => 'Floral Farm', 'kind' => 'physical', 'category' => 'honey', 'min_price' => 150, 'max_price' => 150];
        $this->get(route('search', $filters))->assertInertia(fn (Assert $page) => $page
            ->component('welcome')->where('catalogCategories', ['honey']));
        $this->getJson(route('marketplace.catalog', $filters))->assertOk()
            ->assertJsonPath('total', 1)->assertJsonCount(1, 'data.0.skus')->assertJsonPath('data.0.skus.0.id', $matched->id);
        $this->getJson(route('marketplace.catalog', ['min_price' => 200, 'max_price' => 100]))
            ->assertUnprocessable()->assertJsonValidationErrors('max_price');
    }

    public function test_vendor_submissions_are_private_and_products_require_moderation_before_sale(): void
    {
        Storage::fake('local');
        $supplier = $this->account(MarketplaceRole::Supplier);
        $staff = $this->account(MarketplaceRole::Admin);
        $buyer = $this->account();
        $vendorId = $this->actingAs($supplier)->postJson(route('marketplace.vendors.store'), ['company_name' => 'Honey farm'])
            ->assertCreated()->json('id');

        $this->post(route('marketplace.vendors.kyb', $vendorId), [
            'license_number' => 'UZ-881', 'factory_address' => 'Toshkent', 'files' => [UploadedFile::fake()->create('license.pdf', 4, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertNoContent();
        $file = route('admin.vendors.document', [$vendorId, 0]);
        $this->actingAs($buyer)->getJson($file)->assertForbidden();
        $this->actingAs($staff)->getJson(route('admin.vendors'))->assertOk()
            ->assertJsonPath('data.0.documents.0.name', 'license.pdf')->assertJsonMissingPath('data.0.kyb_documents');
        $this->get($file)->assertDownload('license.pdf');
        $this->putJson(route('admin.vendors.review', $vendorId), ['decision' => 'approved'])->assertNoContent();
        $this->assertDatabaseHas('vendor_profiles', ['id' => $vendorId, 'kyb_status' => 'approved', 'is_verified' => 1, 'reviewed_by' => $staff->id]);

        $product = $this->actingAs($supplier)->postJson(route('marketplace.vendors.products.store', $vendorId), [
            'title' => 'Test honey', 'category' => 'honey', 'sku_code' => 'HNY-1', 'base_price' => '100.0000', 'currency' => 'UZS', 'stock' => 12,
        ])->assertCreated()->assertJsonPath('moderation_status', 'pending');
        $skuId = $product->json('skus.0.id');
        $this->getJson(route('marketplace.catalog'))->assertOk()->assertJsonPath('total', 0);
        $this->actingAs($buyer)->getJson(route('marketplace.skus.price', ['sku' => $skuId, 'quantity' => 1]))->assertNotFound();
        $this->actingAs($staff)->putJson(route('admin.products.review', $product->json('id')), ['decision' => 'rejected'])->assertUnprocessable();
        $this->putJson(route('admin.products.review', $product->json('id')), ['decision' => 'approved'])->assertNoContent();
        $this->getJson(route('marketplace.catalog'))->assertOk()->assertJsonPath('data.0.skus.0.id', $skuId);
        $this->getJson(route('marketplace.catalog', ['q' => 'honey', 'kind' => 'physical', 'category' => 'honey']))
            ->assertOk()->assertJsonPath('data.0.skus.0.id', $skuId);
        $this->getJson(route('marketplace.catalog', ['kind' => 'digital', 'category' => 'honey']))
            ->assertOk()->assertJsonPath('total', 0);
        $this->getJson(route('marketplace.catalog', ['kind' => 'physical', 'category' => 'care']))
            ->assertOk()->assertJsonPath('total', 0);

        $this->actingAs($supplier)->putJson(route('marketplace.skus.tiers', $skuId), [
            'tiers' => [['min_qty' => 1, 'unit_price' => '90.0000']],
        ])->assertNoContent();
        $this->actingAs($buyer)->postJson(route('marketplace.orders.store', $skuId), [
            'quantity' => 1, 'sample' => true, 'request_key' => (string) Str::uuid(),
        ])->assertCreated()->assertJsonPath('is_sample', true)->assertJsonPath('total_amount', '100.0000');
    }

    public function test_moderator_resolves_funded_disputes_and_cannot_pay_twice(): void
    {
        $staff = $this->account(MarketplaceRole::Admin);
        $admin = $this->account(MarketplaceRole::SuperAdmin);
        $buyer = $this->account();
        $supplier = $this->account(MarketplaceRole::Supplier);
        $vendor = $supplier->vendorProfile()->create(['company_name' => 'Supplier']);
        $sku = $this->sku($vendor, 'DISPUTE');
        $first = $this->place($buyer, $sku);

        $this->actingAs($admin)->putJson(route('marketplace.orders.hold', $first), ['amount' => '200.0000', 'currency' => 'UZS', 'gateway_ref' => 'paid-1'])->assertOk();
        $open = route('marketplace.orders.disputes.store', $first);
        $this->actingAs($this->account())->postJson($open, ['reason' => 'No access'])->assertForbidden();
        $dispute = $this->actingAs($buyer)->postJson($open, ['reason' => 'Incorrect goods', 'note' => 'Bag was damaged'])
            ->assertCreated()->assertJsonPath('evidence_note', 'Bag was damaged')->json('id');
        $this->putJson(route('marketplace.orders.release', $first))->assertUnprocessable();
        $this->actingAs($staff)->putJson(route('admin.disputes.review', $dispute))->assertNoContent();
        $this->getJson(route('admin.disputes', ['status' => 'under_review']))->assertOk()->assertJsonPath('data.0.id', $dispute);
        $resolve = route('admin.disputes.resolve', $dispute);
        $this->putJson($resolve, ['outcome' => 'refund', 'decision' => 'Refund required'])->assertUnprocessable();
        $refund = ['outcome' => 'refund', 'decision' => 'Refund issued', 'refund_ref' => 'refund-verified-1'];
        $this->putJson($resolve, $refund)->assertNoContent();
        $this->putJson($resolve, $refund)->assertNoContent();
        $this->assertSame(20, $sku->fresh()->stock);
        $this->assertDatabaseHas('orders', ['id' => $first, 'status' => 'refunded']);
        $this->assertDatabaseHas('escrow_transactions', ['order_id' => $first, 'status' => 'refunded', 'refund_ref' => 'refund-verified-1']);

        $second = $this->place($buyer, $sku);
        $this->actingAs($admin)->putJson(route('marketplace.orders.hold', $second), ['amount' => '200.0000', 'currency' => 'UZS', 'gateway_ref' => 'paid-2'])->assertOk();
        $otherDispute = $this->actingAs($supplier)->postJson(route('marketplace.orders.disputes.store', $second), ['reason' => 'Buyer acceptance dispute'])
            ->assertCreated()->json('id');
        $release = ['outcome' => 'release', 'decision' => 'Supplier fulfilled order'];
        $this->actingAs($staff)->putJson(route('admin.disputes.resolve', $otherDispute), $release)->assertNoContent();
        $this->putJson(route('admin.disputes.resolve', $otherDispute), $release)->assertNoContent();
        $this->putJson(route('admin.disputes.resolve', $otherDispute), $refund)->assertUnprocessable();
        $this->assertDatabaseCount('vendor_balance_entries', 1);
        $this->assertDatabaseHas('orders', ['id' => $second, 'status' => 'completed']);
    }

    public function test_commission_precedence_and_analytics_use_captured_and_settled_sales(): void
    {
        $admin = $this->account(MarketplaceRole::SuperAdmin);
        $moderator = $this->account(MarketplaceRole::Admin);
        $buyer = $this->account();
        $supplier = $this->account(MarketplaceRole::Supplier);
        $vendor = $supplier->vendorProfile()->create(['company_name' => 'Analytics supplier']);
        $sku = $this->sku($vendor, 'ANALYTICS');
        $save = route('admin.commissions.save');
        $this->actingAs($moderator)->getJson(route('admin.analytics'))->assertForbidden();
        $this->putJson($save, ['scope' => 'global', 'basis_points' => 200])->assertForbidden();

        $this->actingAs($admin)->putJson($save, ['scope' => 'global', 'basis_points' => 200])->assertNoContent();
        $this->putJson($save, ['scope' => 'category', 'category' => 'honey', 'basis_points' => 350])->assertNoContent();
        $this->putJson($save, ['scope' => 'vendor', 'vendor_id' => $vendor->id, 'basis_points' => 500])->assertNoContent();
        $first = $this->place($buyer, $sku);
        $this->assertSame('10.0000', Order::query()->findOrFail($first)->commission_fee);
        $rule = CommissionRule::query()->where('vendor_id', $vendor->id)->firstOrFail();
        $this->actingAs($admin)->deleteJson(route('admin.commissions.remove', $rule))->assertNoContent();
        $second = $this->place($buyer, $sku);
        $this->assertSame('7.0000', Order::query()->findOrFail($second)->commission_fee);
        $this->actingAs($admin)->putJson(route('marketplace.orders.hold', $first), ['amount' => '200.0000', 'currency' => 'UZS', 'gateway_ref' => 'analytics-capture'])->assertOk();
        $this->actingAs($supplier)->putJson(route('marketplace.orders.fulfillment', $first), ['status' => 'shipped'])->assertOk();
        $this->putJson(route('marketplace.orders.fulfillment', $first), ['status' => 'delivered'])->assertOk();
        $this->actingAs($buyer)->putJson(route('marketplace.orders.release', $first))->assertOk();

        $today = now('UTC')->toDateString();
        $this->actingAs($admin)->getJson(route('admin.analytics', ['from' => $today, 'to' => $today, 'period' => 'month']))
            ->assertOk()->assertJsonPath('summary.gmv', '200.0000')->assertJsonPath('summary.revenue', '10.0000')
            ->assertJsonPath('summary.orders', 2)->assertJsonPath('trend.0.buyers', 1)->assertJsonPath('trend.0.suppliers', 1)
            ->assertJsonCount(2, 'recent_orders')
            ->assertJsonPath('recent_orders.0.order_code', Order::query()->findOrFail($second)->order_code)
            ->assertJsonPath('recent_orders.1.status', 'completed')
            ->assertJsonPath('categories.0.name', 'honey')->assertJsonPath('categories.0.units', 2)
            ->assertJsonPath('suppliers.0.name', 'Analytics supplier')->assertJsonPath('statuses.0.percent', 50);
        $this->getJson(route('admin.analytics', ['from' => $today, 'to' => $today, 'currency' => 'USD']))
            ->assertOk()->assertJsonPath('summary.gmv', '0.0000')->assertJsonPath('summary.revenue', '0.0000')
            ->assertJsonCount(0, 'recent_orders');
    }

    public function test_roles_and_blocking_are_enforced_without_locking_out_the_last_admin(): void
    {
        $admin = $this->account(MarketplaceRole::SuperAdmin);
        $member = $this->account();
        $this->actingAs($admin)->putJson(route('admin.users.roles', $admin), ['roles' => []])->assertUnprocessable();
        $this->putJson(route('admin.users.roles', $member), ['roles' => ['admin']])->assertNoContent();
        $this->getJson(route('admin.users', ['q' => $member->email]))->assertOk()->assertJsonPath('total', 1);
        $this->putJson(route('admin.users.block', $member), ['blocked' => true])->assertNoContent();
        $this->assertNotNull($member->fresh()->blocked_at);
        $this->actingAs($member->fresh())->getJson(route('admin.vendors'))->assertForbidden();
        $this->post(route('login.store'), ['email' => $member->email, 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
        $this->actingAs($admin)->putJson(route('admin.users.block', $member), ['blocked' => false])->assertNoContent();
        $this->post(route('logout'))->assertRedirect();
        $this->post(route('login.store'), ['email' => $member->email, 'password' => 'password'])->assertRedirect(route('home', absolute: false));
        $this->assertAuthenticatedAs($member);
    }

    public function test_analytics_breakdowns_use_tashkent_buckets_and_only_count_paid_purchases(): void
    {
        $admin = $this->account(MarketplaceRole::SuperAdmin);
        $supplier = $this->account(MarketplaceRole::Supplier);
        $buyer = $this->account();
        $vendor = $supplier->vendorProfile()->create(['company_name' => 'Winter supplier']);
        $sku = $this->sku($vendor, 'WINTER-HONEY');

        // This is December 1, 01:05 in Tashkent, although it is still November in UTC.
        $this->travelTo(CarbonImmutable::parse('2026-11-30 20:05:00', 'UTC'));
        $paid = $this->place($buyer, $sku);
        $this->place($buyer, $sku);
        $this->get(route('home'), ['Purpose' => 'prefetch'])->assertOk();
        $this->assertDatabaseCount('marketplace_visit_hours', 0);
        $this->get(route('home'))->assertOk();
        $this->get(route('cart'))->assertOk();
        $this->assertDatabaseCount('marketplace_visit_hours', 1);

        $this->travel(3)->hours();
        $this->actingAs($admin)->putJson(route('marketplace.orders.hold', $paid), [
            'amount' => '200.0000', 'currency' => 'UZS', 'gateway_ref' => 'timing-capture',
        ])->assertOk();

        $date = ['from' => '2026-12-01', 'to' => '2026-12-01'];
        $this->getJson(route('admin.analytics', [...$date, 'view' => 'time']))
            ->assertOk()->assertJsonPath('hours.1.purchases', 1)->assertJsonPath('hours.1.visits', 1)
            ->assertJsonPath('hours.4.purchases', 0)->assertJsonPath('tracking_since', '2026-12-01')
            ->assertJsonPath('weekdays.1.purchases', 1);
        $this->getJson(route('admin.analytics', [...$date, 'view' => 'categories']))
            ->assertOk()->assertJsonPath('categories.0.units', 2)->assertJsonPath('products.total', 1)
            ->assertJsonPath('products.data.0.seasons.winter', 2)->assertJsonPath('products.data.0.seasons.autumn', 0);
        $this->actingAs($buyer)->getJson(route('admin.analytics', [...$date, 'view' => 'time']))->assertForbidden();
    }

    private function account(?MarketplaceRole $role = null): User
    {
        $user = User::factory()->create();

        if ($role !== null) {
            $user->roles()->attach(Role::query()->where('name', $role->value)->firstOrFail());
        }

        return $user;
    }

    private function sku(VendorProfile $vendor, string $code): ProductSku
    {
        $product = $vendor->products()->create(['sku' => $code, 'title' => 'Honey', 'category' => 'honey', 'vendor' => 'Supplier']);
        $product->forceFill(['moderation_status' => 'approved'])->save();

        return $product->skus()->create(['sku_code' => $code, 'base_price' => '100.0000', 'stock' => 20]);
    }

    private function place(User $buyer, ProductSku $sku): int
    {
        return $this->actingAs($buyer)->postJson(route('marketplace.orders.store', $sku), [
            'quantity' => 2, 'request_key' => (string) Str::uuid(),
        ])->assertCreated()->json('id');
    }
}
