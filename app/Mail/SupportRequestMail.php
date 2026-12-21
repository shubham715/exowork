<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class SupportRequestMail extends Mailable
{
    public function __construct(public string $requestSubject, public string $body, public string $replyEmail) {}

    public function build(): static
    {
        return $this->subject('EXOWORK support | '.$this->requestSubject)
            ->replyTo($this->replyEmail)
            ->view('emails.managed', ['heading' => $this->requestSubject, 'messageBody' => $this->body])
            ->text('emails.managed-text');
    }
}
