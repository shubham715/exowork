<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:22px">
    <tr><td bgcolor="#315be8" align="center" style="border-radius:8px;mso-padding-alt:13px 22px">
        <a href="{{ $actionUrl }}" style="display:inline-block;padding:13px 22px;color:#ffffff;text-decoration:none;font:700 15px/20px Arial,sans-serif">
            {{ $actionText }}
        </a>
    </td></tr>
</table>
@if($showFallback ?? true)
<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#667085">
    {{ __('outgoing.fallback') }}<br>
    <a href="{{ $actionUrl }}" style="color:#315be8;word-break:break-all">{{ $actionUrl }}</a>
</p>
@endif
