<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The single JSON envelope used by every endpoint (§5.4).
 */
class ApiResponse
{
    public static function data(mixed $data = null, ?string $message = null, int $status = 200, array $meta = []): JsonResponse
    {
        return response()->json([
            'data' => $data,
            'meta' => $meta,
            'message' => $message,
            'errors' => null,
        ], $status);
    }

    /** Wrap a resource in the envelope (never a raw model). */
    public static function resource(JsonResource $resource, ?string $message = null, int $status = 200): JsonResponse
    {
        return self::data($resource->resolve(), $message, $status);
    }

    /**
     * Paginated list with the standard meta block.
     *
     * @param  class-string<JsonResource>  $resourceClass
     */
    public static function paginate(LengthAwarePaginator $paginator, string $resourceClass, ?string $message = null, array $extraMeta = []): JsonResponse
    {
        $items = $resourceClass::collection($paginator->items())->resolve();

        return self::data($items, $message, 200, [
            'page' => $paginator->currentPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'last_page' => $paginator->lastPage(),
            ...$extraMeta,
        ]);
    }

    public static function created(JsonResource|array|null $data = null, ?string $message = 'Created.'): JsonResponse
    {
        $payload = $data instanceof JsonResource ? $data->resolve() : $data;

        return self::data($payload, $message, 201);
    }

    public static function message(string $message, int $status = 200): JsonResponse
    {
        return self::data(null, $message, $status);
    }

    public static function error(string $message, int $status = 400, array $errors = []): JsonResponse
    {
        return response()->json([
            'data' => null,
            'meta' => [],
            'message' => $message,
            'errors' => (object) $errors,
        ], $status);
    }
}
