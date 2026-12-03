-- Professional fintech email templates for the welcome and transaction emails.
-- Upserts the seeded rows so existing projects get the new design; admins can
-- still edit every template afterwards from Admin -> Emails.
INSERT INTO public.email_templates (key, name, subject, html_body, enabled) VALUES
('welcome', 'Welcome email', 'Welcome to {{site_name}}, {{name}}', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#E7F6F1;color:#0F766E;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Account active</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Welcome to {{site_name}}, {{name}}</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">Your account is ready. Fund your wallet, choose a plan and follow every transaction from one secure dashboard.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><p style="margin:0 0 18px;font-size:14px;line-height:1.7;color:#3F4C5C;">Your account has been created successfully and verified. Here is how to get started:</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;border-collapse:collapse;">
          <tr><td style="padding:12px 0;border-bottom:1px solid #EDF1F5;font-size:13px;line-height:1.6;color:#3F4C5C;"><strong style="color:#0B1220;">1. Fund your wallet</strong><br />Deposit by mobile money or crypto from the Deposit page.</td></tr>
          <tr><td style="padding:12px 0;border-bottom:1px solid #EDF1F5;font-size:13px;line-height:1.6;color:#3F4C5C;"><strong style="color:#0B1220;">2. Choose a plan</strong><br />Pick a time-locked plan with a clear, fixed return.</td></tr>
          <tr><td style="padding:12px 0;font-size:13px;line-height:1.6;color:#3F4C5C;"><strong style="color:#0B1220;">3. Track and withdraw</strong><br />Every deposit, profit and payout appears in your transaction history with its own ID.</td></tr>
        </table></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">Open my dashboard</a>
              
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('deposit_submitted', 'Deposit submitted', 'Deposit received — #{{transaction_id}} is under review', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#FEF4E2;color:#B45309;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Under review</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">We received your deposit</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">Your deposit request is being verified. This usually takes only a few minutes.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount submitted</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payment method</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{method}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">Pending review</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard/transactions" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">Track your deposit</a>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7A8797;">You will receive another email as soon as the deposit is approved.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('deposit_approved', 'Deposit approved', 'Deposit approved — {{amount}} XAF credited', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#E7F6F1;color:#0F766E;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Credited</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Your deposit was approved</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">The funds are now in your wallet and ready to invest.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount credited</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Date</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{date}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">Completed</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard/wallet" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">View my wallet</a>
              
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('deposit_rejected', 'Deposit rejected', 'Deposit not approved — #{{transaction_id}}', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#FDECEC;color:#B42318;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Not approved</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Your deposit could not be verified</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">We could not confirm this payment, so no funds were added to your wallet.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount submitted</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Reason</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{note}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">Rejected</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard/support" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">Contact support</a>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7A8797;">If you believe this is a mistake, reply with your payment receipt and our team will review it again.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('deposit_receipt', 'Deposit receipt', 'Deposit receipt — #{{transaction_id}}', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#F1F5F9;color:{{status_color}};font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">{{status_label}}</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Deposit receipt</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">{{status_message}}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payment method</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{method}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payer phone</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{payer_phone}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Submitted</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{created_at}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Processed</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{reviewed_at}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{status_label}}</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{receipt_url}}" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">View official receipt</a>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7A8797;">Keep this transaction ID for any support enquiry.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('withdrawal_submitted', 'Withdrawal submitted', 'Withdrawal request received — #{{transaction_id}}', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#FEF4E2;color:#B45309;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Processing</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Withdrawal request received</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">We are processing your payout. You will be notified as soon as it is sent.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount requested</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payout method</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{method}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payout account</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{account}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">Processing</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard/transactions" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">Track your withdrawal</a>
              
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('withdrawal_approved', 'Withdrawal approved', 'Withdrawal approved — #{{transaction_id}}', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#E7F6F1;color:#0F766E;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Approved</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Your withdrawal was approved</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">Your payout is being sent to the account below. Most transfers arrive within minutes.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount approved</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payout method</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{method}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Account name</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{account_name}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Account number</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{account_number}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Date</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{date}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">Approved</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard/transactions" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">View transaction</a>
              
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('withdrawal_rejected', 'Withdrawal rejected', 'Withdrawal not processed — #{{transaction_id}}', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#FDECEC;color:#B42318;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Not processed</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Your withdrawal could not be processed</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">The requested amount stays in your wallet — nothing was sent.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount requested</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payout method</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{method}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payout account</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{account}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Reason</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{note}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">Rejected</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard/wallet" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">Back to my wallet</a>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7A8797;">You can submit a new request at any time once the reason above is resolved.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('withdrawal_paid', 'Withdrawal paid', 'Withdrawal paid — {{amount}} XAF sent', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#E7F6F1;color:#0F766E;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Paid</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Your withdrawal has been paid</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">The funds have left your wallet and are on the way to your payout account.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount paid</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Date</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{date}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">Paid</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{site_url}}/dashboard/transactions" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">View transaction</a>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7A8797;">Depending on your provider, funds can take a few minutes to appear.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true),
('withdrawal_receipt', 'Withdrawal receipt', 'Withdrawal receipt — #{{transaction_id}}', '<div style="margin:0;padding:0;background:#EEF2F6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEF2F6;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E2E8EF;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">
          <tr>
            <td style="background:#0B1220;padding:26px 28px 24px;">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5EEAD4;">{{site_name}}</div>
              <div style="margin-top:14px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:#F1F5F9;color:{{status_color}};font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">{{status_label}}</span></div>
              <h1 style="margin:10px 0 0;font-size:22px;line-height:1.32;font-weight:700;color:#FFFFFF;">Withdrawal receipt</h1>
              <p style="margin:8px 0 0;font-size:13.5px;line-height:1.6;color:#A8B3C2;">{{status_message}}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 10px;"><div style="border:1px solid #E2E8EF;border-radius:14px;background:#F8FAFC;padding:20px 16px;text-align:center;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#7A8797;">Amount</div>
    <div style="margin-top:8px;font-size:27px;line-height:1.2;font-weight:700;color:#0B1220;">{{amount}} <span style="font-size:14px;font-weight:600;color:#6B7787;">XAF</span></div>
  </div>
        <div style="margin-top:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0;border-collapse:collapse;"><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Transaction ID</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.04em;">#{{transaction_id}}</span></td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Payout method</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{method}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Account name</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{account_name}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Account number</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{account_number}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Submitted</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{created_at}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Processed</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{reviewed_at}}</td></tr><tr><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;color:#6B7787;">Status</td><td style="padding:11px 0;border-bottom:1px solid #EDF1F5;font-size:13px;font-weight:600;color:#0B1220;text-align:right;">{{status_label}}</td></tr></table></div></td>
          </tr>
          <tr>
            <td align="center" style="padding:6px 28px 28px;">
              <a href="{{receipt_url}}" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 26px;border-radius:10px;">View official receipt</a>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7A8797;">Keep this transaction ID for any support enquiry.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E8EDF3;padding:16px 28px;font-size:11px;line-height:1.65;color:#8492A3;">
              This is an automated message from {{site_name}}. For help with a transaction, open <a href="{{site_url}}/dashboard/support" style="color:#0F766E;text-decoration:none;">support in your dashboard</a>.
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:16px 8px 0;text-align:center;font-size:10.5px;line-height:1.6;color:#93A1B1;">
              Never share your password or PIN. {{site_name}} will never ask for them by email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>', true)
ON CONFLICT (key) DO UPDATE SET
  name = EXCLUDED.name,
  subject = EXCLUDED.subject,
  html_body = EXCLUDED.html_body;
