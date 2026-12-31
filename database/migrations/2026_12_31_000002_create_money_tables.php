<?php

use App\Models\User;
use App\Support\StarterMoney;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Every amount is in whole paise. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            $table->string('kind', 10);
            // What it held before the first entry. Money owed on a card is negative.
            $table->bigInteger('opening')->default(0);
            $table->boolean('archived')->default(false);
            $table->timestamps();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            $table->string('kind', 10);
            $table->string('icon', 30)->default('other');
            $table->boolean('archived')->default(false);
            $table->timestamps();
        });

        Schema::create('entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10);
            $table->unsignedBigInteger('amount');
            $table->date('happened_on');
            $table->foreignId('account_id')->constrained()->cascadeOnDelete();
            $table->foreignId('to_account_id')->nullable()->constrained('accounts')->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('note', 300)->nullable();
            $table->string('bill')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'happened_on']);
        });

        // A limit holds from its month onward, until a later month sets a new one.
        Schema::create('budgets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->char('month', 7);
            $table->unsignedBigInteger('amount');
            $table->timestamps();
            $table->unique(['category_id', 'month']);
        });

        User::query()->each(fn (User $user) => StarterMoney::giveTo($user));
    }

    public function down(): void
    {
        foreach (['budgets', 'entries', 'categories', 'accounts'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
