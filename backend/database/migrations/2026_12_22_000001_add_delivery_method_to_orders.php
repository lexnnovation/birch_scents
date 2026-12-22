<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Checkout offers Pickup, Delivery by area and Book your own ride. Additive:
 * existing orders become "delivery" with no area, and code deployed before
 * this keeps working. Pickup and own-ride orders have no address.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('delivery_method')->default('delivery');
            // The area's name as the customer saw it, kept even if the list changes.
            $table->string('delivery_zone')->nullable();
            $table->string('delivery_address')->nullable()->change();
            $table->string('delivery_city')->nullable()->change();
        });
    }

    public function down(): void
    {
        // The address columns stay nullable: orders without one may exist.
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['delivery_method', 'delivery_zone']);
        });
    }
};
