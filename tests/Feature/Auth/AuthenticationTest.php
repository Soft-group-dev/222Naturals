<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use App\Support\ReviewLoginDestination;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered()
    {
        $response = $this->get(route('login'));

        $response->assertOk();
    }

    public function test_users_can_authenticate_using_the_login_screen()
    {
        $user = User::factory()->create();

        $this->get(route('dashboard'))->assertRedirect(route('login'));
        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('home', absolute: false));
        $this->get(route('login'))->assertRedirect(route('home'));
        $this->get(route('dashboard'))->assertForbidden();
    }

    public function test_retired_examples_do_not_have_a_page_or_login_destination(): void
    {
        $user = User::factory()->create();

        $this->get(route('product.show', ['id' => 1]))->assertNotFound();
        $this->get(route('product.show', ['id' => 10]))->assertNotFound();
        $this->get(route('product.show', ['id' => 1764547200000]))->assertOk();
        $this->get(route('login', ['review' => 'showcase-1']))->assertOk()
            ->assertSessionMissing(ReviewLoginDestination::SESSION_KEY);
        $this->withSession([ReviewLoginDestination::SESSION_KEY => '/product/1#product-reviews'])
            ->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('home', absolute: false));

        $this->assertAuthenticatedAs($user);
    }

    public function test_login_from_catalog_reviews_preserves_the_filters(): void
    {
        $user = User::factory()->create();
        $filters = ['review' => 'catalog-25', 'q' => 'Yoga mat', 'page' => 2, 'kind' => 'physical', 'category' => 'health'];

        $this->get(route('login', $filters))->assertOk();
        ksort($filters);
        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('home', $filters).'#shop');
    }

    public function test_login_from_search_results_returns_to_the_filtered_search(): void
    {
        $user = User::factory()->create();
        $filters = ['review' => 'catalog-25', 'q' => 'Yoga mat', 'page' => 2, 'kind' => 'physical', 'category' => 'home', 'min_price' => 30000, 'max_price' => 60000];
        $this->get(route('login', $filters + ['from' => 'search']))->assertOk();
        ksort($filters);
        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('search', $filters).'#shop');
    }

    public function test_invalid_review_destination_does_not_change_the_default_login_redirect(): void
    {
        $user = User::factory()->create();

        $this->get(route('login', ['review' => 'catalog-1']))->assertOk();
        $this->get(route('login', ['review' => '//example.invalid']))->assertOk();
        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('home', absolute: false));
    }

    public function test_users_with_two_factor_enabled_are_redirected_to_two_factor_challenge()
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        Features::twoFactorAuthentication([
            'confirm' => true,
            'confirmPassword' => true,
        ]);

        $user = User::factory()->withTwoFactor()->create();

        $response = $this->post(route('login'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('two-factor.login'));
        $response->assertSessionHas('login.id', $user->id);
        $this->assertGuest();
    }

    public function test_users_can_not_authenticate_with_invalid_password()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('logout'));

        $response->assertRedirect(route('home'));

        $this->assertGuest();
    }

    public function test_users_are_rate_limited()
    {
        $user = User::factory()->create();

        RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $response->assertTooManyRequests();
    }
}
