(function () {
  'use strict';

  var STORAGE_KEY = 'studyflow_state_v1';
  var REF_CYCLE_SECONDS = 25 * 60; // 25min reference for the ring animation
  var CIRCUMFERENCE = 2 * Math.PI * 118;

  var DEFAULT_ACTIVITIES = [
    { id: 'jogos', name: 'Jogos', emoji: '🎮', earned: 0, used: 0 },
    { id: 'series', name: 'Séries/Filmes', emoji: '🎬', earned: 0, used: 0 },
    { id: 'social', name: 'Redes Sociais', emoji: '📱', earned: 0, used: 0 }
  ];

  var EMOJI_PRESETS = ['🎮','🎬','📱','🎵','📚',
    '🎨','⚽','🍿','🛌','🚶',
    '🧩','📺','🎧','☕','🖼️','✈️',
    '🏋️','📷'];

  // ---------------- state ----------------

  var state = loadState();

  function defaultState() {
    return { sessions: [], activities: DEFAULT_ACTIVITIES.map(copy) };
  }

  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.sessions) || !Array.isArray(parsed.activities)) {
        return defaultState();
      }
      return parsed;
    } catch (e) {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function isToday(isoDate) {
    var d = new Date(isoDate);
    var now = new Date();
    return d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
  }

  // ---------------- derived values ----------------

  function totalStudiedSeconds() {
    return state.sessions.reduce(function (sum, s) { return sum + s.seconds; }, 0);
  }

  function totalDistributedSeconds() {
    return state.activities.reduce(function (sum, a) { return sum + a.earned; }, 0);
  }

  function poolSeconds() {
    return Math.max(0, totalStudiedSeconds() - totalDistributedSeconds());
  }

  function todayStudiedSeconds() {
    return state.sessions.filter(function (s) { return isToday(s.date); })
      .reduce(function (sum, s) { return sum + s.seconds; }, 0);
  }

  function todaySessionCount() {
    return state.sessions.filter(function (s) { return isToday(s.date); }).length;
  }

  function activityBalance(a) {
    return Math.max(0, a.earned - a.used);
  }

  function totalActivityBalance() {
    return state.activities.reduce(function (sum, a) { return sum + activityBalance(a); }, 0);
  }

  // ---------------- formatting ----------------

  function pad2(n) { return String(n).padStart(2, '0'); }

  function formatHMS(totalSeconds) {
    var s = Math.max(0, Math.floor(totalSeconds));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    return { h: pad2(h), m: pad2(m), s: pad2(sec) };
  }

  function formatMinutesShort(totalSeconds) {
    var mins = Math.round(totalSeconds / 60);
    if (mins < 60) return mins + 'm';
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    return h + 'h ' + m + 'm';
  }

  function formatSignedHMS(totalSeconds) {
    var sign = totalSeconds < 0 ? '-' : '+';
    var t = formatHMS(Math.abs(totalSeconds));
    return sign + t.h + ':' + t.m + ':' + t.s;
  }

  function formatDateLabel(iso) {
    var d = new Date(iso);
    var opts = { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' };
    return d.toLocaleString('pt-BR', opts);
  }

  // ---------------- timer engine ----------------

  var timer = {
    elapsed: 0,
    running: false,
    intervalId: null
  };

  function tick() {
    timer.elapsed += 1;
    renderTimerDigits();
    renderRing();
  }

  function startTimer() {
    timer.running = true;
    timer.intervalId = setInterval(tick, 1000);
    setTimerButtonsState('running');
    renderStatusLabel();
  }

  function pauseTimer() {
    timer.running = false;
    clearInterval(timer.intervalId);
    setTimerButtonsState('paused');
    renderStatusLabel();
  }

  function resumeTimer() {
    timer.running = true;
    timer.intervalId = setInterval(tick, 1000);
    setTimerButtonsState('running');
    renderStatusLabel();
  }

  function resetTimer(skipConfirm) {
    if (!skipConfirm && timer.elapsed > 30) {
      var ok = window.confirm('Descartar o tempo desta sessão (' + formatMinutesShort(timer.elapsed) + ')?');
      if (!ok) return;
    }
    clearInterval(timer.intervalId);
    timer.running = false;
    timer.elapsed = 0;
    setTimerButtonsState('ready');
    renderStatusLabel();
    renderTimerDigits();
    renderRing();
  }

  function saveSession() {
    if (timer.elapsed < 1) return;
    var nameInput = document.getElementById('session-name');
    var name = nameInput.value.trim() || 'Sessão de estudo';
    state.sessions.unshift({
      id: uid(),
      name: name,
      date: new Date().toISOString(),
      seconds: timer.elapsed
    });
    saveState();
    clearInterval(timer.intervalId);
    timer.running = false;
    timer.elapsed = 0;
    nameInput.value = '';
    setTimerButtonsState('ready');
    renderStatusLabel();
    renderTimerDigits();
    renderRing();
    renderStats();
    renderActivities();
    renderHistory();
  }

  function setTimerButtonsState(mode) {
    var start = document.getElementById('btn-start');
    var pause = document.getElementById('btn-pause');
    var resume = document.getElementById('btn-resume');
    var save = document.getElementById('btn-save');
    var reset = document.getElementById('btn-reset');

    start.classList.add('hidden');
    pause.classList.add('hidden');
    resume.classList.add('hidden');
    save.classList.add('hidden');
    reset.classList.add('hidden');

    if (mode === 'ready') {
      start.classList.remove('hidden');
    } else if (mode === 'running') {
      pause.classList.remove('hidden');
      save.classList.remove('hidden');
      reset.classList.remove('hidden');
    } else if (mode === 'paused') {
      resume.classList.remove('hidden');
      save.classList.remove('hidden');
      reset.classList.remove('hidden');
    }
  }

  // ---------------- rendering: timer ----------------

  function renderTimerDigits() {
    var t = formatHMS(timer.elapsed);
    document.getElementById('d-h').textContent = t.h;
    document.getElementById('d-m').textContent = t.m;
    document.getElementById('d-s').textContent = t.s;
  }

  function renderRing() {
    var frac = (timer.elapsed % REF_CYCLE_SECONDS) / REF_CYCLE_SECONDS;
    if (timer.elapsed > 0 && frac === 0) frac = 1;
    var offset = CIRCUMFERENCE * (1 - frac);
    document.getElementById('ring-progress').style.strokeDashoffset = String(offset);
  }

  function renderStatusLabel() {
    var el = document.getElementById('status-label');
    el.classList.remove('running', 'paused');
    if (timer.elapsed === 0 && !timer.running) {
      el.textContent = 'PRONTO';
    } else if (timer.running) {
      el.textContent = 'ESTUDANDO';
      el.classList.add('running');
    } else {
      el.textContent = 'PAUSADO';
      el.classList.add('paused');
    }
  }

  // ---------------- rendering: stats ----------------

  function renderStats() {
    document.getElementById('stat-today').textContent = formatMinutesShort(todayStudiedSeconds());
    document.getElementById('stat-pool').textContent = formatMinutesShort(poolSeconds());
    document.getElementById('stat-sessions').textContent = String(todaySessionCount());
    document.getElementById('saldo-total-value').textContent = formatSignedHMS(totalActivityBalance());
  }

  // ---------------- rendering: activities ----------------

  function renderActivities() {
    var list = document.getElementById('activity-list');
    list.innerHTML = '';

    state.activities.forEach(function (a) {
      var balance = activityBalance(a);
      var pct = a.earned > 0 ? Math.min(100, Math.round((a.used / a.earned) * 100)) : 0;

      var card = document.createElement('div');
      card.className = 'activity-card';

      var top = document.createElement('div');
      top.className = 'activity-top';

      var emoji = document.createElement('div');
      emoji.className = 'activity-emoji';
      emoji.textContent = a.emoji;

      var info = document.createElement('div');
      info.className = 'activity-info';

      var nameRow = document.createElement('div');
      nameRow.className = 'activity-name';
      var nameSpan = document.createElement('span');
      nameSpan.textContent = a.name;
      var removeBtn = document.createElement('button');
      removeBtn.className = 'activity-remove';
      removeBtn.textContent = '×';
      removeBtn.title = 'Remover atividade';
      removeBtn.addEventListener('click', function () { openDeleteActivityModal(a.id); });
      nameRow.appendChild(nameSpan);
      nameRow.appendChild(removeBtn);

      var balanceEl = document.createElement('div');
      balanceEl.className = 'activity-balance' + (balance > 0 ? ' has-time' : '');
      balanceEl.textContent = balance > 0
        ? formatMinutesShort(balance) + ' disponível'
        : 'Nenhum tempo disponível';

      info.appendChild(nameRow);
      info.appendChild(balanceEl);

      top.appendChild(emoji);
      top.appendChild(info);

      var track = document.createElement('div');
      track.className = 'activity-progress-track';
      var fill = document.createElement('div');
      fill.className = 'activity-progress-fill';
      fill.style.width = pct + '%';
      track.appendChild(fill);

      var actions = document.createElement('div');
      actions.className = 'activity-actions';

      var earnBtn = document.createElement('button');
      earnBtn.className = 'btn btn-secondary';
      earnBtn.textContent = '+ Ganhar tempo';
      earnBtn.addEventListener('click', function () { openEarnModal(a.id); });

      var useBtn = document.createElement('button');
      useBtn.className = 'btn btn-ghost';
      useBtn.textContent = 'Usar tempo';
      useBtn.disabled = balance <= 0;
      if (balance <= 0) useBtn.style.opacity = '0.45';
      useBtn.addEventListener('click', function () { openUseModal(a.id); });

      actions.appendChild(earnBtn);
      actions.appendChild(useBtn);

      card.appendChild(top);
      card.appendChild(track);
      card.appendChild(actions);

      list.appendChild(card);
    });
  }

  // ---------------- rendering: history ----------------

  function renderHistory() {
    var list = document.getElementById('history-list');
    var empty = document.getElementById('history-empty');
    list.innerHTML = '';

    if (state.sessions.length === 0) {
      list.appendChild(empty);
    } else {
      state.sessions.forEach(function (s) {
        var item = document.createElement('div');
        item.className = 'history-item';

        var left = document.createElement('div');
        var nameEl = document.createElement('div');
        nameEl.className = 'history-item-name';
        nameEl.textContent = s.name;
        var dateEl = document.createElement('div');
        dateEl.className = 'history-item-date';
        dateEl.textContent = formatDateLabel(s.date);
        left.appendChild(nameEl);
        left.appendChild(dateEl);

        var durationEl = document.createElement('div');
        durationEl.className = 'history-item-duration';
        var t = formatHMS(s.seconds);
        durationEl.textContent = t.h + ':' + t.m + ':' + t.s;

        item.appendChild(left);
        item.appendChild(durationEl);
        list.appendChild(item);
      });
    }

    document.getElementById('history-total-value').textContent = formatMinutesShort(totalStudiedSeconds());
  }

  // ---------------- modals ----------------

  var activeActivityId = null;

  function openModal(id) {
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.querySelectorAll('.modal').forEach(function (m) { m.classList.remove('active'); });
    document.getElementById(id).classList.add('active');
  }

  function closeModals() {
    document.getElementById('modal-overlay').classList.add('hidden');
    activeActivityId = null;
  }

  function openEarnModal(activityId) {
    var pool = poolSeconds();
    if (pool <= 0) {
      window.alert('Nenhum saldo de estudo disponível para distribuir.\nEstude e salve uma sessão primeiro.');
      return;
    }
    activeActivityId = activityId;
    var a = findActivity(activityId);
    document.getElementById('modal-earn-activity-name').textContent = a.emoji + '  ' + a.name;
    document.getElementById('modal-earn-pool').textContent = formatMinutesShort(pool);
    var input = document.getElementById('modal-earn-input');
    input.value = Math.max(1, Math.round(pool / 60));
    input.max = Math.max(1, Math.round(pool / 60));
    openModal('modal-earn');
    input.focus();
    input.select();
  }

  function confirmEarn() {
    var input = document.getElementById('modal-earn-input');
    var minutes = parseInt(input.value, 10);
    var pool = poolSeconds();
    if (!minutes || minutes <= 0) return;
    var seconds = Math.min(pool, minutes * 60);
    if (seconds <= 0) return;
    var a = findActivity(activeActivityId);
    a.earned += seconds;
    saveState();
    closeModals();
    renderAll();
  }

  function openUseModal(activityId) {
    activeActivityId = activityId;
    var a = findActivity(activityId);
    var balance = activityBalance(a);
    document.getElementById('modal-use-activity-name').textContent = a.emoji + '  ' + a.name;
    document.getElementById('modal-use-balance').textContent = formatMinutesShort(balance);
    var input = document.getElementById('modal-use-input');
    input.value = Math.max(1, Math.round(balance / 60));
    input.max = Math.max(1, Math.round(balance / 60));
    openModal('modal-use');
    input.focus();
    input.select();
  }

  function confirmUse() {
    var input = document.getElementById('modal-use-input');
    var minutes = parseInt(input.value, 10);
    if (!minutes || minutes <= 0) return;
    var a = findActivity(activeActivityId);
    var balance = activityBalance(a);
    var seconds = Math.min(balance, minutes * 60);
    if (seconds <= 0) return;
    a.used += seconds;
    saveState();
    closeModals();
    renderAll();
  }

  function openAddActivityModal() {
    document.getElementById('modal-add-name').value = '';
    document.getElementById('modal-add-emoji').value = '';
    var grid = document.getElementById('emoji-grid');
    grid.innerHTML = '';
    EMOJI_PRESETS.forEach(function (e) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-opt';
      btn.textContent = e;
      btn.addEventListener('click', function () {
        document.getElementById('modal-add-emoji').value = e;
      });
      grid.appendChild(btn);
    });
    openModal('modal-add-activity');
    document.getElementById('modal-add-name').focus();
  }

  function confirmAddActivity() {
    var nameInput = document.getElementById('modal-add-name');
    var emojiInput = document.getElementById('modal-add-emoji');
    var name = nameInput.value.trim();
    var emoji = emojiInput.value.trim() || '⭐';
    if (!name) { nameInput.focus(); return; }
    state.activities.push({ id: uid(), name: name, emoji: emoji, earned: 0, used: 0 });
    saveState();
    closeModals();
    renderAll();
  }

  function openDeleteActivityModal(activityId) {
    activeActivityId = activityId;
    var a = findActivity(activityId);
    document.getElementById('modal-delete-activity-name').textContent = a.emoji + '  ' + a.name;
    openModal('modal-confirm-delete');
  }

  function confirmDeleteActivity() {
    state.activities = state.activities.filter(function (a) { return a.id !== activeActivityId; });
    saveState();
    closeModals();
    renderAll();
  }

  function findActivity(id) {
    return state.activities.filter(function (a) { return a.id === id; })[0];
  }

  // ---------------- view switching ----------------

  function switchView(view) {
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.view === view);
    });
    document.getElementById('view-timer').classList.toggle('hidden', view !== 'timer');
    document.getElementById('view-history').classList.toggle('hidden', view !== 'history');
    if (view === 'history') renderHistory();
  }

  // ---------------- render all ----------------

  function renderAll() {
    renderStats();
    renderActivities();
    renderTimerDigits();
    renderRing();
    renderStatusLabel();
  }

  // ---------------- wiring ----------------

  function init() {
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { switchView(btn.dataset.view); });
    });

    document.getElementById('btn-start').addEventListener('click', startTimer);
    document.getElementById('btn-pause').addEventListener('click', pauseTimer);
    document.getElementById('btn-resume').addEventListener('click', resumeTimer);
    document.getElementById('btn-save').addEventListener('click', saveSession);
    document.getElementById('btn-reset').addEventListener('click', function () { resetTimer(false); });

    document.getElementById('btn-add-activity').addEventListener('click', openAddActivityModal);
    document.getElementById('modal-earn-confirm').addEventListener('click', confirmEarn);
    document.getElementById('modal-use-confirm').addEventListener('click', confirmUse);
    document.getElementById('modal-add-confirm').addEventListener('click', confirmAddActivity);
    document.getElementById('modal-delete-confirm').addEventListener('click', confirmDeleteActivity);

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', closeModals);
    });
    document.getElementById('modal-overlay').addEventListener('click', function (e) {
      if (e.target.id === 'modal-overlay') closeModals();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModals();
    });

    setTimerButtonsState('ready');
    renderAll();
    renderHistory();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
