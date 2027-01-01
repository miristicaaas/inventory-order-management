<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CommandTest extends TestCase
{
    private const QUESTION = 'Kata sandi (minimal 10 karakter, huruf dan angka)';

    public function test_first_account_can_be_created(): void
    {
        $this->artisan('app:create-user', ['email' => 'baru@contoh.test', 'name' => 'Baru', 'role' => 'sales'])
            ->expectsQuestion(self::QUESTION, 'panjang-dan-1')->assertSuccessful();

        $this->assertTrue(Hash::check('panjang-dan-1', User::query()->where('email', 'baru@contoh.test')->firstOrFail()->password));
    }

    public function test_weak_password_and_unknown_role_are_rejected(): void
    {
        $this->artisan('app:create-user', ['email' => 'a@contoh.test', 'name' => 'A', 'role' => 'sales'])
            ->expectsQuestion(self::QUESTION, 'pendek')->assertFailed();
        $this->artisan('app:create-user', ['email' => 'a@contoh.test', 'name' => 'A', 'role' => 'bos'])
            ->expectsQuestion(self::QUESTION, 'panjang-dan-1')->assertFailed();
        $this->assertDatabaseCount('users', 0);
    }

    public function test_warehouse_codes_are_unique(): void
    {
        $this->artisan('app:create-warehouse', ['code' => 'GD-01', 'name' => 'Utama'])->assertSuccessful();
        $this->artisan('app:create-warehouse', ['code' => 'GD-01', 'name' => 'Ganda'])->assertFailed();
        $this->assertSame(1, Warehouse::query()->count());
    }
}
