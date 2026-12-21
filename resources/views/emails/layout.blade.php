<!doctype html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <style>
        @media only screen and (max-width: 540px) {
            .mail-wrap { padding: 16px 10px !important; }
            .mail-content { padding: 22px 18px !important; }
            .mail-heading { font-size: 21px !important; }
        }
    </style>
</head>
<body style="margin:0;padding:0;background:#f4f6fa">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f6fa">
<tr><td align="center" class="mail-wrap" style="padding:32px 16px">
    <!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff"
           style="max-width:600px;border:1px solid #e4e7ec;border-top:4px solid #315be8;border-radius:16px;border-spacing:0;overflow:hidden">
        <tr><td align="center" style="padding:20px;border-bottom:1px solid #e4e7ec">
            <img src="{{ $message->embed(public_path('exologov.png')) }}" alt="EXOWORK" width="128"
                 style="display:block;border:0;width:128px;height:auto;font:700 20px Arial,sans-serif;color:#19243b">
        </td></tr>
        <tr><td class="mail-content" style="padding:28px 32px;font:400 15px/1.6 Arial,sans-serif;color:#475467;overflow-wrap:anywhere;word-break:break-word">
            @yield('content')
        </td></tr>
        <tr><td align="center" bgcolor="#f9fafb" style="border-top:1px solid #e4e7ec;padding:16px;font:400 12px/1.5 Arial,sans-serif;color:#667085">
            &copy; {{ now()->year }} EXOWORK
        </td></tr>
    </table>
    <!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>
