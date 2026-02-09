/* ========================================
   WorkFlow - Work Timer & Todo App
   Main Application Logic
   ======================================== */

(function () {
  'use strict';

  // ── State ──────────────────────────────
  const state = {
    tasks: [],
    timer: {
      phase: 'idle',       // idle | main | sub | break
      running: false,
      secondsLeft: 0,
      totalSeconds: 0,
      cycleCount: 0,
      currentTaskId: null,
    },
    settings: {
      mainTime: 40,
      subTime: 10,
      breakTime: 10,
      soundEnabled: true,
      vibrationEnabled: true,
      volume: 70,
      userName: 'User',
    },
    timeline: [],
    activities: [],
    focusMinutes: 0,
    completedCycles: 0,
  };

  let timerInterval = null;
  let audioCtx = null;
  let calendarDate = new Date();

  // ── Persistence ────────────────────────
  function saveState() {
    const data = {
      tasks: state.tasks,
      settings: state.settings,
      timeline: state.timeline,
      activities: state.activities,
      focusMinutes: state.focusMinutes,
      completedCycles: state.completedCycles,
    };
    try { localStorage.setItem('workflow_data', JSON.stringify(data)); } catch (e) { /* noop */ }
  }

  function loadState() {
    try {
      const data = JSON.parse(localStorage.getItem('workflow_data'));
      if (data) {
        state.tasks = data.tasks || [];
        Object.assign(state.settings, data.settings || {});
        state.timeline = data.timeline || [];
        state.activities = data.activities || [];
        state.focusMinutes = data.focusMinutes || 0;
        state.completedCycles = data.completedCycles || 0;
      }
    } catch (e) { /* noop */ }
  }

  // ── Audio ──────────────────────────────
  function getAudioCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  function playBeep(type) {
    if (!state.settings.soundEnabled) return;
    try {
      const ctx = getAudioCtx();
      const vol = state.settings.volume / 100;

      const configs = {
        main:  { freq: [523, 659, 784], dur: 0.15, gap: 0.12 },
        sub:   { freq: [440, 554], dur: 0.12, gap: 0.1 },
        break: { freq: [392, 523, 659], dur: 0.2, gap: 0.15 },
        tick:  { freq: [880], dur: 0.05, gap: 0 },
        complete: { freq: [523, 659, 784, 1047], dur: 0.15, gap: 0.1 },
      };

      const cfg = configs[type] || configs.tick;
      let t = ctx.currentTime;

      cfg.freq.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = 'sine';
        gain.gain.setValueAtTime(vol * 0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + cfg.dur);
        osc.start(t);
        osc.stop(t + cfg.dur);
        t += cfg.dur + cfg.gap;
      });
    } catch (e) { /* noop */ }
  }

  function vibrate(pattern) {
    if (!state.settings.vibrationEnabled) return;
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  // ── Notifications ──────────────────────
  function showToast(title, message, type) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type || ''}`;

    const icons = {
      main: '🟣', sub: '🟠', break: '🟢', success: '✅', error: '❌', '': 'ℹ️'
    };

    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
      <div class="toast-body">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'toastOut 0.3s ease forwards';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  function showPhaseOverlay(phase) {
    const overlay = document.getElementById('phaseOverlay');
    const icon = document.getElementById('phaseOverlayIcon');
    const title = document.getElementById('phaseOverlayTitle');
    const desc = document.getElementById('phaseOverlayDesc');

    const configs = {
      main: {
        icon: '💼',
        bg: 'var(--main-color)',
        title: '메인 업무 시작',
        desc: `${state.settings.mainTime}분간 집중하세요!`,
      },
      sub: {
        icon: '📋',
        bg: 'var(--sub-color)',
        title: '서브 업무 시작',
        desc: `${state.settings.subTime}분간 서브 업무를 처리하세요.`,
      },
      break: {
        icon: '☕',
        bg: 'var(--break-color)',
        title: '휴식 시간',
        desc: `${state.settings.breakTime}분간 편히 쉬세요!`,
      },
    };

    const cfg = configs[phase];
    if (!cfg) return;

    icon.textContent = cfg.icon;
    icon.style.background = cfg.bg;
    title.textContent = cfg.title;
    desc.textContent = cfg.desc;

    overlay.classList.add('active');

    document.getElementById('phaseOverlayBtn').onclick = () => {
      overlay.classList.remove('active');
    };

    // Auto dismiss after 5 seconds
    setTimeout(() => {
      overlay.classList.remove('active');
    }, 5000);
  }

  // ── Timer Logic ────────────────────────
  function getPhaseSeconds(phase) {
    const map = {
      main: state.settings.mainTime * 60,
      sub: state.settings.subTime * 60,
      break: state.settings.breakTime * 60,
    };
    return map[phase] || 0;
  }

  function startPhase(phase) {
    state.timer.phase = phase;
    state.timer.totalSeconds = getPhaseSeconds(phase);
    state.timer.secondsLeft = state.timer.totalSeconds;

    // Visual + audio notification
    playBeep(phase);
    vibrate(phase === 'main' ? [200, 100, 200, 100, 200] : phase === 'sub' ? [200, 100, 200] : [300, 200, 300]);
    showPhaseOverlay(phase);
    showToast(
      phase === 'main' ? '메인 업무' : phase === 'sub' ? '서브 업무' : '휴식 시간',
      phase === 'main' ? `${state.settings.mainTime}분 타이머 시작` :
        phase === 'sub' ? `${state.settings.subTime}분 타이머 시작` :
          `${state.settings.breakTime}분 휴식 시작`,
      phase
    );

    // Add timeline entry
    addTimelineEntry(phase, 'start');
    addActivity(phase, 'start');

    updateTimerUI();
    updatePhaseIndicators();
  }

  function nextPhase() {
    const current = state.timer.phase;
    if (current === 'main') {
      startPhase('sub');
    } else if (current === 'sub') {
      startPhase('break');
    } else if (current === 'break') {
      state.completedCycles++;
      state.timer.cycleCount++;
      addTimelineEntry('complete', 'cycle');
      addActivity('complete', 'cycle');
      playBeep('complete');
      vibrate([300, 150, 300, 150, 600]);
      showToast('사이클 완료!', `${state.timer.cycleCount}번째 사이클을 완료했습니다!`, 'success');
      startPhase('main');
    }
    saveState();
    updateDashboard();
  }

  function timerTick() {
    if (!state.timer.running || state.timer.phase === 'idle') return;

    state.timer.secondsLeft--;

    // Track focus time for main and sub phases
    if (state.timer.phase === 'main' || state.timer.phase === 'sub') {
      if (state.timer.secondsLeft % 60 === 0) {
        state.focusMinutes++;
      }
    }

    // Last 10 seconds tick sound
    if (state.timer.secondsLeft <= 10 && state.timer.secondsLeft > 0) {
      playBeep('tick');
      vibrate([50]);
    }

    if (state.timer.secondsLeft <= 0) {
      nextPhase();
    }

    updateTimerUI();
  }

  function startTimer() {
    if (state.timer.phase === 'idle') {
      state.timer.cycleCount = 0;
      startPhase('main');
    }

    state.timer.running = true;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(timerTick, 1000);

    updateTimerButtons();
    updateDashboard();
  }

  function pauseTimer() {
    state.timer.running = false;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    updateTimerButtons();
  }

  function resetTimer() {
    pauseTimer();
    state.timer.phase = 'idle';
    state.timer.secondsLeft = 0;
    state.timer.totalSeconds = 0;
    state.timer.cycleCount = 0;
    state.timer.currentTaskId = null;
    updateTimerUI();
    updateTimerButtons();
    updatePhaseIndicators();
    updateDashboard();
  }

  function skipPhase() {
    if (state.timer.phase === 'idle') return;
    const wasRunning = state.timer.running;
    addTimelineEntry(state.timer.phase, 'skip');
    nextPhase();
    if (wasRunning && !state.timer.running) {
      startTimer();
    }
  }

  // ── Timer UI ───────────────────────────
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function updateTimerUI() {
    const timeStr = state.timer.phase === 'idle'
      ? formatTime(state.settings.mainTime * 60)
      : formatTime(state.timer.secondsLeft);

    const phaseLabel = {
      idle: '대기중',
      main: '메인 업무',
      sub: '서브 업무',
      break: '휴식',
    }[state.timer.phase];

    // Main timer page
    const countdown = document.getElementById('timerCountdown');
    const label = document.getElementById('timerPhaseLabel');
    const cycleInfo = document.getElementById('timerCycleInfo');
    const ringProgress = document.getElementById('timerRingProgress');

    if (countdown) countdown.textContent = timeStr;
    if (label) label.textContent = phaseLabel;
    if (cycleInfo) cycleInfo.textContent = `사이클 #${state.timer.cycleCount + 1}`;

    // Ring progress
    const circumference = 2 * Math.PI * 115;
    if (ringProgress) {
      let progress = 0;
      if (state.timer.totalSeconds > 0) {
        progress = 1 - (state.timer.secondsLeft / state.timer.totalSeconds);
      }
      ringProgress.style.strokeDashoffset = circumference * (1 - progress);

      // Update gradient color based on phase
      const gradient = document.getElementById('timerGradient');
      if (gradient) {
        const colors = {
          idle: ['#7c5cfc', '#c084fc'],
          main: ['#7c5cfc', '#c084fc'],
          sub: ['#f59e42', '#fbbf24'],
          break: ['#34d399', '#6ee7b7'],
        };
        const c = colors[state.timer.phase] || colors.idle;
        gradient.children[0].style.stopColor = c[0];
        gradient.children[1].style.stopColor = c[1];
      }
    }

    // Dashboard mini timer
    const dashDisplay = document.getElementById('dashTimerDisplay');
    const dashLabel = document.getElementById('dashTimerLabel');
    const dashRing = document.getElementById('dashTimerRing');

    if (dashDisplay) dashDisplay.textContent = timeStr;
    if (dashLabel) dashLabel.textContent = phaseLabel;

    const miniCircumference = 2 * Math.PI * 52;
    if (dashRing) {
      let progress = 0;
      if (state.timer.totalSeconds > 0) {
        progress = 1 - (state.timer.secondsLeft / state.timer.totalSeconds);
      }
      dashRing.style.strokeDashoffset = miniCircumference * (1 - progress);

      const strokeColors = {
        idle: 'var(--main-color)',
        main: 'var(--main-color)',
        sub: 'var(--sub-color)',
        break: 'var(--break-color)',
      };
      dashRing.style.stroke = strokeColors[state.timer.phase] || 'var(--main-color)';
    }

    // Dashboard phase badges
    ['main', 'sub', 'break'].forEach(p => {
      const el = document.getElementById(`dashPhase${p.charAt(0).toUpperCase() + p.slice(1)}`);
      if (el) {
        el.classList.toggle('active', state.timer.phase === p);
      }
    });

    // Header cycle badge
    const headerCycle = document.getElementById('headerCycle');
    if (headerCycle) {
      const badgeClass = {
        idle: 'main-badge',
        main: 'main-badge',
        sub: 'sub-badge',
        break: 'break-badge',
      }[state.timer.phase];
      headerCycle.innerHTML = `<span class="cycle-badge ${badgeClass}">${phaseLabel} ${state.timer.phase !== 'idle' ? timeStr : ''}</span>`;
    }

    // Timer page cycle detail
    updateCycleDetail();

    // Timer stats
    const timerStatCycles = document.getElementById('timerStatCycles');
    const timerStatFocus = document.getElementById('timerStatFocus');
    const timerStatTasks = document.getElementById('timerStatTasks');

    if (timerStatCycles) timerStatCycles.textContent = state.completedCycles;
    if (timerStatFocus) timerStatFocus.textContent = `${state.focusMinutes}분`;
    if (timerStatTasks) timerStatTasks.textContent = state.tasks.filter(t => t.completed).length;

    // Current task display
    updateCurrentTaskDisplay();

    // Update document title
    if (state.timer.phase !== 'idle' && state.timer.running) {
      document.title = `${timeStr} - ${phaseLabel} | WorkFlow`;
    } else {
      document.title = 'WorkFlow - 업무 타이머 & 투두리스트';
    }
  }

  function updateTimerButtons() {
    const isRunning = state.timer.running;
    const isIdle = state.timer.phase === 'idle';

    // Timer page buttons
    const startBtn = document.getElementById('btnTimerStart');
    const pauseBtn = document.getElementById('btnTimerPause');

    if (startBtn) startBtn.style.display = isRunning ? 'none' : 'flex';
    if (pauseBtn) pauseBtn.style.display = isRunning ? 'flex' : 'none';

    // Dashboard buttons
    const dashStart = document.getElementById('dashBtnStart');
    const dashPause = document.getElementById('dashBtnPause');

    if (dashStart) dashStart.style.display = isRunning ? 'none' : 'inline-flex';
    if (dashPause) dashPause.style.display = isRunning ? 'inline-flex' : 'none';
  }

  function updatePhaseIndicators() {
    const phases = ['main', 'sub', 'break'];
    const currentIdx = phases.indexOf(state.timer.phase);

    phases.forEach((p, i) => {
      const el = document.getElementById(`phase${p.charAt(0).toUpperCase() + p.slice(1)}`);
      if (el) {
        el.classList.remove('active', 'done');
        if (i === currentIdx) {
          el.classList.add('active');
        } else if (i < currentIdx) {
          el.classList.add('done');
        }
      }
    });
  }

  function updateCycleDetail() {
    const detail = document.getElementById('cycleDetail');
    if (!detail) return;

    const phases = [
      { key: 'main', label: '메인 업무', time: formatTime(state.settings.mainTime * 60) },
      { key: 'sub', label: '서브 업무', time: formatTime(state.settings.subTime * 60) },
      { key: 'break', label: '휴식', time: formatTime(state.settings.breakTime * 60) },
    ];

    const currentIdx = ['main', 'sub', 'break'].indexOf(state.timer.phase);

    detail.innerHTML = phases.map((p, i) => {
      let cls = '';
      if (i === currentIdx) cls = 'active';
      else if (i < currentIdx) cls = 'done';
      return `<div class="cycle-item ${cls}">
        <span class="cycle-phase">${p.label}</span>
        <span class="cycle-duration">${p.time}</span>
      </div>`;
    }).join('');
  }

  function updateCurrentTaskDisplay() {
    const task = state.tasks.find(t => t.id === state.timer.currentTaskId);
    const dashName = document.getElementById('dashCurrentTaskName');
    if (dashName) {
      dashName.textContent = task ? task.name : '업무를 선택해주세요';
    }
  }

  // ── Task Management ────────────────────
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function addTask(name, type, priority, note) {
    const task = {
      id: generateId(),
      name,
      type,        // 'main' | 'sub'
      priority,    // 'high' | 'medium' | 'low'
      note: note || '',
      completed: false,
      createdAt: new Date().toISOString(),
    };
    state.tasks.push(task);
    saveState();
    renderTasks();
    updateDashboard();
    addActivity('task', 'add', task.name);
    showToast('업무 추가', `"${name}" 업무가 추가되었습니다.`, type);
    return task;
  }

  function toggleTask(id) {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    if (task.completed) {
      addActivity('complete', 'task', task.name);
      showToast('업무 완료!', `"${task.name}" 완료`, 'success');
      playBeep('complete');
      vibrate([100, 50, 100]);
    }
    saveState();
    renderTasks();
    updateDashboard();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter(t => t.id !== id);
    saveState();
    renderTasks();
    updateDashboard();
  }

  function renderTasks() {
    const mainList = document.getElementById('mainTaskList');
    const subList = document.getElementById('subTaskList');
    const mainCount = document.getElementById('mainTaskCount');
    const subCount = document.getElementById('subTaskCount');

    const currentFilter = document.querySelector('.filter-btn.active')?.dataset.filter || 'all';

    const mainTasks = state.tasks.filter(t => t.type === 'main');
    const subTasks = state.tasks.filter(t => t.type === 'sub');

    if (mainCount) mainCount.textContent = mainTasks.filter(t => !t.completed).length;
    if (subCount) subCount.textContent = subTasks.filter(t => !t.completed).length;

    function filterTasks(tasks) {
      if (currentFilter === 'completed') return tasks.filter(t => t.completed);
      if (currentFilter === 'main') return tasks.filter(t => t.type === 'main');
      if (currentFilter === 'sub') return tasks.filter(t => t.type === 'sub');
      return tasks;
    }

    function renderTaskList(container, tasks) {
      if (!container) return;
      const filtered = filterTasks(tasks);
      if (filtered.length === 0) {
        container.innerHTML = '<div class="empty-state">업무가 없습니다</div>';
        return;
      }
      container.innerHTML = filtered.map(t => `
        <div class="task-item ${t.completed ? 'completed' : ''}" data-id="${t.id}">
          <div class="task-checkbox ${t.type} ${t.completed ? 'checked' : ''}" data-id="${t.id}"></div>
          <div class="task-info">
            <div class="task-item-name ${t.completed ? 'done' : ''}">${escapeHtml(t.name)}</div>
            ${t.note ? `<div class="task-item-note">${escapeHtml(t.note)}</div>` : ''}
          </div>
          <div class="task-meta">
            <span class="task-priority-badge priority-${t.priority}">${
              t.priority === 'high' ? '높음' : t.priority === 'medium' ? '보통' : '낮음'
            }</span>
            <button class="task-delete-btn" data-id="${t.id}" title="삭제">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
              </svg>
            </button>
          </div>
        </div>
      `).join('');
    }

    // Show/hide sections based on filter
    const mainSection = mainList?.closest('.task-section');
    const subSection = subList?.closest('.task-section');

    if (mainSection) mainSection.style.display = (currentFilter === 'sub') ? 'none' : 'block';
    if (subSection) subSection.style.display = (currentFilter === 'main') ? 'none' : 'block';

    renderTaskList(mainList, mainTasks);
    renderTaskList(subList, subTasks);

    // Update task selectors
    updateTaskSelector();

    // Update dashboard tasks
    renderDashboardTasks();
  }

  function updateTaskSelector() {
    const select = document.getElementById('timerTaskSelect');
    if (!select) return;
    const currentVal = select.value;
    const incompleteTasks = state.tasks.filter(t => !t.completed);
    select.innerHTML = '<option value="">-- 업무를 선택하세요 --</option>' +
      incompleteTasks.map(t =>
        `<option value="${t.id}" ${t.id === currentVal ? 'selected' : ''}>${t.type === 'main' ? '[메인]' : '[서브]'} ${escapeHtml(t.name)}</option>`
      ).join('');
  }

  function renderDashboardTasks() {
    const list = document.getElementById('dashTaskList');
    if (!list) return;

    const tasks = state.tasks.slice().sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const pOrder = { high: 0, medium: 1, low: 2 };
      return (pOrder[a.priority] || 1) - (pOrder[b.priority] || 1);
    });

    if (tasks.length === 0) {
      list.innerHTML = '<div class="empty-state-mini">업무를 추가해주세요</div>';
      return;
    }

    list.innerHTML = tasks.slice(0, 8).map(t => `
      <div class="dash-task-item" data-id="${t.id}">
        <div class="dash-task-check ${t.type} ${t.completed ? 'done' : ''}" data-id="${t.id}"></div>
        <div class="dash-task-info">
          <div class="dash-task-name ${t.completed ? 'done' : ''}">${escapeHtml(t.name)}</div>
          <div class="dash-task-type">${t.type === 'main' ? '메인 업무' : '서브 업무'}</div>
        </div>
        <span class="dash-task-priority priority-${t.priority}">${
          t.priority === 'high' ? '높음' : t.priority === 'medium' ? '보통' : '낮음'
        }</span>
      </div>
    `).join('');
  }

  // ── Timeline & Activity ────────────────
  function addTimelineEntry(phase, action, detail) {
    const entry = {
      id: generateId(),
      phase,
      action,
      detail: detail || '',
      time: new Date().toISOString(),
    };
    state.timeline.unshift(entry);
    if (state.timeline.length > 100) state.timeline = state.timeline.slice(0, 100);
    saveState();
    renderTimeline();
  }

  function addActivity(type, action, detail) {
    const entry = {
      id: generateId(),
      type,
      action,
      detail: detail || '',
      time: new Date().toISOString(),
    };
    state.activities.unshift(entry);
    if (state.activities.length > 50) state.activities = state.activities.slice(0, 50);
    saveState();
    renderActivities();
  }

  function renderTimeline() {
    const container = document.getElementById('timelineContainer');
    if (!container) return;

    if (state.timeline.length === 0) {
      container.innerHTML = '<div class="empty-state">타이머를 시작하면 타임라인이 기록됩니다</div>';
      return;
    }

    const labels = {
      main: { title: '메인 업무', cls: 'main' },
      sub: { title: '서브 업무', cls: 'sub' },
      break: { title: '휴식', cls: 'break' },
      complete: { title: '사이클 완료', cls: 'complete' },
      task: { title: '업무', cls: 'main' },
    };

    const actionLabels = {
      start: '시작',
      skip: '건너뜀',
      cycle: '완료',
      add: '추가',
      task: '완료',
    };

    container.innerHTML = state.timeline.slice(0, 30).map(entry => {
      const info = labels[entry.phase] || { title: entry.phase, cls: '' };
      const actionLabel = actionLabels[entry.action] || entry.action;
      const time = new Date(entry.time);
      const timeStr = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;

      return `<div class="timeline-item ${info.cls}">
        <div class="timeline-item-header">
          <span class="timeline-item-title">${info.title} ${actionLabel}</span>
          <span class="timeline-item-time">${timeStr}</span>
        </div>
        ${entry.detail ? `<div class="timeline-item-desc">${escapeHtml(entry.detail)}</div>` : ''}
      </div>`;
    }).join('');

    // Update timeline date
    const dateDisplay = document.getElementById('timelineDateDisplay');
    if (dateDisplay) {
      const now = new Date();
      dateDisplay.textContent = formatDate(now);
    }
  }

  function renderActivities() {
    const list = document.getElementById('activityList');
    if (!list) return;

    if (state.activities.length === 0) {
      list.innerHTML = '<div class="empty-state-mini">아직 활동 기록이 없습니다</div>';
      return;
    }

    const icons = {
      start: { cls: 'start', emoji: '▶' },
      complete: { cls: 'complete', emoji: '✓' },
      phase: { cls: 'phase', emoji: '→' },
      add: { cls: 'start', emoji: '+' },
      skip: { cls: 'phase', emoji: '⏭' },
      cycle: { cls: 'complete', emoji: '🔄' },
      task: { cls: 'complete', emoji: '✓' },
    };

    const phaseNames = { main: '메인 업무', sub: '서브 업무', break: '휴식', complete: '사이클', task: '업무' };

    list.innerHTML = state.activities.slice(0, 10).map(a => {
      const icon = icons[a.action] || { cls: '', emoji: '•' };
      const phaseName = phaseNames[a.type] || '';
      const actionText = a.action === 'start' ? '시작' :
        a.action === 'cycle' ? '완료' :
          a.action === 'add' ? '추가' :
            a.action === 'task' ? '완료' :
              a.action === 'skip' ? '건너뜀' : '';

      const time = new Date(a.time);
      const timeStr = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;

      return `<div class="activity-item">
        <div class="activity-icon ${icon.cls}">${icon.emoji}</div>
        <div class="activity-text">${phaseName} ${actionText} ${a.detail ? `- ${escapeHtml(a.detail)}` : ''}</div>
        <div class="activity-time">${timeStr}</div>
      </div>`;
    }).join('');
  }

  // ── Dashboard ──────────────────────────
  function updateDashboard() {
    const total = state.tasks.length;
    const completed = state.tasks.filter(t => t.completed).length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const statTotal = document.getElementById('statTotal');
    const statCompleted = document.getElementById('statCompleted');
    const statFocusTime = document.getElementById('statFocusTime');
    const statCycles = document.getElementById('statCycles');
    const statCompletedChange = document.getElementById('statCompletedChange');

    if (statTotal) statTotal.textContent = total;
    if (statCompleted) statCompleted.textContent = completed;
    if (statFocusTime) statFocusTime.textContent = `${state.focusMinutes}분`;
    if (statCycles) statCycles.textContent = state.completedCycles;
    if (statCompletedChange) statCompletedChange.textContent = `완료율 ${rate}%`;

    // Cycle progress
    const planProgress = document.getElementById('planProgress');
    if (planProgress) planProgress.textContent = `${state.completedCycles} 사이클 완료`;

    renderCycleTimeline();
  }

  function renderCycleTimeline() {
    const container = document.getElementById('cycleTimeline');
    if (!container) return;

    if (state.completedCycles === 0 && state.timer.phase === 'idle') {
      container.innerHTML = '<div class="empty-state-mini">타이머를 시작하면 사이클이 기록됩니다</div>';
      return;
    }

    let html = '';
    for (let i = 1; i <= state.completedCycles; i++) {
      html += `<div class="cycle-record">
        <div class="cycle-record-number">${i}</div>
        <div class="cycle-record-phases">
          <div class="cycle-phase-bar main"></div>
          <div class="cycle-phase-bar sub"></div>
          <div class="cycle-phase-bar break"></div>
        </div>
        <div class="cycle-record-time">완료</div>
      </div>`;
    }

    // Current cycle in progress
    if (state.timer.phase !== 'idle') {
      const phases = ['main', 'sub', 'break'];
      const currentIdx = phases.indexOf(state.timer.phase);
      html += `<div class="cycle-record">
        <div class="cycle-record-number" style="background: var(--accent-orange)">${state.completedCycles + 1}</div>
        <div class="cycle-record-phases">
          ${phases.map((p, i) =>
        `<div class="cycle-phase-bar ${p} ${i > currentIdx ? 'inactive' : ''}"></div>`
      ).join('')}
        </div>
        <div class="cycle-record-time">진행중</div>
      </div>`;
    }

    container.innerHTML = html;
  }

  // ── Calendar ───────────────────────────
  function renderCalendar() {
    const monthEl = document.getElementById('calendarMonth');
    const daysEl = document.getElementById('calendarDays');
    if (!monthEl || !daysEl) return;

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const today = new Date();

    const monthNames = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
    monthEl.textContent = `${year}년 ${monthNames[month]}`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrev = new Date(year, month, 0).getDate();

    let html = '';

    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
      html += `<div class="calendar-day other-month">${daysInPrev - i}</div>`;
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
      html += `<div class="calendar-day ${isToday ? 'today' : ''}">${d}</div>`;
    }

    // Next month days
    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    for (let i = 1; i <= totalCells - firstDay - daysInMonth; i++) {
      html += `<div class="calendar-day other-month">${i}</div>`;
    }

    daysEl.innerHTML = html;
  }

  // ── Navigation ─────────────────────────
  function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const pageEl = document.getElementById(`page-${page}`);
    const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);

    if (pageEl) pageEl.classList.add('active');
    if (navEl) navEl.classList.add('active');

    // Close mobile sidebar
    document.getElementById('sidebar')?.classList.remove('open');
  }

  // Make navigateTo global for inline onclick
  window.navigateTo = navigateTo;

  // ── Utilities ──────────────────────────
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function formatDate(date) {
    const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 ${days[date.getDay()]}`;
  }

  // ── Modal ──────────────────────────────
  let editingTaskId = null;

  function openModal(taskId) {
    editingTaskId = taskId || null;
    const modal = document.getElementById('taskModal');
    const title = document.getElementById('modalTitle');

    if (taskId) {
      const task = state.tasks.find(t => t.id === taskId);
      if (!task) return;
      title.textContent = '업무 수정';
      document.getElementById('taskName').value = task.name;
      document.getElementById('taskNote').value = task.note || '';
      setTypeSelection(task.type);
      setPrioritySelection(task.priority);
    } else {
      title.textContent = '업무 추가';
      document.getElementById('taskName').value = '';
      document.getElementById('taskNote').value = '';
      setTypeSelection('main');
      setPrioritySelection('medium');
    }

    modal.classList.add('active');
    document.getElementById('taskName').focus();
  }

  function closeModal() {
    document.getElementById('taskModal').classList.remove('active');
    editingTaskId = null;
  }

  function saveModal() {
    const name = document.getElementById('taskName').value.trim();
    if (!name) {
      showToast('오류', '업무 이름을 입력해주세요.', 'error');
      return;
    }

    const type = document.querySelector('.type-btn.active')?.dataset.type || 'main';
    const priority = document.querySelector('.priority-btn.active')?.dataset.priority || 'medium';
    const note = document.getElementById('taskNote').value.trim();

    if (editingTaskId) {
      const task = state.tasks.find(t => t.id === editingTaskId);
      if (task) {
        task.name = name;
        task.type = type;
        task.priority = priority;
        task.note = note;
        saveState();
        renderTasks();
        updateDashboard();
        showToast('업무 수정', `"${name}" 업무가 수정되었습니다.`, type);
      }
    } else {
      addTask(name, type, priority, note);
    }

    closeModal();
  }

  function setTypeSelection(type) {
    document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`.type-btn[data-type="${type}"]`);
    if (btn) btn.classList.add('active');
  }

  function setPrioritySelection(priority) {
    document.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`.priority-btn[data-priority="${priority}"]`);
    if (btn) btn.classList.add('active');
  }

  // ── Settings ───────────────────────────
  function loadSettings() {
    document.getElementById('settingMainTime').value = state.settings.mainTime;
    document.getElementById('settingSubTime').value = state.settings.subTime;
    document.getElementById('settingBreakTime').value = state.settings.breakTime;
    document.getElementById('settingSoundEnabled').checked = state.settings.soundEnabled;
    document.getElementById('settingVibrationEnabled').checked = state.settings.vibrationEnabled;
    document.getElementById('settingVolume').value = state.settings.volume;
    document.getElementById('volumeValue').textContent = `${state.settings.volume}%`;
    document.getElementById('settingUserName').value = state.settings.userName;
    document.getElementById('userName').textContent = state.settings.userName;

    // Sound toggle icon
    updateSoundIcon();
  }

  function updateSoundIcon() {
    const onIcon = document.getElementById('soundOnIcon');
    const offIcon = document.getElementById('soundOffIcon');
    if (onIcon) onIcon.style.display = state.settings.soundEnabled ? 'block' : 'none';
    if (offIcon) offIcon.style.display = state.settings.soundEnabled ? 'none' : 'block';
  }

  // ── Date Header ────────────────────────
  function updateHeaderDate() {
    const el = document.getElementById('headerDate');
    if (el) {
      el.textContent = formatDate(new Date());
    }
  }

  // ── Event Bindings ─────────────────────
  function init() {
    loadState();

    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(item.dataset.page);
      });
    });

    // Mobile menu
    document.getElementById('menuToggle')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.toggle('open');
    });

    // Timer controls - Dashboard
    document.getElementById('dashBtnStart')?.addEventListener('click', startTimer);
    document.getElementById('dashBtnPause')?.addEventListener('click', pauseTimer);
    document.getElementById('dashBtnReset')?.addEventListener('click', resetTimer);

    // Timer controls - Timer page
    document.getElementById('btnTimerStart')?.addEventListener('click', startTimer);
    document.getElementById('btnTimerPause')?.addEventListener('click', pauseTimer);
    document.getElementById('btnTimerSkip')?.addEventListener('click', skipPhase);
    document.getElementById('btnTimerReset')?.addEventListener('click', resetTimer);

    // Task selector
    document.getElementById('timerTaskSelect')?.addEventListener('change', (e) => {
      state.timer.currentTaskId = e.target.value || null;
      updateCurrentTaskDisplay();
    });

    // Task modal
    document.getElementById('btnAddTask')?.addEventListener('click', () => openModal());
    document.getElementById('modalClose')?.addEventListener('click', closeModal);
    document.getElementById('modalCancel')?.addEventListener('click', closeModal);
    document.getElementById('modalSave')?.addEventListener('click', saveModal);

    // Modal keyboard
    document.getElementById('taskModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'taskModal') closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
      if (e.key === 'Enter' && document.getElementById('taskModal').classList.contains('active')) {
        saveModal();
      }
    });

    // Type & Priority buttons
    document.querySelectorAll('.type-btn').forEach(btn => {
      btn.addEventListener('click', () => setTypeSelection(btn.dataset.type));
    });

    document.querySelectorAll('.priority-btn').forEach(btn => {
      btn.addEventListener('click', () => setPrioritySelection(btn.dataset.priority));
    });

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderTasks();
      });
    });

    // Task list click delegation
    document.addEventListener('click', (e) => {
      const checkbox = e.target.closest('.task-checkbox, .dash-task-check');
      if (checkbox) {
        const id = checkbox.dataset.id;
        if (id) toggleTask(id);
        return;
      }

      const deleteBtn = e.target.closest('.task-delete-btn');
      if (deleteBtn) {
        const id = deleteBtn.dataset.id;
        if (id) deleteTask(id);
        return;
      }
    });

    // Calendar navigation
    document.getElementById('calPrev')?.addEventListener('click', () => {
      calendarDate.setMonth(calendarDate.getMonth() - 1);
      renderCalendar();
    });

    document.getElementById('calNext')?.addEventListener('click', () => {
      calendarDate.setMonth(calendarDate.getMonth() + 1);
      renderCalendar();
    });

    // Sound toggle
    document.getElementById('soundToggle')?.addEventListener('click', () => {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      updateSoundIcon();
      document.getElementById('settingSoundEnabled').checked = state.settings.soundEnabled;
      saveState();
    });

    // Settings
    document.getElementById('settingMainTime')?.addEventListener('change', (e) => {
      state.settings.mainTime = parseInt(e.target.value) || 40;
      saveState();
      if (state.timer.phase === 'idle') updateTimerUI();
    });

    document.getElementById('settingSubTime')?.addEventListener('change', (e) => {
      state.settings.subTime = parseInt(e.target.value) || 10;
      saveState();
    });

    document.getElementById('settingBreakTime')?.addEventListener('change', (e) => {
      state.settings.breakTime = parseInt(e.target.value) || 10;
      saveState();
    });

    document.getElementById('settingSoundEnabled')?.addEventListener('change', (e) => {
      state.settings.soundEnabled = e.target.checked;
      updateSoundIcon();
      saveState();
    });

    document.getElementById('settingVibrationEnabled')?.addEventListener('change', (e) => {
      state.settings.vibrationEnabled = e.target.checked;
      saveState();
    });

    document.getElementById('settingVolume')?.addEventListener('input', (e) => {
      state.settings.volume = parseInt(e.target.value);
      document.getElementById('volumeValue').textContent = `${state.settings.volume}%`;
      saveState();
    });

    document.getElementById('settingUserName')?.addEventListener('change', (e) => {
      state.settings.userName = e.target.value.trim() || 'User';
      document.getElementById('userName').textContent = state.settings.userName;
      saveState();
    });

    document.getElementById('btnClearData')?.addEventListener('click', () => {
      if (confirm('정말로 모든 데이터를 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.')) {
        localStorage.removeItem('workflow_data');
        location.reload();
      }
    });

    // Initial render
    loadSettings();
    updateHeaderDate();
    renderCalendar();
    renderTasks();
    renderTimeline();
    renderActivities();
    updateDashboard();
    updateTimerUI();
    updateTimerButtons();
    updatePhaseIndicators();

    // Update header date every minute
    setInterval(updateHeaderDate, 60000);
  }

  // ── Start ──────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
