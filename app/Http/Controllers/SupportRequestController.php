<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SupportRequestController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:254'],
            'subject' => ['required', 'string', 'max:150', 'not_regex:/[\r\n]/'],
            'message' => ['required', 'string', 'max:5000'],
        ]);
        $user = $request->user();
        $candidate = $user instanceof \App\Models\Candidate;
        $name = $candidate ? trim($user->first_name.' '.$user->last_name) : $user->name;
        $recipient = trim((string) config('mail.admin_notification_email'));
        if (!filter_var($recipient, FILTER_VALIDATE_EMAIL) || in_array(config('mail.default'), ['log', 'array'])) {
            return response()->json(['message' => 'Support email is currently unavailable. Please try again later.'], 503);
        }
        $body = "Support request from {$name}\nAccount: ".($candidate ? 'Candidate '.$user->candidate_code : 'User #'.$user->id)
            ."\nReply email: {$data['email']}\nSubject: {$data['subject']}\n\n{$data['message']}";
        try {
            Mail::to($recipient)->send(new \App\Mail\SupportRequestMail($data['subject'], $body, $data['email']));
        } catch (Throwable $exception) {
            report($exception);
            return response()->json(['message' => 'Your message could not be sent. Please try again.'], 503);
        }
        return response()->json(['message' => 'Your message has been emailed to the admin.']);
    }
}
