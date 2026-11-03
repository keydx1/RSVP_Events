<?php

namespace Tests\Unit;

use App\Rules\StrongPassword;
use PHPUnit\Framework\TestCase;

class PasswordPolicyTest extends TestCase
{
    /**
     * §8.4 — the seeded demo passwords must always satisfy the current policy,
     * otherwise the demo accounts silently rot.
     */
    public function test_seeded_demo_passwords_pass_the_strong_password_policy(): void
    {
        $this->assertTrue(StrongPassword::passes('Carl@12345'), 'seeded admin password must pass');
        $this->assertTrue(StrongPassword::passes('Ayban@12345'), 'seeded organizer password must pass');
    }

    /**
     * @dataProvider weakPasswords
     */
    public function test_weak_passwords_are_rejected(string $password): void
    {
        $this->assertFalse(StrongPassword::passes($password), "'{$password}' should be rejected");
    }

    public static function weakPasswords(): array
    {
        return [
            'too short' => ['Ab1@'],
            'no uppercase' => ['carl@12345'],
            'no lowercase' => ['CARL@12345'],
            'no digit' => ['Carl@abcde'],
            'no symbol' => ['Carl1234567'],
            'contains whitespace' => ['Carl @12345'],
            'blocklisted' => ['password'],
            'blocklisted qwerty' => ['qwerty123'],
            'blocklisted 9 digits' => ['123456789'],
        ];
    }

    /**
     * @dataProvider strongPasswords
     */
    public function test_strong_passwords_are_accepted(string $password): void
    {
        $this->assertTrue(StrongPassword::passes($password), "'{$password}' should be accepted");
    }

    public static function strongPasswords(): array
    {
        return [
            ['Strong@12345'],
            ['Carl@12345'],
            ['Ayban@12345'],
            ['P@ssw0rd-Long'],
            ['aB3$567890'],
        ];
    }
}
