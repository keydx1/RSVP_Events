<?php

namespace App\Http\Controllers\Api\Guest;

use App\Http\Controllers\Controller;
use App\Http\Resources\GuestResource;
use App\Models\Guest;
use App\Support\ApiResponse;
use Illuminate\Http\Request;

class GuestInvitationsController extends Controller
{
    /**
     * GET /api/guest/invitations
     * All invitations addressed to the signed-in account's email (§4.3 rule 5).
     */
    public function index(Request $request)
    {
        $email = $request->user('sanctum')->email;

        $invitations = Guest::with(['event.theme', 'rsvp'])
            ->where('email', $email)
            ->orderByDesc('created_at')
            ->get();

        // Also surface invitations addressed to the guest account by user_id.
        $byUser = Guest::with(['event.theme', 'rsvp'])
            ->where('user_id', $request->user('sanctum')->id)
            ->get();

        $all = $invitations->merge($byUser)->unique('id')->values();

        return ApiResponse::data(GuestResource::collection($all)->resolve());
    }
}
