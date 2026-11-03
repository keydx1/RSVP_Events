<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\FeedbackResource;
use App\Models\Event;
use App\Models\Feedback;
use App\Services\ReportService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EventReportController extends Controller
{
    public function __construct(private ReportService $reports) {}

    /** GET /api/organizer/events/{event}/reports — O12 */
    public function index(Event $event)
    {
        return ApiResponse::data([
            'summary' => $this->reports->eventSummary($event),
            'event' => (new EventResource($event->load(['category', 'theme'])))->resolve(),
        ]);
    }

    /** GET /api/organizer/events/{event}/feedback — O12 */
    public function feedback(Request $request, Event $event)
    {
        $items = Feedback::with('guest')
            ->where('event_id', $event->id)
            ->when($request->filled('rating'), fn ($q) => $q->where('rating', $request->integer('rating')))
            ->orderByDesc('submitted_at')
            ->paginate(min((int) $request->integer('per_page', 20), 100));

        return ApiResponse::paginate($items, FeedbackResource::class);
    }

    /** GET /api/organizer/events/{event}/reports/export — CSV */
    public function export(Event $event): StreamedResponse
    {
        $summary = $this->reports->eventSummary($event);

        return response()->streamDownload(function () use ($summary) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Metric', 'Value']);
            foreach ($summary as $section => $values) {
                if (is_array($values)) {
                    foreach ($values as $k => $v) {
                        fputcsv($out, ["{$section}.{$k}", is_array($v) ? json_encode($v) : $v]);
                    }
                } else {
                    fputcsv($out, [$section, $values]);
                }
            }
            fclose($out);
        }, 'report-'.$event->slug.'.csv', ['Content-Type' => 'text/csv']);
    }
}
