<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Jobs\GenerateExport;
use App\Models\Export;
use App\Models\Warehouse;
use App\Support\Csv;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ExportTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
    }

    public function test_export_is_queued(): void
    {
        Queue::fake();
        $this->actingAs($this->user())->postJson('/api/exports', ['type' => 'stocks'])->assertAccepted()->assertJsonPath('data.status', 'pending');
        Queue::assertPushed(GenerateExport::class);
    }

    public function test_every_report_type_can_be_downloaded(): void
    {
        $this->productWithStock(Warehouse::factory()->create(), 7, ['sku' => 'EKSPOR-1', 'name' => '=1+1']);
        $this->actingAs($this->user());

        foreach (Export::TYPES as $type) {
            $id = $this->postJson('/api/exports', ['type' => $type])->assertAccepted()->assertJsonPath('data.status', 'ready')->json('data.id');
            $csv = $this->get("/api/exports/{$id}/download")->assertOk()->streamedContent();
            $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
            if ($type !== 'orders') {
                $this->assertStringContainsString("EKSPOR-1,'=1+1", $csv);
            }
        }
    }

    public function test_reports_are_private_to_their_owner(): void
    {
        $id = $this->actingAs($this->user())->postJson('/api/exports', ['type' => 'stocks'])->json('data.id');

        $this->actingAs($this->user(Role::Sales))->get("/api/exports/{$id}/download")->assertNotFound();
        $this->getJson('/api/exports')->assertJsonCount(0, 'data');
    }

    public function test_formula_cells_are_neutralised_but_numbers_are_kept(): void
    {
        $this->assertSame("'=SUM(A1)", Csv::cell('=SUM(A1)'));
        $this->assertSame("'@cmd", Csv::cell('@cmd'));
        $this->assertSame('-4', Csv::cell(-4));
        $this->assertSame('Kopi', Csv::cell('Kopi'));
    }

    public function test_old_reports_are_pruned_with_their_files(): void
    {
        $this->actingAs($this->user())->postJson('/api/exports', ['type' => 'stocks']);
        $export = Export::query()->firstOrFail();
        Storage::assertExists($export->path);

        $this->travel(8)->days();
        $this->artisan('model:prune', ['--model' => [Export::class]])->assertSuccessful();
        Storage::assertMissing($export->path);
        $this->assertDatabaseCount('exports', 0);
    }
}
