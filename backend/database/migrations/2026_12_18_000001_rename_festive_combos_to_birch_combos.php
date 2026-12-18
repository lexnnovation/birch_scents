<?php

use App\Models\Category;
use App\Services\CatalogCache;
use Illuminate\Database\Migrations\Migration;

/**
 * The combo category is now "Birch Trio Combos" (web address birch-combos)
 * and lives under /promotions rather than the shop. A rename rather than an
 * edit to the earlier migration, which has already run on the local database.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (app()->environment('testing')) {
            return;
        }

        Category::where('slug', 'festive-combos')->update([
            'name' => 'Birch Trio Combos',
            'slug' => 'birch-combos',
            'description' => 'Our favourite pieces, gathered into sets — thoughtful gifts, kindly priced.',
        ]);

        app(CatalogCache::class)->flush();
    }

    public function down(): void
    {
        if (app()->environment('testing')) {
            return;
        }

        Category::where('slug', 'birch-combos')->update([
            'name' => 'Festive Combos',
            'slug' => 'festive-combos',
            'description' => 'Our favourite pieces, gathered for the season — thoughtful gifts, kindly priced.',
        ]);

        app(CatalogCache::class)->flush();
    }
};
