/* TimeSphere account access and private cloud sync.
   The Supabase publishable key is safe for browser use; Row Level Security protects user_data. */
(() => {
  const SUPABASE_URL = 'https://ccowrdxuthrbspczdllk.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_q0hh0nkeuESUlJLcqXTL1A_YJbhckSX';
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const $ = (selector) => document.querySelector(selector);
  const authScreen = $('#auth-screen');
  const appShell = $('#timesphere-app');
  const form = $('#auth-form');
  const errorBox = $('#auth-error');
  const submit = $('#auth-submit');
  let mode = 'signin';
  let pendingVerificationEmail = ''; 
  let appLoaded = false;
  let activeUserId = null;
  let saveTimer = null;
  let saveQueue = Promise.resolve();

  function message(text, isError = false) {
    errorBox.replaceChildren();
    errorBox.hidden = !text;
    errorBox.className = 'auth-feedback' + (isError ? ' is-error' : ' is-success');
    if (!text) return;
    const icon = document.createElement('span');
    icon.className = 'auth-feedback-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = isError ? '!' : '✓';
    const copy = document.createElement('span');
    copy.className = 'auth-feedback-copy';
    copy.textContent = text;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'auth-feedback-close';
    close.setAttribute('aria-label', 'Dismiss message');
    close.textContent = '×';
    close.addEventListener('click', () => { errorBox.hidden = true; errorBox.replaceChildren(); });
    errorBox.append(icon, copy, close);
  }

  function friendlyAuthError(error) {
    const raw = String(error?.message || '').toLowerCase();
    if (raw.includes('invalid login credentials') || raw.includes('invalid_credentials')) {
      return 'Those sign-in details don’t match an account. Check your email and password, or use “Forgot password?” to reset it.';
    }
    if (raw.includes('email not confirmed')) {
      return 'Your email address still needs verification. Choose resend code on the verification screen or create the account again.';
    }
    if (raw.includes('user already registered') || raw.includes('already been registered')) {
      return 'An account may already exist with this email. Try signing in, or reset your password if you can’t remember it.';
    }
    if (raw.includes('password should be') || raw.includes('password')) {
      return 'Please check your password. It must meet the password requirements and contain at least 6 characters.';
    }
    if (raw.includes('email rate limit') || raw.includes('rate limit exceeded')) {
      return 'Too many signup emails have been requested. Please wait a little while before trying again.';
    }
    if (raw.includes('email_address_invalid') || raw.includes('invalid email') || raw.includes('email address is invalid')) {
      return 'Supabase rejected this email address. The format looks correct, so the email authentication settings may need checking.';
    }
    if (raw.includes('network') || raw.includes('fetch')) {
      return 'We couldn’t reach TimeSphere right now. Check your internet connection and try again.';
    }
    return 'Something went wrong while accessing your account. Please try again in a moment.';
  }

  function setMode(next) {
    mode = next;
    const signup = mode === 'signup';
    $('#auth-heading').textContent = signup ? 'Create your account' : 'Welcome back';
    $('#auth-description').textContent = signup
      ? 'Create a private space for your plans and memories.'
      : 'Sign in to access your personal TimeSphere.';
    $('#auth-name-wrap').hidden = !signup;
    $('#auth-extra-fields').hidden = !signup;
    $('#auth-confirm-wrap').hidden = !signup;
    $('#auth-confirm-password').required = signup;
    $('#auth-age').required = signup;
    $('#auth-name').required = signup;
    $('#auth-password').autocomplete = signup ? 'new-password' : 'current-password';
    submit.textContent = signup ? 'Create account' : 'Sign in';
    $('#auth-switch').textContent = signup ? 'I already have an account' : 'Create an account';
    $('#auth-reset').hidden = signup;
    $('#auth-form').hidden = false;
    $('#auth-verification').hidden = true;
    $('#auth-switch').hidden = false;
    message('');
  }

  function showAuth(text = '') {
    appShell.hidden = true;
    authScreen.hidden = false;
    setMode('signin');
    message(text);
  }

  function addAccountControls(user) {
    const fullName = user.user_metadata?.full_name || 'My account';
    const email = user.email || '';
    const initial = (fullName !== 'My account' ? fullName : email || 'T').trim().charAt(0).toUpperCase();
    const setText = (selector, value) => { const el = $(selector); if (el) el.textContent = value; };
    setText('#account-trigger-name', fullName);
    setText('#account-dropdown-name', fullName);
    setText('#account-dropdown-email', email);
    setText('#account-avatar', initial);
    setText('#account-dropdown-avatar', initial);

    const trigger = $('#account-trigger');
    const dropdown = $('#account-dropdown');
    if (!trigger || !dropdown || trigger.dataset.bound === 'true') return;
    trigger.dataset.bound = 'true';
    const closeMenu = () => {
      dropdown.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      $('#account-signout-confirm').hidden = true;
      $('#account-menu-error').hidden = true;
    };
    trigger.addEventListener('click', () => {
      const opening = dropdown.hidden;
      dropdown.hidden = !opening;
      trigger.setAttribute('aria-expanded', String(opening));
    });
    $('#account-profile-action').addEventListener('click', () => {
      closeMenu();
      document.querySelector('[data-view="profile"]')?.click();
    });
    $('#account-signout-action').addEventListener('click', () => {
      $('#account-signout-confirm').hidden = false;
      $('#account-signout-action').hidden = true;
      $('#account-menu-error').hidden = true;
    });
    $('#account-signout-cancel').addEventListener('click', () => {
      $('#account-signout-confirm').hidden = true;
      $('#account-signout-action').hidden = false;
    });
    $('#account-signout-confirm-button').addEventListener('click', async () => {
      const button = $('#account-signout-confirm-button');
      button.disabled = true;
      button.textContent = 'Signing out…';
      $('#account-menu-error').hidden = true;
      const { error } = await client.auth.signOut();
      if (error) {
        button.disabled = false;
        button.textContent = 'Sign out';
        $('#account-menu-error').textContent = 'We couldn’t sign you out. Please try again.';
        $('#account-menu-error').hidden = false;
      } else {
        closeMenu();
        localStorage.removeItem('timesphere-items-v1');
        showAuth('You have been signed out safely.');
      }
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('#account-menu')) closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  window.TimeSphereProfile = {
    get() { return client.auth.getUser().then(({ data, error }) => { if (error) throw error; return data.user; }); },
    async save(profile) {
      const { data, error } = await client.auth.updateUser({ data: profile });
      if (error) throw error;
      addAccountControls(data.user);
      return data.user;
    },
    async changePassword(password) {
      const { data, error } = await client.auth.updateUser({ password });
      if (error) throw error;
      return data.user;
    }
  };

  async function loadUserData(user) {
    activeUserId = user.id;
    const localItems = JSON.parse(localStorage.getItem('timesphere-items-v1') || '[]');
    if (localItems.length && !localStorage.getItem('timesphere-guest-backup-v1')) {
      localStorage.setItem('timesphere-guest-backup-v1', JSON.stringify(localItems));
    }
    localStorage.removeItem('timesphere-items-v1');
    const { data, error } = await client.from('user_data')
      .select('data').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    const saved = data?.data;
    let items = Array.isArray(saved) ? saved : (Array.isArray(saved?.items) ? saved.items : []);
    if (!data && localItems.length && window.confirm('TimeSphere found entries saved on this device. Would you like to import them into this account?')) {
      items = localItems;
    }
    localStorage.setItem('timesphere-items-v1', JSON.stringify(items));
    if (!data) {
      const { error: insertError } = await client.from('user_data')
        .upsert({ user_id: user.id, data: { items }, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (insertError) throw insertError;
    }
  }

  function installCloudSave() {
    window.TimeSphereCloud = {
      save(items) {
        if (!activeUserId) return;
        const userId = activeUserId;
        const snapshot = JSON.parse(JSON.stringify(items));
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveQueue = saveQueue.then(async () => {
            if (activeUserId !== userId) return;
            const { error } = await client.from('user_data').upsert({
              user_id: userId,
              data: { items: snapshot },
              updated_at: new Date().toISOString()
            }, { onConflict: 'user_id' });
            if (error) console.error('TimeSphere cloud save failed:', error.message);
          }).catch(error => console.error('TimeSphere cloud save failed:', error));
        }, 500);
      }
    };
  }

  async function enterApp(user) {
    try {
      message('');
      await loadUserData(user);
      addAccountControls(user);
      installCloudSave();
      authScreen.hidden = true;
      appShell.hidden = false;
      if (!appLoaded) {
        appLoaded = true;
        const script = document.createElement('script');
        script.src = 'app.js';
        script.onerror = () => {
          appLoaded = false;
          showAuth('TimeSphere could not load. Refresh and try again.');
        };
        document.body.appendChild(script);
      } else {
        window.location.reload();
      }
    } catch (error) {
      console.error('TimeSphere account setup failed:', error);
      const detail = String(error?.message || '').toLowerCase();
      if (detail.includes('row-level security') || detail.includes('permission denied') || detail.includes('not allowed')) {
        showAuth('Your password was accepted, but TimeSphere could not access your private cloud data. The user_data table permissions need a small fix.');
      } else {
        showAuth('Your sign-in was received, but TimeSphere could not finish loading your account data. Please try again. If it continues, the cloud database connection needs checking.');
      }
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = true;
    submit.textContent = mode === 'signup' ? 'Creating account…' : 'Signing in…';
    message('');
    const email = $('#auth-email').value.trim().toLowerCase();
    const password = $('#auth-password').value;
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
      submit.disabled = false;
      submit.textContent = mode === 'signup' ? 'Create account' : 'Sign in';
      return message('Enter a complete email address, such as name@gmail.com.', true);
    }
    if (mode === 'signup' && password !== $('#auth-confirm-password').value) {
      submit.disabled = false;
      submit.textContent = 'Create account';
      return message('Your passwords do not match. Please check both fields and try again.', true);
    }
    try {
      if (mode === 'signup') {
        const fullName = $('#auth-name').value.trim();
        const age = Number($('#auth-age').value);
        if (!Number.isInteger(age) || age < 13 || age > 120) throw new Error('Please enter a valid age (13–120).');
        const profile = {
          full_name: fullName,
          age,
          country: $('#auth-country').value.trim(),
          phone: $('#auth-phone').value.trim(),
          occupation: $('#auth-occupation').value,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || ''
        };
        const { data, error } = await client.auth.signUp({
          email, password,
          options: { data: profile }
        });
        if (error) throw error;
        if (data.session && data.user) {
          await enterApp(data.user);
        } else {
          pendingVerificationEmail = email;
          $('#auth-form').hidden = true;
          $('#auth-switch').hidden = true;
          $('#auth-reset').hidden = true;
          $('#auth-verification').hidden = false;
          $('#auth-verification-email').textContent = email;
          $('#auth-heading').textContent = 'Check your email';
          $('#auth-description').textContent = 'Enter the 6-digit code sent to your inbox. You can stay right here.';
          $('#auth-verification-code').focus();
          message('Your account is almost ready. Enter the code sent to your email to verify it.');
        }
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await enterApp(data.user);
      }
    } catch (error) {
      message(friendlyAuthError(error), true);
    } finally {
      submit.disabled = false;
      submit.textContent = mode === 'signup' ? 'Create account' : 'Sign in';
    }
  });

  $('#auth-verification-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const code = $('#auth-verification-code').value.trim();
    const button = $('#auth-verify-submit');
    if (!/^\d{6}$/.test(code)) return message('Enter the 6-digit code from your email.', true);
    button.disabled = true;
    button.textContent = 'Verifying…';
    try {
      const { data, error } = await client.auth.verifyOtp({
        email: pendingVerificationEmail,
        token: code,
        type: 'signup'
      });
      if (error) throw error;
      if (!data.user) throw new Error('Verification could not be completed. Please try again.');
      pendingVerificationEmail = '';
      $('#auth-verification').hidden = true;
      await enterApp(data.user);
    } catch (error) {
      message(String(error?.message || '').toLowerCase().includes('expired')
        ? 'That code has expired. Request a new code and try again.'
        : 'That code could not be verified. Check it and try again, or request a new one.', true);
    } finally {
      button.disabled = false;
      button.textContent = 'Verify email';
    }
  });
  $('#auth-resend-code').addEventListener('click', async () => {
    if (!pendingVerificationEmail) return;
    const button = $('#auth-resend-code');
    button.disabled = true;
    try {
      const { error } = await client.auth.resend({ type: 'signup', email: pendingVerificationEmail });
      if (error) throw error;
      message('A new verification code has been requested. Check your inbox and spam folder.');
    } catch (error) {
      message('We couldn’t resend the code just now. Please wait a moment and try again.', true);
    } finally {
      button.disabled = false;
    }
  });
  $('#auth-back-to-signup').addEventListener('click', () => {
    pendingVerificationEmail = '';
    $('#auth-verification').hidden = true;
    $('#auth-form').hidden = false;
    $('#auth-switch').hidden = false;
    setMode('signup');
  });
  $('#auth-switch').addEventListener('click', () => setMode(mode === 'signin' ? 'signup' : 'signin'));
  document.querySelectorAll('[data-password-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      button.textContent = reveal ? 'Hide' : 'Show';
      button.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    });
  });
  $('#auth-reset').addEventListener('click', async () => {
    const email = $('#auth-email').value.trim();
    if (!email) return message('Enter the email address linked to your account first, then choose Forgot password? again.', true);
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    message(error ? friendlyAuthError(error) : 'If an account exists for that email, a password reset link has been sent. Check your inbox for the next step.', !!error);
  });

  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      activeUserId = null;
      localStorage.removeItem('timesphere-items-v1');
      showAuth();
    }
  });

  (async () => {
    showAuth();
    const { data, error } = await client.auth.getSession();
    if (error) message(error.message, true);
    else if (data.session?.user) await enterApp(data.session.user);
  })();
})();
