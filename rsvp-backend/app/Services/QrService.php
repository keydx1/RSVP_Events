<?php

namespace App\Services;

use SimpleSoftwareIO\QrCode\Facades\QrCode;

class QrService
{
    /**
     * Render a QR for the given payload as a data URI usable in <img src>.
     * Falls back to SVG when the GD/Imagick PNG driver is unavailable.
     */
    public function dataUri(string $payload, int $size = 260): string
    {
        try {
            $png = QrCode::format('png')->size($size)->margin(1)->generate($payload);

            return 'data:image/png;base64,'.base64_encode($png);
        } catch (\Throwable) {
            $svg = QrCode::format('svg')->size($size)->margin(1)->generate($payload);

            return 'data:image/svg+xml;base64,'.base64_encode($svg);
        }
    }

    /** Raw SVG markup (used by the PDF ticket). */
    public function svg(string $payload, int $size = 220): string
    {
        return (string) QrCode::format('svg')->size($size)->margin(1)->generate($payload);
    }
}
