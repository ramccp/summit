<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('groups', function (Blueprint $table) {
            $table->id();
            $table->string('name', 40);
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // Like a budget limit, a cap holds from its month onward until a later month sets a new one.
        Schema::create('group_caps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained()->cascadeOnDelete();
            $table->char('month', 7);
            $table->unsignedBigInteger('amount');
            $table->timestamps();
            $table->unique(['group_id', 'month']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('group_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedTinyInteger('group_color')->nullable();
        });

        Schema::table('invites', function (Blueprint $table) {
            $table->foreignId('group_id')->nullable()->constrained()->cascadeOnDelete();
        });

        // Set on an expense its owner chose to share. It is still that member's own entry.
        Schema::table('entries', function (Blueprint $table) {
            $table->foreignId('group_id')->nullable()->constrained()->nullOnDelete();
            $table->index(['group_id', 'happened_on']);
        });
    }

    public function down(): void
    {
        Schema::table('entries', function (Blueprint $table) {
            $table->dropForeign(['group_id']);
            $table->dropIndex(['group_id', 'happened_on']);
            $table->dropColumn('group_id');
        });
        Schema::table('invites', fn (Blueprint $table) => $table->dropConstrainedForeignId('group_id'));
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('group_id');
            $table->dropColumn('group_color');
        });
        Schema::dropIfExists('group_caps');
        Schema::dropIfExists('groups');
    }
};
