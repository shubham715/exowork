<?php

namespace App\Notifications;

use App\Services\ManagedEmailTemplate;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;

class ManagedResetPassword extends ResetPassword
{
    public function toMail($notifiable)
    {
        $url = $this->resetUrl($notifiable);
        $message = app(ManagedEmailTemplate::class)->render('password_reset', [
            'name' => $notifiable->name, 'email' => $notifiable->getEmailForPasswordReset(),
            'reset_url' => $url,
            'expiry_minutes' => config('auth.passwords.'.config('auth.defaults.passwords').'.expire'),
        ]);
        if (! $message) {
            return $this->buildMailMessage($url)
                ->view(['html' => 'emails.admin-event', 'text' => 'emails.admin-event-text']);
        }

        return (new MailMessage)->subject($message['subject'])
            ->view(['html' => 'emails.managed', 'text' => 'emails.managed-text'], [
                'heading' => $message['subject'],
                'messageBody' => $message['body'],
                'actionUrl' => $url,
                'actionText' => __('outgoing.reset'),
            ]);
    }
}
