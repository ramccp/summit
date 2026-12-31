<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\DayGoalController;
use App\Http\Controllers\EntryController;
use App\Http\Controllers\MoneyController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TodayController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/today')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('today/{date?}', [TodayController::class, 'show'])->name('today');
    Route::put('today/{date}/priority', [TodayController::class, 'priority'])->name('priority.update');

    Route::resource('goals', DayGoalController::class)->only(['store', 'update', 'destroy']);
    Route::resource('tasks', TaskController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::get('money/setup', [MoneyController::class, 'setup'])->name('money.setup');
    Route::get('money/{month?}', [MoneyController::class, 'show'])->name('money');
    Route::put('money/{month}/budgets', [MoneyController::class, 'budgets'])->name('budgets.update');
    Route::resource('entries', EntryController::class)->only(['store', 'update', 'destroy']);
    Route::get('entries/{entry}/bill', [EntryController::class, 'bill'])->name('entries.bill');
    Route::resource('accounts', AccountController::class)->only(['store', 'update', 'destroy']);
    Route::put('accounts/{account}/restore', [AccountController::class, 'restore'])->name('accounts.restore');
    Route::resource('categories', CategoryController::class)->only(['store', 'update', 'destroy']);
    Route::put('categories/{category}/restore', [CategoryController::class, 'restore'])->name('categories.restore');
});

require __DIR__.'/settings.php';
