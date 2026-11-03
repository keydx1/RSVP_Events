<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Http\Requests\ImportGuestsRequest;
use App\Http\Resources\GuestResource;
use App\Models\Event;
use App\Models\Guest;
use App\Services\AuditService;
use App\Services\GuestImportService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;

class GuestImportController extends Controller
{
    public function __construct(
        private GuestImportService $importer,
        private AuditService $audit,
    ) {}

    /**
     * POST /api/organizer/events/{event}/guests/import — O8
     * One call covers the wizard's upload → map → preview → confirm steps;
     * pass ?dry_run=1 for the preview step.
     */
    public function import(ImportGuestsRequest $request, Event $event)
    {
        $parsed = $this->importer->parse($request->file('file'));

        if ($request->boolean('dry_run') || $request->input('step') === 'preview') {
            return ApiResponse::data([
                'headers' => $parsed['headers'],
                'preview' => array_slice($parsed['rows'], 0, 20),
                'total_rows' => count($parsed['rows']),
                'steps' => ['upload', 'map', 'preview', 'confirm'],
            ], 'Preview ready.');
        }

        $result = $this->importer->persist($event, $parsed['rows']);

        $this->audit->log('guests.imported', $event, [], [
            'imported' => $result['imported'],
            'skipped' => $result['skipped'],
        ]);

        return ApiResponse::data([
            'batch_id' => $result['batch_id'],
            'imported' => $result['imported'],
            'skipped' => $result['skipped'],
            'guests' => GuestResource::collection(collect($result['guests']))->resolve(),
        ], "{$result['imported']} guest(s) imported.");
    }

    /** GET /api/organizer/events/{event}/guests/import/{batch}/status — O8 */
    public function status(Event $event, string $batch)
    {
        $guests = Guest::where('event_id', $event->id)->where('import_batch_id', $batch)->get();

        return ApiResponse::data([
            'batch_id' => $batch,
            'imported' => $guests->count(),
            'status' => 'completed',
            'guests' => GuestResource::collection($guests)->resolve(),
        ]);
    }
}
