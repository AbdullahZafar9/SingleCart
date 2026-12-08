import emailjs from '@emailjs/browser';
import { createClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../supabaseClient';

export const isEmailJSConfigured = Boolean(
  process.env.REACT_APP_EMAILJS_SERVICE_ID &&
  process.env.REACT_APP_EMAILJS_TEMPLATE_ID &&
  process.env.REACT_APP_EMAILJS_PUBLIC_KEY
);

/**
 * Service to dispatch real retailer credentials email
 */
export const sendRetailerCredentialsEmail = async ({
  storeName,
  department,
  email,
  phone,
  password,
  loginUrl,
  adminEmail = 'qazia7513@gmail.com'
}) => {
  const portalUrl = loginUrl || `${window.location.origin}/retailer/login`;

  const emailSubject = `Welcome to SingleCart - Official Retailer Storefront Credentials (${storeName})`;
  const emailBody = `
Dear Store Manager,

Congratulations! Your official storefront for "${storeName}" has been successfully provisioned on SingleCart Digital Mall by the mall administrator (${adminEmail}).

Here are your official login credentials:
--------------------------------------------------
Store / Brand Name: ${storeName}
Mall Department:    ${department}
Manager Email:      ${email}
Mobile Number:      ${phone}
Access Password:    ${password}
Login Portal:       ${portalUrl}
Admin Contact:      ${adminEmail}
--------------------------------------------------

LOGIN INSTRUCTIONS:
You can sign in to your vendor terminal using EITHER:
- Your Registered Email (${email}), OR
- Your Mobile Phone Number (${phone})
along with your access password set above.

Once signed in, you can manage real-time customer orders, update your product catalog, and customize your store banner inside your vendor dashboard.

Best regards,
SingleCart Digital Mall Administration
Administrator Email: ${adminEmail}
`.trim();

  let emailjsSent = false;
  let supabaseSent = false;
  let supabaseUserId = null;
  let supabaseError = null;

  // 1. Create the retailer's Supabase Auth account.
  // A throwaway client is used so the administrator's active session is not
  // replaced (signUp creates a session when email confirmation is disabled).
  if (isSupabaseConfigured) {
    try {
      // Clear a login left behind by a deleted storefront so the same email can
      // be onboarded again. The RPC is admin-only and refuses to remove an
      // account that still owns a profile. Best-effort: older deployments may
      // not have the migration yet, in which case signUp reports the conflict.
      if (supabase) {
        try {
          const { error: cleanupError } = await supabase.rpc(
            'admin_cleanup_orphan_auth_user',
            { target_email: email.trim().toLowerCase() }
          );
          if (cleanupError) {
            console.warn('Auth orphan cleanup skipped:', cleanupError.message);
          }
        } catch (cleanupError) {
          console.warn('Auth orphan cleanup skipped:', cleanupError?.message);
        }
      }

      const provisioningClient = createClient(
        process.env.REACT_APP_SUPABASE_URL,
        process.env.REACT_APP_SUPABASE_ANON_KEY,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
          }
        }
      );

      const { data, error } = await provisioningClient.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            shop_name: storeName,
            phone,
            provisioned_by: adminEmail
          }
        }
      });

      if (!error && data?.user) {
        // Supabase returns the existing user with an empty identities array when
        // the address is already registered; never overwrite that profile.
        const isNewUser = Array.isArray(data.user.identities)
          ? data.user.identities.length > 0
          : true;

        if (isNewUser) {
          supabaseSent = true;
          supabaseUserId = data.user.id;
        } else {
          supabaseError =
            'This email already has a login account. Delete its old storefront or remove the account in Supabase Authentication, or use a different email.';
        }
      } else if (error) {
        supabaseError = error.message;
        console.warn('Supabase Auth provisioning failed:', error.message);
      }
    } catch (err) {
      supabaseError = err?.message || 'Unknown provisioning error';
      console.warn('Supabase Auth invite attempt:', err);
    }
  }

  // 2. Try EmailJS for silent background dispatch
  const emailjsServiceId = process.env.REACT_APP_EMAILJS_SERVICE_ID;
  const emailjsTemplateId = process.env.REACT_APP_EMAILJS_TEMPLATE_ID;
  const emailjsPublicKey = process.env.REACT_APP_EMAILJS_PUBLIC_KEY;

  // Only send credentials if there is a working login account to use them with.
  const canSendCredentials = !isSupabaseConfigured || supabaseSent;

  if (canSendCredentials && emailjsServiceId && emailjsTemplateId && emailjsPublicKey) {
    try {
      const res = await emailjs.send(
        emailjsServiceId,
        emailjsTemplateId,
        {
          to_email: email.trim(),
          to_name: storeName,
          from_name: `SingleCart Admin (${adminEmail})`,
          reply_to: adminEmail,
          store_name: storeName,
          department: department,
          phone: phone,
          password: password,
          login_url: portalUrl,
          subject: emailSubject,
          message: emailBody
        },
        emailjsPublicKey
      );
      if (res && (res.status === 200 || res.text === 'OK')) {
        emailjsSent = true;
      }
    } catch (err) {
      console.warn('EmailJS background delivery attempt:', err);
    }
  }

  // 3. Generate direct Gmail Web Compose URL (dispatches directly from qazia7513@gmail.com)
  const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    email.trim()
  )}&su=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

  // 4. Generate native mailto link for direct mail client dispatch
  const mailtoLink = `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(emailBody)}`;

  return {
    success: true,
    emailjsSent,
    emailjsConfigured: isEmailJSConfigured,
    supabaseSent,
    supabaseUserId,
    supabaseError,
    adminEmail,
    storeName,
    department,
    email,
    phone,
    password,
    portalUrl,
    emailSubject,
    emailBody,
    gmailComposeUrl,
    mailtoLink
  };
};
