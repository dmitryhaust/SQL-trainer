// --- SUPABASE CLOUD SYNC ENGINE ---
function getSupabaseConfig() {
  return {
    url: (localStorage.getItem('be_sb_url') || '').trim().replace(/\/+$/, ''),
    key: (localStorage.getItem('be_sb_key') || '').trim(),
    code: (localStorage.getItem('be_sb_code') || '').trim()
  };
}

function loadSupabaseConfigToUI() {
  const cfg = getSupabaseConfig();
  const urlEl = document.getElementById('sbUrlInput');
  const keyEl = document.getElementById('sbKeyInput');
  const codeEl = document.getElementById('sbSyncCodeInput');
  if (urlEl) urlEl.value = cfg.url;
  if (keyEl) keyEl.value = cfg.key;
  if (codeEl) codeEl.value = cfg.code;
}

function setSyncBadge(state, text) {
  const badge = document.getElementById('syncBadge');
  const cardStatus = document.getElementById('sbCloudStatus');
  if (badge) {
    badge.className = 'badge-sync' + (state === 'online' ? ' online' : state === 'err' ? ' err' : '');
    badge.textContent = text;
  }
  if (cardStatus) {
    cardStatus.style.color = state === 'online' ? 'var(--green)' : state === 'err' ? 'var(--red)' : 'var(--text-dim)';
    cardStatus.textContent = text;
  }
}

async function saveSupabaseConfig() {
  const url = document.getElementById('sbUrlInput').value.trim().replace(/\/+$/, '');
  const key = document.getElementById('sbKeyInput').value.trim();
  const code = document.getElementById('sbSyncCodeInput').value.trim();

  if (!url || !key || !code) {
    alert('Заполните все 3 поля: Project URL, Anon Key и код синхронизации.');
    return;
  }
  localStorage.setItem('be_sb_url', url);
  localStorage.setItem('be_sb_key', key);
  localStorage.setItem('be_sb_code', code);

  await syncProgressWithSupabase(true);
}

async function syncProgressNow() {
  await syncProgressWithSupabase(true);
}

async function syncProgressWithSupabase(showFeedback = false) {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key || !cfg.code) {
    setSyncBadge('local', 'Локально');
    return;
  }

  setSyncBadge('local', 'Синхронизация...');
  const endpoint = `${cfg.url}/rest/v1/user_progress?sync_key=eq.${encodeURIComponent(cfg.code)}&select=solved_ids`;
  const headers = {
    'apikey': cfg.key,
    'Authorization': `Bearer ${cfg.key}`,
    'Content-Type': 'application/json'
  };

  try {
    // 1. Pull remote progress
    const getRes = await fetch(endpoint, { method: 'GET', headers });
    if (!getRes.ok) {
      throw new Error(`HTTP ${getRes.status}`);
    }
    const rows = await getRes.json();
    let remoteIds = [];
    if (Array.isArray(rows) && rows.length > 0 && Array.isArray(rows[0].solved_ids)) {
      remoteIds = rows[0].solved_ids;
    }

    // 2. Merge local + remote (union)
    remoteIds.forEach(id => solvedSet.add(id));
    const mergedArray = [...solvedSet];
    localStorage.setItem('be_solved_tasks_v2', JSON.stringify(mergedArray));

    // 3. Push merged state back to Supabase (UPSERT)
    const upsertUrl = `${cfg.url}/rest/v1/user_progress?on_conflict=sync_key`;
    const postRes = await fetch(upsertUrl, {
      method: 'POST',
      headers: {
        ...headers,
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        sync_key: cfg.code,
        solved_ids: mergedArray,
        updated_at: new Date().toISOString()
      })
    });

    if (!postRes.ok) {
      throw new Error(`Upsert HTTP ${postRes.status}`);
    }

    setSyncBadge('online', `☁️ ${cfg.code} (${mergedArray.length})`);
    if (document.getElementById('view-tasks').classList.contains('active')) {
      renderTasksView();
    }
    if (showFeedback) {
      alert(`Синхронизация успешна! Всего сохранено решенных задач: ${mergedArray.length}.`);
    }
  } catch (err) {
    setSyncBadge('err', 'Ошибка облака');
    if (showFeedback) {
      alert('Ошибка подключения к Supabase: ' + err.message + '\nПроверьте URL, Anon Key и выполнение SQL-скрипта таблицы user_progress.');
    }
  }
}
