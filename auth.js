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
  let appLoaded = false;
  let activeUserId = null;
  let saveTimer = null;
  let saveQueue = Promise.resolve();

  function message(text, isError = false) {
    errorBox.textContent = text || '';
    errorBox.style.color = isError ? '#d45c5c' : '';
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
    $('#auth-age').required = signup;
    $('#auth-name').required = signup;
    $('#auth-password').autocomplete = signup ? 'new-password' : 'current-password';
    submit.textContent = signup ? 'Create account' : 'Sign in';
    $('#auth-switch').textContent = signup ? 'I already have an account' : 'Create an account';
    $('#auth-reset').hidden = signup;
    message('');
  }

  function showAuth(text = '') {
    appShell.hidden = true;
    authScreen.hidden = false;
    setMode('signin');
    message(text);
  }

  function addAccountControls(user) {
    const profile = $('.profile');
    if (!profile || profile.querySelector('#account-signout')) return;
    profile.innerHTML = `
      <div class="avatar" aria-hidden="true">${(user.user_metadata?.full_name || user.email || 'T').charAt(0).toUpperCase()}</div>
      <div class="account-identity"><b>${(user.user_metadata?.full_name || 'My account').replace(/[&<>"]/g, '')}</b><small>${(user.email || '').replace(/[&<>"]/g, '')}</small></div>
      <button type="button" id="account-signout" class="account-signout">Sign out</button>`;
    $('#account-signout').addEventListener('click', async () => {
      $('#account-signout').disabled = true;
      const { error } = await client.auth.signOut();
      if (error) {
        $('#account-signout').disabled = false;
        window.alert('Could not sign out: ' + error.message);
      } else {
        localStorage.removeItem('timesphere-items-v1');
        window.location.reload();
      }
    });
  }

  window.TimeSphereProfile = {
    get() { return client.auth.getUser().then(({ data, error }) => { if (error) throw error; return data.user; }); },
    async save(profile) {
      const { data, error } = await client.auth.updateUser({ data: profile });
      if (error) throw error;
      addAccountControls(data.user);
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
      showAuth('Could not load your account data. Check the user_data table and its security policies, then try again.');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = true;
    submit.textContent = mode === 'signup' ? 'Creating account…' : 'Signing in…';
    message('');
    const email = $('#auth-email').value.trim();
    const password = $('#auth-password').value;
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
          options: {
            data: profile,
            emailRedirectTo: window.location.origin
          }
        });
        if (error) throw error;
        if (data.session && data.user) await enterApp(data.user);
        else message('Account created. Check your email for the confirmation link, then return here to sign in.');
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await enterApp(data.user);
      }
    } catch (error) {
      message(error.message || 'Something went wrong. Please try again.', true);
    } finally {
      submit.disabled = false;
      submit.textContent = mode === 'signup' ? 'Create account' : 'Sign in';
    }
  });

  $('#auth-switch').addEventListener('click', () => setMode(mode === 'signin' ? 'signup' : 'signin'));
  $('#auth-reset').addEventListener('click', async () => {
    const email = $('#auth-email').value.trim();
    if (!email) return message('Enter your email address first, then tap Forgot password?', true);
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    message(error ? error.message : 'If an account exists for that email, a password reset link has been sent.', !!error);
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
