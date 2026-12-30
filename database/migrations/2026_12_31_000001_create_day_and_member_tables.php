<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_admin')->default(false);
            $table->string('timezone', 64)->default('Asia/Kolkata');
        });

        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->string('name', 64)->unique();
            $table->string('value')->nullable();
            $table->timestamps();
        });

        Schema::create('invites', function (Blueprint $table) {
            $table->id();
            $table->string('label', 80);
            $table->char('token_hash', 64)->unique();
            $table->boolean('makes_admin')->default(false);
            $table->dateTime('expires_at');
            $table->dateTime('used_at')->nullable();
            $table->foreignId('used_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 200);
            $table->text('notes')->nullable();
            $table->date('due_on')->nullable();
            $table->date('done_on')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'due_on']);
            $table->index(['user_id', 'done_on']);
        });

        Schema::create('day_goals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->string('title', 200);
            $table->boolean('done')->default(false);
            $table->timestamps();
            $table->index(['user_id', 'day']);
        });

        Schema::create('day_priorities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->string('title', 200);
            $table->boolean('done')->default(false);
            $table->timestamps();
            $table->unique(['user_id', 'day']);
        });
    }

    public function down(): void
    {
        foreach (['day_priorities', 'day_goals', 'tasks', 'invites', 'settings'] as $table) {
            Schema::dropIfExists($table);
        }

        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['is_admin', 'timezone']));
    }
};
