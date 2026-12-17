<?php

namespace App\Services;

use Illuminate\Support\Facades\Mail;

class AccountCodeDelivery
{
    public function send(string $channel, string $contact, string $purpose, string $code): void
    {
        if ($channel === 'email') {
            $action = __('account_code.'.$purpose);
            Mail::raw(__('account_code.body', ['action' => $action, 'code' => $code]), fn ($mail) => $mail
                ->to($contact)->subject(__('account_code.subject')));
        } else {
            app(WhatsAppOtpSender::class)->send($contact, $purpose, $code);
        }
    }
}
