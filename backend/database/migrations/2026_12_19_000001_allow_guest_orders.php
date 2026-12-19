<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Guest checkout: an order no longer needs an account. Additive and nullable,
 * so existing orders, and code deployed before this, keep working unchanged.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->nullable()->change();
            $table->string('customer_email')->nullable();
            // SHA-256 of the secret key in the customer's confirmation link.
            $table->string('access_key_hash', 64)->nullable();
        });
    }

    public function down(): void
    {
        // user_id stays nullable: guest orders may exist, and they must not be
        // lost to a rollback.
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['customer_email', 'access_key_hash']);
        });
    }
};
