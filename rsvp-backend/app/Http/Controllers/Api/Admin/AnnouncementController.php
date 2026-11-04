<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAnnouncementRequest;
use App\Http\Resources\AnnouncementResource;
use App\Models\Announcement;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
//announcement controller
class AnnouncementController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/admin/announcements — A12 */
    public function index(Request $request)
    {
        $items = Announcement::with('author')
            ->when($request->filled('audience'), fn ($q) => $q->where('audience', $request->string('audience')))
            ->when($request->boolean('active_only'), fn ($q) => $q->active())
            ->orderByDesc('created_at')
            ->paginate(min((int) $request->integer('per_page', 20), 100));

        return ApiResponse::paginate($items, AnnouncementResource::class);
    }

    /** POST /api/admin/announcements */
    public function store(StoreAnnouncementRequest $request)
    {
        $data = $request->validated();
        $data['created_by'] = $request->user('sanctum')->id;
        $data['published_at'] = $data['published_at'] ?? now();
        $data['channels'] = $data['channels'] ?? ['in_app'];

        $announcement = Announcement::create($data);
        $this->audit->log('announcement.published', $announcement, [], ['title' => $announcement->title]);

        return ApiResponse::created(new AnnouncementResource($announcement->load('author')), 'Announcement published.');
    }

    /** GET /api/admin/announcements/{announcement} */
    public function show(Announcement $announcement)
    {
        return ApiResponse::resource(new AnnouncementResource($announcement->load('author')));
    }

    /** DELETE /api/admin/announcements/{announcement} */
    public function destroy(Announcement $announcement)
    {
        $this->audit->log('announcement.deleted', $announcement, ['title' => $announcement->title], []);
        $announcement->delete();

        return ApiResponse::message('Announcement deleted.');
    }
}
