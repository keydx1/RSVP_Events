<?php

namespace Tests\Feature;

use App\Mail\PasswordResetCodeMail;
use App\Models\Role;
use App\Models\User;
use App\Services\PasswordResetCodeService;
use Database\Seeders\DemoUsersSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    /** §11.2 test 1 */
    public function test_seeded_admin_can_log_in_and_is_told_the_role_server_side(): void
    {
        $this->seed(DemoUsersSeeder::class);

        $response = $this->postJson('/api/login', [
            'email' => 'carlalcantara22sh@gmail.com',
            'password' => 'Carl@12345',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.role.name', 'admin')
            ->assertJsonPath('data.user.email', 'carlalcantara22sh@gmail.com');

        $this->assertAuthenticated();
    }

    /** §11.2 test 2 */
    public function test_seeded_organizer_can_log_in(): void
    {
        $this->seed(DemoUsersSeeder::class);

        $this->postJson('/api/login', [
            'email' => 'banthings2@gmail.com',
            'password' => 'Ayban@12345',
        ])->assertOk()->assertJsonPath('data.role.name', 'organizer');
    }

    /** §11.2 test 3 — the gmail-only rule, even with the right password */
    public function test_non_gmail_addresses_are_rejected_even_with_valid_credentials(): void
    {
        $role = Role::where('name', 'admin')->first();
        User::factory()->create([
            'email' => 'carl@yahoo.com',
            'password' => Hash::make('Carl@12345'),
            'role_id' => $role->id,
        ]);

        $this->postJson('/api/login', ['email' => 'carl@yahoo.com', 'password' => 'Carl@12345'])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'The email must end with @gmail.com.');
    }

    /** §11.2 test 4 */
    public function test_registration_rejects_a_weak_password(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Test User',
            'email' => 'test@gmail.com',
            'password' => 'weakpass',
            'password_confirmation' => 'weakpass',
        ])->assertStatus(422)->assertJsonStructure(['errors' => ['password']]);
    }

    /** §11.2 test 5 */
    public function test_registration_accepts_a_strong_password_and_defaults_to_guest(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Test User',
            'email' => 'test@gmail.com',
            'password' => 'Strong@12345',
            'password_confirmation' => 'Strong@12345',
        ])->assertStatus(201)->assertJsonPath('data.role.name', 'guest');

        $this->assertDatabaseHas('users', ['email' => 'test@gmail.com']);
    }

    /** Only an admin can mint organizer/admin accounts; self-signup cannot. */
    public function test_registration_ignores_a_role_sent_by_the_client_and_stays_guest(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Climber',
            'email' => 'climber@gmail.com',
            'password' => 'Strong@12345',
            'password_confirmation' => 'Strong@12345',
            'role' => 'admin',
        ])->assertStatus(201)->assertJsonPath('data.role.name', 'guest');

        $this->assertDatabaseHas('users', ['email' => 'climber@gmail.com', 'role_id' => Role::where('name', 'guest')->first()->id]);
    }

    public function test_registration_rejects_a_non_gmail_address(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Test User',
            'email' => 'test@outlook.com',
            'password' => 'Strong@12345',
            'password_confirmation' => 'Strong@12345',
        ])->assertStatus(422)->assertJsonPath('errors.email.0', 'The email must end with @gmail.com.');
    }

    /** §11.2 test 8 */
    public function test_user_endpoint_requires_a_session(): void
    {
        $this->getJson('/api/user')->assertStatus(401);
    }

    /** §8.1 — the role is never accepted from the client */
    public function test_a_role_sent_by_the_client_is_ignored(): void
    {
        $this->seed(DemoUsersSeeder::class);

        $this->postJson('/api/login', [
            'email' => 'banthings2@gmail.com',
            'password' => 'Ayban@12345',
            'role' => 'admin',           // an attempt to pick a role
        ])->assertOk()->assertJsonPath('data.role.name', 'organizer');
    }

    public function test_wrong_password_returns_a_generic_anti_enumeration_message(): void
    {
        $this->seed(DemoUsersSeeder::class);

        $this->postJson('/api/login', [
            'email' => 'carlalcantara22sh@gmail.com',
            'password' => 'Wrong@12345',
        ])->assertStatus(422)->assertJsonPath('errors.email.0', 'Incorrect email or password.');
    }

    public function test_suspended_accounts_cannot_log_in(): void
    {
        $role = Role::where('name', 'organizer')->first();
        User::factory()->create([
            'email' => 'suspended@gmail.com',
            'password' => Hash::make('Strong@12345'),
            'role_id' => $role->id,
            'status' => 'suspended',
        ]);

        $this->postJson('/api/login', ['email' => 'suspended@gmail.com', 'password' => 'Strong@12345'])
            ->assertStatus(403);
    }

    public function test_logout_ends_the_session(): void
    {
        $this->seed(DemoUsersSeeder::class);
        $user = User::where('email', 'banthings2@gmail.com')->first();

        $this->actingAs($user)->postJson('/api/logout')->assertOk();
        $this->assertGuest();
    }

    public function test_logged_in_user_endpoint_returns_role(): void
    {
        $this->seed(DemoUsersSeeder::class);
        $user = User::where('email', 'carlalcantara22sh@gmail.com')->first();

        $this->actingAs($user)->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.role.name', 'admin');
    }

    public function test_forgot_password_emails_a_code_and_that_code_sets_a_new_password(): void
    {
        Mail::fake();

        $role = Role::where('name', 'guest')->firstOrFail();
        $user = User::factory()->create([
            'email' => 'code@gmail.com',
            'password' => Hash::make('Old@123456'),
            'role_id' => $role->id,
        ]);

        $this->postJson('/api/forgot-password', ['email' => 'code@gmail.com'])->assertOk();

        $code = null;
        Mail::assertSent(PasswordResetCodeMail::class, function (PasswordResetCodeMail $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        $this->assertNotNull($code);
        $this->assertMatchesRegularExpression('/^[0-9]{6}$/', $code);

        $this->postJson('/api/verify-reset-code', [
            'email' => 'code@gmail.com',
            'code' => $code,
        ])->assertOk();

        $this->postJson('/api/reset-password', [
            'email' => 'code@gmail.com',
            'code' => $code,
            'password' => 'NewStrong@12345',
            'password_confirmation' => 'NewStrong@12345',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewStrong@12345', $user->fresh()->password));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'code@gmail.com']);
    }

    public function test_a_wrong_or_expired_code_cannot_reset_the_password(): void
    {
        Mail::fake();

        $role = Role::where('name', 'guest')->firstOrFail();
        $user = User::factory()->create([
            'email' => 'expire@gmail.com',
            'password' => Hash::make('Old@123456'),
            'role_id' => $role->id,
        ]);

        $this->postJson('/api/forgot-password', ['email' => 'expire@gmail.com'])->assertOk();

        $code = null;
        Mail::assertSent(PasswordResetCodeMail::class, function (PasswordResetCodeMail $mail) use (&$code) {
            $code = $mail->code;

            return true;
        });

        $wrong = $code === '000000' ? '111111' : '000000';

        $this->postJson('/api/verify-reset-code', [
            'email' => 'expire@gmail.com',
            'code' => $wrong,
        ])->assertStatus(422)->assertJsonStructure(['errors' => ['code']]);

        DB::table('password_reset_tokens')->where('email', 'expire@gmail.com')->update([
            'created_at' => now()->subMinutes(PasswordResetCodeService::EXPIRES_MINUTES + 1),
        ]);

        $this->postJson('/api/reset-password', [
            'email' => 'expire@gmail.com',
            'code' => $code,
            'password' => 'NewStrong@12345',
            'password_confirmation' => 'NewStrong@12345',
        ])->assertStatus(422);

        $this->assertTrue(Hash::check('Old@123456', $user->fresh()->password));
    }

    public function test_forgot_password_stays_generic_for_unknown_addresses(): void
    {
        Mail::fake();

        $this->postJson('/api/forgot-password', ['email' => 'nobody@gmail.com'])->assertOk();

        Mail::assertNothingSent();
    }
}
