<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Name Your Price promo. A variant with `min_offer_pesewas` set can be bought
 * on the promotions page at any customer-chosen amount from that minimum up
 * to its normal `price_pesewas`. The shop price itself never changes.
 * `order_items.is_name_your_price` records which lines were bought that way,
 * so order history and the back office can tell them apart.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->bigInteger('min_offer_pesewas')->nullable()->after('compare_at_pesewas');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->boolean('is_name_your_price')->default(false)->after('line_total_pesewas');
        });
    }

    public function down(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn('min_offer_pesewas');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn('is_name_your_price');
        });
    }
};
