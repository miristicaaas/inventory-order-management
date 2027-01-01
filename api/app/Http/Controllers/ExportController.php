<?php

namespace App\Http\Controllers;

use App\Jobs\GenerateExport;
use App\Models\Export;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $exports = Export::query()->where('user_id', $request->user()->id)->orderByDesc('id')->limit(20)->get();

        return response()->json(['data' => $exports->map($this->present(...))]);
    }

    /** Laporan dibuat oleh worker antrean, jadi permintaan ini langsung selesai (202 Accepted). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['type' => ['required', Rule::in(Export::TYPES)]]);
        $export = Export::create(['user_id' => $request->user()->id, 'type' => $data['type']]);
        GenerateExport::dispatch($export);

        return response()->json(['data' => $this->present($export->refresh())], 202);
    }

    public function download(Request $request, Export $export): StreamedResponse
    {
        // 404, bukan 403, supaya keberadaan laporan orang lain tidak terungkap.
        abort_unless($export->user_id === $request->user()->id && $export->status === 'ready', 404);

        return Storage::download($export->path, sprintf('%s-%s.csv', $export->type, $export->created_at->format('Ymd-His')));
    }

    /** @return array<string, mixed> */
    private function present(Export $export): array
    {
        return [
            'id' => $export->id, 'type' => $export->type, 'status' => $export->status,
            'created_at' => $export->created_at->toIso8601String(),
        ];
    }
}
