<?php

namespace App\Console\Commands;

use App\Models\Warehouse;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class CreateWarehouse extends Command
{
    protected $signature = 'app:create-warehouse {code} {name}';

    protected $description = 'Menambah gudang';

    public function handle(): int
    {
        $validator = Validator::make($this->arguments(), [
            'code' => ['required', 'string', 'max:20', Rule::unique('warehouses')],
            'name' => ['required', 'string', 'max:100'],
        ]);
        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }
        $warehouse = Warehouse::create($validator->validated());
        $this->info("{$warehouse->name} ({$warehouse->code}) ditambahkan.");

        return self::SUCCESS;
    }
}
