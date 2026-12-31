<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\DayGoalController;
use App\Http\Controllers\EntryController;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\GymController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\HealthPlanController;
use App\Http\Controllers\MoneyController;
use App\Http\Controllers\RepeatingController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TodayController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/today')->name('home');

Route::get('join', [GroupController::class, 'joining'])->name('group.joining');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('today/{date?}', [TodayController::class, 'show'])->name('today');
    Route::put('today/{date}/priority', [TodayController::class, 'priority'])->name('priority.update');

    Route::resource('goals', DayGoalController::class)->only(['store', 'update', 'destroy']);
    Route::resource('tasks', TaskController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::get('bills/{month?}', [RepeatingController::class, 'index'])->name('bills');
    Route::resource('repeating', RepeatingController::class)->only(['store', 'update', 'destroy']);
    Route::post('repeating/{repeating}/pay', [RepeatingController::class, 'pay'])->name('repeating.pay');
    Route::put('repeating/{repeating}/skip', [RepeatingController::class, 'skip'])->name('repeating.skip');

    Route::get('money/setup', [MoneyController::class, 'setup'])->name('money.setup');
    Route::get('money/{month?}', [MoneyController::class, 'show'])->name('money');
    Route::put('money/{month}/budgets', [MoneyController::class, 'budgets'])->name('budgets.update');
    Route::get('group/{month?}', [GroupController::class, 'show'])->name('group');
    Route::post('group', [GroupController::class, 'store'])->name('group.store');
    Route::put('group/{month}/cap', [GroupController::class, 'cap'])->name('group.cap');
    Route::post('group/invites', [GroupController::class, 'invite'])->middleware('throttle:20,1')->name('group.invite');
    Route::delete('group/invites/{invite}', [GroupController::class, 'revoke'])->name('group.revoke');
    Route::delete('group/members/{user}', [GroupController::class, 'depart'])->name('group.depart');
    Route::post('join', [GroupController::class, 'join'])->middleware('throttle:20,1')->name('group.join');

    Route::prefix('health')->group(function () {
        Route::get('progress', [HealthController::class, 'progress'])->name('health.progress');
        Route::put('targets', [HealthController::class, 'targets'])->name('health.targets');
        Route::delete('meals/{meal}', [HealthController::class, 'uneat'])->name('health.uneat');
        Route::get('plans/{plan}/file', [HealthPlanController::class, 'file'])->name('plans.file');
        Route::resource('plans', HealthPlanController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::get('gym/{date?}', [GymController::class, 'show'])->name('gym');
        Route::post('gym/{date}/sets', [GymController::class, 'store'])->name('gym.store');
        Route::delete('sets/{set}', [GymController::class, 'destroy'])->name('gym.destroy');
        Route::get('{date?}', [HealthController::class, 'show'])->name('health');
        Route::put('{date}', [HealthController::class, 'update'])->name('health.update');
        Route::post('{date}/meals', [HealthController::class, 'eat'])->name('health.eat');
        Route::post('{date}/planned/{item}', [HealthController::class, 'eatPlanned'])->name('health.planned');
    });

    Route::resource('entries', EntryController::class)->only(['store', 'update', 'destroy']);
    Route::get('entries/{entry}/bill', [EntryController::class, 'bill'])->name('entries.bill');
    Route::resource('accounts', AccountController::class)->only(['store', 'update', 'destroy']);
    Route::put('accounts/{account}/restore', [AccountController::class, 'restore'])->name('accounts.restore');
    Route::resource('categories', CategoryController::class)->only(['store', 'update', 'destroy']);
    Route::put('categories/{category}/restore', [CategoryController::class, 'restore'])->name('categories.restore');
});

require __DIR__.'/settings.php';
