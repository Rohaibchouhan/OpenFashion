<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('newsletter_subscriptions', function (Blueprint $table) {
            $table->string('confirmation_token_hash', 64)->nullable()->after('status')->index();
            $table->timestamp('confirmation_expires_at')->nullable()->after('confirmation_token_hash');
            $table->timestamp('confirmed_at')->nullable()->after('confirmation_expires_at');
            $table->string('unsubscribe_token_hash', 64)->nullable()->after('confirmed_at')->index();
            $table->timestamp('unsubscribed_at')->nullable()->after('unsubscribe_token_hash');
        });
    }

    public function down(): void
    {
        Schema::table('newsletter_subscriptions', function (Blueprint $table) {
            $table->dropIndex(['confirmation_token_hash']);
            $table->dropIndex(['unsubscribe_token_hash']);
            $table->dropColumn([
                'confirmation_token_hash',
                'confirmation_expires_at',
                'confirmed_at',
                'unsubscribe_token_hash',
                'unsubscribed_at',
            ]);
        });
    }
};
