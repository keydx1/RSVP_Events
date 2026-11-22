<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Your password reset code</title>
    </head>
    <body style="margin:0;padding:24px;background:#f4f6f5;font-family:Arial,Helvetica,sans-serif;color:#1b1b18;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e3e3e0;border-radius:16px;">
            <tr>
                <td style="padding:28px;">
                    <p style="margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#6b6b66;">
                        RSVP Event
                    </p>
                    <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">Your password reset code</h1>

                    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
                        Hi {{ $name ?: 'there' }},
                    </p>

                    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
                        Enter this 6-digit code on the password reset page:
                    </p>

                    <p style="margin:0 0 16px;padding:14px 18px;background:#eef7f1;border:1px solid #cde7d8;border-radius:12px;font-size:32px;letter-spacing:8px;font-weight:700;text-align:center;color:#0e7b54;">
                        {{ $code }}
                    </p>

                    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#6b6b66;">
                        The code expires in {{ $minutes }} minutes and can be used once.
                    </p>

                    <p style="margin:0;font-size:13px;line-height:1.6;color:#6b6b66;">
                        If you did not ask to reset your password, you can safely ignore this email.
                    </p>
                </td>
            </tr>
        </table>
    </body>
</html>
