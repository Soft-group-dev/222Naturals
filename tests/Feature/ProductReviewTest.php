<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductReviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_service_reviews_are_public_and_each_account_can_update_its_own_review(): void
    {
        $service = $this->publishedProduct('service', 'YOGA');
        $otherService = $this->publishedProduct('service', 'MASSAGE');
        $physical = $this->publishedProduct('physical', 'SERUM');
        $url = route('marketplace.service-reviews.index', 'catalog-'.$service->id);
        $this->getJson($url)->assertOk()->assertJsonPath('count', 0);
        $this->putJson($url, ['rating' => 5])->assertUnauthorized();

        $first = User::factory()->create();
        $second = User::factory()->create();
        $this->actingAs($first)->putJson($url, ['rating' => 6])->assertUnprocessable();
        $this->putJson($url, ['rating' => 4, 'comment' => str_repeat('x', 1001)])->assertUnprocessable();
        $this->putJson($url, ['rating' => 4, 'comment' => 'Yaxshi xizmat.'])->assertNoContent();
        $this->putJson($url, ['rating' => 5, 'comment' => 'Juda yaxshi xizmat.'])->assertNoContent();
        $this->actingAs($second)->putJson($url, ['rating' => 4])->assertNoContent();

        $this->getJson($url)->assertOk()->assertJsonPath('average', 4.5)->assertJsonPath('count', 2)
            ->assertJsonPath('mine.rating', 4)->assertJsonPath('mine.comment', null)
            ->assertJsonCount(1, 'comments.data')->assertJsonPath('comments.data.0.comment', 'Juda yaxshi xizmat.');
        $this->assertDatabaseCount('product_reviews', 2);
        $this->getJson(route('marketplace.product-reviews.index', 'catalog-'.$service->id))->assertOk()->assertJsonPath('count', 2);
        $this->getJson(route('marketplace.service-reviews.index', 'catalog-'.$otherService->id))->assertOk()->assertJsonPath('count', 0);
        $this->getJson(route('marketplace.service-reviews.index', 'catalog-'.$physical->id))->assertNotFound();
        $this->getJson(route('marketplace.service-reviews.index', 'showcase-8'))->assertNotFound();
    }

    public function test_storefront_product_reviews_are_visible_and_separate_from_service_reviews(): void
    {
        $product = $this->publishedProduct('physical', 'SERUM');
        $service = $this->publishedProduct('service', 'YOGA');
        $url = route('marketplace.product-reviews.index', 'catalog-'.$product->id);
        $this->getJson($url)->assertOk()->assertJsonPath('count', 0);
        $this->putJson($url, ['rating' => 5])->assertUnauthorized();
        $this->actingAs(User::factory()->create())->putJson($url, [
            'rating' => 5,
            'comment' => 'Mahsulot yoqdi.',
        ])->assertNoContent();

        $this->getJson($url)->assertOk()->assertJsonPath('comments.data.0.comment', 'Mahsulot yoqdi.');
        $this->getJson(route('marketplace.product-reviews.index', 'catalog-'.$service->id))->assertOk()->assertJsonPath('count', 0);
        $this->getJson(route('marketplace.product-reviews.index', 'showcase-1'))->assertNotFound();
        $this->putJson(route('marketplace.product-reviews.update', 'showcase-1'), ['rating' => 5])->assertMethodNotAllowed();
        $this->assertDatabaseCount('product_reviews', 1);
    }

    public function test_only_published_supplier_products_accept_reviews(): void
    {
        $vendor = User::factory()->create()->vendorProfile()->create(['company_name' => 'Service studio']);
        $service = $vendor->products()->create(['sku' => 'YOGA', 'title' => 'Yoga', 'vendor' => 'Service studio', 'kind' => 'service']);
        $service->skus()->create(['sku_code' => 'YOGA-01', 'base_price' => '20.0000', 'stock' => 2]);
        $url = route('marketplace.service-reviews.index', 'catalog-'.$service->id);
        $this->actingAs(User::factory()->create())->putJson($url, ['rating' => 5])->assertNotFound();

        $service->forceFill(['moderation_status' => 'approved'])->save();
        $this->putJson($url, ['rating' => 5, 'comment' => 'Mashg‘ulot yoqdi.'])->assertNoContent();
        $this->getJson($url)->assertOk()->assertJsonPath('comments.data.0.comment', 'Mashg‘ulot yoqdi.');

        $service->update(['kind' => 'physical']);
        $this->getJson($url)->assertNotFound();
        $this->getJson(route('marketplace.product-reviews.index', 'catalog-'.$service->id))
            ->assertOk()->assertJsonPath('comments.data.0.comment', 'Mashg‘ulot yoqdi.');
    }

    private function publishedProduct(string $kind, string $sku): Product
    {
        $vendor = User::factory()->create()->vendorProfile()->create(['company_name' => $sku.' shop']);
        $product = $vendor->products()->create(['sku' => $sku, 'title' => $sku, 'vendor' => $vendor->company_name, 'kind' => $kind]);
        $product->skus()->create(['sku_code' => $sku.'-01', 'base_price' => '20.0000', 'stock' => 2]);
        $product->forceFill(['moderation_status' => 'approved'])->save();

        return $product;
    }
}
