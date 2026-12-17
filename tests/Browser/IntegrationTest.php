<?php

use App\Models\Form;
use Laravel\Dusk\Browser;

test('a user can add and edit an integration without a page reload', function () {
    $form = Form::factory()->create();

    $this->browse(function (Browser $browser) use ($form) {
        $save = function () use ($browser) {
            // Record whether the app prevented the native submit, then prevent it
            // ourselves: a regression fails the assertion instead of racing a reload
            $browser->script(<<<'JS'
                window.submitPrevented = null;
                window.addEventListener('submit', (event) => {
                    window.submitPrevented = event.defaultPrevented;
                    event.preventDefault();
                }, { once: true });
            JS);

            $browser->press('Save');

            expect($browser->script('return window.submitPrevented')[0])->toBeTrue();

            $browser->waitUntilMissing('#webhook-name');
        };

        $browser
            ->loginAs($form->user)
            ->visit(route('forms.integrations', $form->uuid, false))
            ->waitForText('You have no webhooks configured');

        // Gone after any full page load
        $browser->script('window.noReload = true');

        $browser
            ->press('Add Integration')
            ->waitFor('#webhook-name')
            ->type('#webhook-name', 'CRM sync')
            ->type('#webhook-url', 'https://example.com/first');

        $save();

        $browser
            ->waitForText('CRM sync')
            ->assertSee('https://example.com/first');

        $webhook = $form->formWebhooks()->sole();

        expect($webhook->name)->toBe('CRM sync')
            ->and($webhook->webhook_url)->toBe('https://example.com/first');

        $browser
            ->click('ul[role="list"] li button:not([role="switch"])')
            ->waitFor('#webhook-name')
            ->assertInputValue('#webhook-name', 'CRM sync')
            ->type('#webhook-name', 'Newsletter')
            ->type('#webhook-url', 'https://example.com/second');

        $save();

        $browser
            ->waitForText('Newsletter')
            ->assertSee('https://example.com/second')
            ->assertDontSee('CRM sync')
            ->assertScript('window.noReload', true);

        expect($form->formWebhooks()->sole()->only(['id', 'name', 'webhook_url']))->toBe([
            'id' => $webhook->id,
            'name' => 'Newsletter',
            'webhook_url' => 'https://example.com/second',
        ]);
    });
});
