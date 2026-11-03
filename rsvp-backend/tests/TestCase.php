<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        /*
         * Sanctum only engages the session + cookie middleware when the request
         * carries an Origin/Referer that matches `sanctum.stateful` (§7.1). The
         * browser always sends one; the test client has to be told to as well,
         * otherwise every session-touching endpoint behaves as a stateless API.
         */
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ]);
    }
}
