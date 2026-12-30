<?php

use App\Http\Controllers\DayGoalController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TodayController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/today')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('today/{date?}', [TodayController::class, 'show'])->name('today');
    Route::put('today/{date}/priority', [TodayController::class, 'priority'])->name('priority.update');

    Route::resource('goals', DayGoalController::class)->only(['store', 'update', 'destroy']);
    Route::resource('tasks', TaskController::class)->only(['index', 'store', 'update', 'destroy']);
});

require __DIR__.'/settings.php';
