<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Weights are whole grams, water is millilitres, protein is tenths of a gram. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('health_days', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->unsignedInteger('water')->default(0);
            $table->unsignedInteger('steps')->nullable();
            $table->unsignedInteger('weight')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'day']);
        });

        Schema::create('health_targets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('water')->default(2500);
            $table->unsignedInteger('steps')->default(8000);
            // Empty means: use the diet plan's own total.
            $table->unsignedInteger('kcal')->nullable();
            $table->unsignedInteger('protein')->nullable();
            $table->unsignedInteger('weight')->nullable();
            $table->timestamps();
        });

        Schema::create('health_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10);
            $table->string('title', 80);
            $table->date('starts_on');
            $table->date('ends_on');
            $table->string('file')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'kind', 'starts_on']);
        });

        Schema::create('plan_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('health_plan_id')->constrained()->cascadeOnDelete();
            // 1 is Monday, 7 is Sunday, empty is every day.
            $table->unsignedTinyInteger('weekday')->nullable();
            $table->string('name', 120);
            $table->string('slot', 10)->nullable();
            $table->decimal('qty', 8, 2)->nullable();
            $table->string('unit', 20)->nullable();
            $table->unsignedInteger('kcal')->nullable();
            $table->unsignedInteger('protein')->nullable();
            $table->unsignedTinyInteger('sets')->nullable();
            $table->string('reps', 20)->nullable();
            $table->unsignedInteger('weight')->nullable();
        });

        Schema::create('meals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->string('slot', 10);
            $table->string('name', 120);
            $table->decimal('qty', 8, 2);
            $table->string('unit', 20);
            $table->unsignedInteger('kcal')->nullable();
            $table->unsignedInteger('protein')->nullable();
            $table->foreignId('plan_item_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'day']);
        });

        Schema::create('workout_sets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->string('exercise', 120);
            $table->unsignedInteger('weight')->default(0);
            $table->unsignedSmallInteger('reps');
            $table->timestamps();
            $table->index(['user_id', 'day']);
            $table->index(['user_id', 'exercise', 'day']);
        });
    }

    public function down(): void
    {
        foreach (['workout_sets', 'meals', 'plan_items', 'health_plans', 'health_targets', 'health_days'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
