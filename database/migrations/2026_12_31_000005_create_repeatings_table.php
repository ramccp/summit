<?php

use App\Models\User;
use App\Support\StarterMoney;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Rent, loan EMIs, bills and income that come round again. Amounts are in whole paise. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('repeatings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 10);
            $table->string('name', 80);
            $table->string('every', 10)->default('month');
            // The first due date. Every other one is counted from it.
            $table->date('starts_on');
            $table->date('ends_on')->nullable();
            // From which due date each amount holds, so a rise never rewrites the past.
            $table->json('amounts');
            $table->json('skipped')->nullable();
            $table->foreignId('account_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('shared')->default(false);
            $table->string('person', 80)->nullable();
            $table->unsignedBigInteger('deposit')->nullable();
            // A loan: what is owed before the first due date, and hundredths of a percent a year.
            $table->unsignedBigInteger('principal')->nullable();
            $table->unsignedInteger('rate')->nullable();
            $table->boolean('stopped')->default(false);
            $table->timestamps();
        });

        // A payment is an ordinary entry that says which due date it settles.
        Schema::table('entries', function (Blueprint $table) {
            $table->foreignId('repeating_id')->nullable()->constrained()->nullOnDelete();
            $table->date('due_on')->nullable();
        });

        User::query()->each(fn (User $user) => StarterMoney::giveRepeating($user));
    }

    public function down(): void
    {
        Schema::table('entries', function (Blueprint $table) {
            $table->dropConstrainedForeignId('repeating_id');
            $table->dropColumn('due_on');
        });
        Schema::dropIfExists('repeatings');
    }
};
