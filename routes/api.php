<?php

use App\Http\Controllers\ScoreApiController;
use Illuminate\Support\Facades\Route;

Route::get('/scores', [ScoreApiController::class, 'index']);
Route::post('/scores', [ScoreApiController::class, 'store']);
