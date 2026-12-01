<?php

namespace Tests\Unit;

use App\Models\Product;
use Tests\TestCase;

class ProductTest extends TestCase
{
    public function test_product_uses_stored_option_groups_and_qualities(): void
    {
        $product = (new Product)->newFromBuilder([
            'price' => 100,
            'option_groups' => '[{"name":"Size","values":[{"label":"Large","price_delta":25}]}]',
            'attributes' => '[{"key":"Material","value":"Cotton"}]',
        ]);

        $this->assertSame(100, $product->resolvePrice());
        $this->assertSame(125, $product->resolvePrice(['Size' => 'Large']));
        $this->assertSame('Cotton', $product->getQuality('material'));
        $this->assertSame('Unknown', $product->getQuality('Colour', 'Unknown'));
    }
}
