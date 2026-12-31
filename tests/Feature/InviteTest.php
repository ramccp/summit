<?php

namespace Tests\Feature;

use App\Actions\Fortify\CreateNewUser;
use App\Models\Invite;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class InviteTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, string> */
    private function form(string $email, string $link = ''): array
    {
        parse_str((string) parse_url($link, PHP_URL_QUERY), $query);

        return [
            'name' => 'New Member', 'email' => $email, 'timezone' => 'Asia/Calcutta',
            'password' => 'password', 'password_confirmation' => 'password',
            'invite' => $query['invite'] ?? '',
        ];
    }

    public function test_sign_up_is_closed_without_an_invite()
    {
        $this->get(route('register'))->assertInertia(fn (Assert $page) => $page->where('canJoin', false));
        $this->post(route('register.store'), $this->form('a@example.com'))->assertSessionHasErrors('invite');
        $this->assertGuest();
        $this->assertDatabaseCount('users', 0);
    }

    public function test_an_invite_works_once()
    {
        [, $link] = Invite::issue('Someone');
        $this->get($link)->assertInertia(fn (Assert $page) => $page->where('canJoin', true));
        $this->post(route('register.store'), $this->form('a@example.com', $link))->assertRedirect('/today');

        $user = User::sole();
        $this->assertFalse($user->is_admin);
        $this->assertNotNull($user->email_verified_at);

        $this->post(route('logout'));
        $this->post(route('register.store'), $this->form('b@example.com', $link))->assertSessionHasErrors('invite');
        $this->assertDatabaseCount('users', 1);
    }

    public function test_an_expired_invite_is_refused()
    {
        [, $link] = Invite::issue('Someone');
        $this->travel(8)->days();
        $this->post(route('register.store'), $this->form('a@example.com', $link))->assertSessionHasErrors('invite');
    }

    public function test_the_owner_link_makes_the_owner()
    {
        [, $link] = Invite::issue('Owner', admin: true);
        $this->post(route('register.store'), [...$this->form('a@example.com', $link), 'is_admin' => 0]);
        $this->assertTrue(User::sole()->is_admin);
    }

    public function test_open_sign_up_still_needs_a_confirmed_email()
    {
        Setting::switch('open_signup', true);
        $this->post(route('register.store'), [...$this->form('a@example.com'), 'is_admin' => 1]);
        $this->assertFalse(User::sole()->is_admin);
        $this->assertNull(User::sole()->email_verified_at);
        $this->get(route('today'))->assertRedirect(route('verification.notice'));
    }

    public function test_only_the_owner_manages_members()
    {
        $this->actingAs(User::factory()->create());
        $this->get(route('members.index'))->assertNotFound();
        $this->post(route('members.invite'), ['label' => 'x'])->assertNotFound();
        $this->put(route('members.signup'), ['on' => true])->assertNotFound();

        $owner = User::factory()->create();
        $owner->forceFill(['is_admin' => true])->save();
        $this->actingAs($owner);
        $this->get(route('members.index'))->assertOk();
        $this->post(route('members.invite'), ['label' => 'Friend'])->assertRedirect(route('members.index'));
        $this->assertDatabaseHas('invites', ['label' => 'Friend', 'makes_admin' => false]);
    }

    public function test_an_old_or_unknown_time_zone_name_never_blocks_joining()
    {
        $zone = new \ReflectionMethod(CreateNewUser::class, 'timezone');
        $read = fn (?string $name) => $zone->invoke(app(CreateNewUser::class), $name);

        $this->assertSame(['Asia/Kolkata', 'Asia/Kolkata', 'Asia/Kolkata', 'Europe/London'], [$read('Asia/Calcutta'), $read('Mars/Base'), $read(null), $read('Europe/London')]);
    }
}
