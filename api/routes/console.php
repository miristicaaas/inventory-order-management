<?php

use App\Models\Export;
use Illuminate\Support\Facades\Schedule;

Schedule::command('model:prune', ['--model' => [Export::class]])->daily();
