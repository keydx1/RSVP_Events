<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use App\Support\ApiResponse;
//reports
class ReportController extends Controller
{
    public function __construct(private ReportService $reports) {}

    /** GET /api/admin/reports/overview — A9 */
    public function overview()
    {
        return ApiResponse::data($this->reports->adminOverview());
    }
}
