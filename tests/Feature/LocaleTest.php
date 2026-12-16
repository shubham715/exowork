<?php

namespace Tests\Feature;

use Tests\TestCase;

class LocaleTest extends TestCase
{
    public function test_cookie_selects_the_spa_language(): void
    {
        $this->withUnencryptedCookie('exowork_locale', 'hi')->get('/')
            ->assertOk()->assertSee('<html lang="hi">', false);

        $this->withUnencryptedCookie('exowork_locale', 'fr')->get('/')
            ->assertOk()->assertSee('<html lang="en">', false);
    }

    public function test_validation_uses_the_selected_language_without_changing_error_keys(): void
    {
        $this->withCredentials()->withUnencryptedCookie('exowork_locale', 'hi')->postJson('/auth/login', [])
            ->assertUnprocessable()->assertJsonValidationErrors('identifier')
            ->assertJsonPath('errors.identifier.0', 'ईमेल या मोबाइल नंबर भरना ज़रूरी है।');

        $this->withUnencryptedCookie('exowork_locale', 'en')->postJson('/auth/login', [])
            ->assertUnprocessable()->assertJsonValidationErrors('identifier')
            ->assertJsonPath('errors.identifier.0', 'The identifier field is required.');
    }
}

