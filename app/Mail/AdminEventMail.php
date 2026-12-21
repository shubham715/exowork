<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Notifications\Messages\MailMessage;

class AdminEventMail extends Mailable
{
    public function __construct(private MailMessage $message) {}

    public function build(): self
    {
        return $this->subject($this->message->subject)
            ->view('emails.admin-event', $this->message->data())
            ->text('emails.admin-event-text');
    }
}
