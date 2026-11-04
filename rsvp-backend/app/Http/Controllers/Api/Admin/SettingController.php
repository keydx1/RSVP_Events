<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateSettingsRequest;
use App\Http\Resources\SystemSettingResource;
use App\Models\SystemSetting;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
//settings
class SettingController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/admin/settings — A11 */
    public function index(Request $request)
    {
        $settings = SystemSetting::query()
            ->when($request->filled('group'), fn ($q) => $q->where('group', $request->string('group')))
            ->orderBy('group')->orderBy('key')
            ->get();

        return ApiResponse::data(
            SystemSettingResource::collection($settings)->resolve(),
            null,
            200,
            ['groups' => SystemSetting::distinct()->orderBy('group')->pluck('group')]
        );
    }

    /** PUT /api/admin/settings */
    public function update(UpdateSettingsRequest $request)
    {
        $updated = [];

        foreach ($request->validated('settings') as $row) {
            $setting = SystemSetting::where('key', $row['key'])->first();

            if (! $setting) {
                continue;
            }

            $old = $setting->value;
            $setting->update([
                'value' => is_array($row['value']) ? json_encode($row['value']) : (string) ($row['value'] ?? ''),
                'updated_by' => $request->user('sanctum')->id,
            ]);

            $this->audit->log('setting.updated', $setting, ['value' => $old], ['value' => $setting->value]);
            $updated[] = $setting;
        }

        return ApiResponse::data(
            SystemSettingResource::collection(collect($updated))->resolve(),
            'Settings saved.'
        );
    }
}
