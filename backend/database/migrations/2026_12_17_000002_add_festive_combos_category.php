<?php

use App\Models\Category;
use App\Models\Product;
use App\Services\CatalogCache;
use Illuminate\Database\Migrations\Migration;

/**
 * Festive combo sale (Dec 2026). The back office can't create categories, so
 * the category ships as a data migration. Birch Trio is created inactive with
 * zero stock: set its stock and photo in /bo, then switch it on.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Catalog data, not schema: the test suite builds its own fixtures.
        if (app()->environment('testing')) {
            return;
        }

        $category = Category::updateOrCreate(['slug' => 'festive-combos'], [
            'name' => 'Festive Combos',
            'description' => 'Our favourite pieces, gathered for the season — thoughtful gifts, kindly priced.',
            'sort_order' => 0,
        ]);

        $product = Product::firstOrCreate(['slug' => 'birch-trio'], [
            'category_id' => $category->id,
            'name' => 'Birch Trio',
            'tagline' => 'A reed diffuser, a room and fabric spray, and a fragrance oil — the full Birchscents ritual.',
            'description' => 'Three ways to scent a home, gathered in one festive set: a 100ml reed diffuser for slow, steady fragrance, a 500ml room and fabric spray for an instant lift, and a 30ml fragrance oil for burners and humidifiers.',
            'scent_notes' => null,
            'image_url' => '/products/snow-melon/1.webp',
            'gallery' => [],
            'is_featured' => false,
            'is_active' => false,
        ]);

        $product->variants()->firstOrCreate(['sku' => 'BS-FC-TRIO'], [
            'label' => 'Standard',
            'price_pesewas' => 16000,
            'compare_at_pesewas' => 21000,
            'stock' => 0,
            'is_active' => true,
        ]);

        // Also picks up the new minOfferPesewas key in every cached variant.
        app(CatalogCache::class)->flush();
    }

    public function down(): void
    {
        if (app()->environment('testing')) {
            return;
        }

        Product::where('slug', 'birch-trio')->delete();
        Category::where('slug', 'festive-combos')->delete();
        app(CatalogCache::class)->flush();
    }
};
