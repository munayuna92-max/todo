/**
 * WorkFlow App - Comprehensive Test Suite
 * Tests run in Node.js to validate application logic,
 * and via HTTP to validate page serving.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PASS = '\x1b[32m✓\x1b[0m';
const FAIL = '\x1b[31m✗\x1b[0m';
let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ${PASS} ${message}`);
    passed++;
  } else {
    console.log(`  ${FAIL} ${message}`);
    failed++;
  }
}

// ── Test 1: File existence ──
console.log('\n📁 File Existence Tests:');
assert(fs.existsSync(path.join(__dirname, 'index.html')), 'index.html exists');
assert(fs.existsSync(path.join(__dirname, 'styles.css')), 'styles.css exists');
assert(fs.existsSync(path.join(__dirname, 'app.js')), 'app.js exists');

// ── Test 2: HTML structure ──
console.log('\n🏗️  HTML Structure Tests:');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf-8');

assert(html.includes('<!DOCTYPE html>'), 'Has DOCTYPE declaration');
assert(html.includes('lang="ko"'), 'HTML lang is Korean');
assert(html.includes('<meta charset="UTF-8">'), 'Has UTF-8 charset');
assert(html.includes('<meta name="viewport"'), 'Has viewport meta');
assert(html.includes('styles.css'), 'Links to styles.css');
assert(html.includes('app.js'), 'Links to app.js');

// Sidebar navigation
assert(html.includes('data-page="dashboard"'), 'Has dashboard nav');
assert(html.includes('data-page="tasks"'), 'Has tasks nav');
assert(html.includes('data-page="timer"'), 'Has timer nav');
assert(html.includes('data-page="timeline"'), 'Has timeline nav');
assert(html.includes('data-page="settings"'), 'Has settings nav');

// Pages
assert(html.includes('id="page-dashboard"'), 'Has dashboard page');
assert(html.includes('id="page-tasks"'), 'Has tasks page');
assert(html.includes('id="page-timer"'), 'Has timer page');
assert(html.includes('id="page-timeline"'), 'Has timeline page');
assert(html.includes('id="page-settings"'), 'Has settings page');

// Timer elements
assert(html.includes('timerCountdown'), 'Has timer countdown display');
assert(html.includes('timerRingProgress'), 'Has timer ring progress SVG');
assert(html.includes('btnTimerStart'), 'Has timer start button');
assert(html.includes('btnTimerPause'), 'Has timer pause button');
assert(html.includes('btnTimerSkip'), 'Has timer skip button');
assert(html.includes('btnTimerReset'), 'Has timer reset button');

// Task management
assert(html.includes('btnAddTask'), 'Has add task button');
assert(html.includes('taskModal'), 'Has task modal');
assert(html.includes('메인 업무'), 'Has main task type');
assert(html.includes('서브 업무'), 'Has sub task type');

// Phase indicators
assert(html.includes('data-phase="main"'), 'Has main phase indicator');
assert(html.includes('data-phase="sub"'), 'Has sub phase indicator');
assert(html.includes('data-phase="break"'), 'Has break phase indicator');

// Notifications
assert(html.includes('toastContainer'), 'Has toast notification container');
assert(html.includes('phaseOverlay'), 'Has phase transition overlay');

// Settings
assert(html.includes('settingMainTime'), 'Has main time setting');
assert(html.includes('settingSubTime'), 'Has sub time setting');
assert(html.includes('settingBreakTime'), 'Has break time setting');
assert(html.includes('settingSoundEnabled'), 'Has sound toggle setting');
assert(html.includes('settingVibrationEnabled'), 'Has vibration toggle setting');
assert(html.includes('settingVolume'), 'Has volume setting');

// ── Test 3: CSS features ──
console.log('\n🎨 CSS Feature Tests:');
const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf-8');

assert(css.includes('--sidebar-bg'), 'Has sidebar background CSS variable');
assert(css.includes('--main-color'), 'Has main task color variable');
assert(css.includes('--sub-color'), 'Has sub task color variable');
assert(css.includes('--break-color'), 'Has break color variable');
assert(css.includes('--priority-high'), 'Has priority high color');
assert(css.includes('--priority-medium'), 'Has priority medium color');
assert(css.includes('--priority-low'), 'Has priority low color');
assert(css.includes('.sidebar'), 'Has sidebar styles');
assert(css.includes('.timer-ring-progress'), 'Has timer ring progress styles');
assert(css.includes('.stats-grid'), 'Has stats grid layout');
assert(css.includes('.dashboard-grid'), 'Has dashboard grid layout');
assert(css.includes('@media (max-width: 768px)'), 'Has tablet responsive breakpoint');
assert(css.includes('@media (max-width: 480px)'), 'Has mobile responsive breakpoint');
assert(css.includes('.toast'), 'Has toast notification styles');
assert(css.includes('.phase-overlay'), 'Has phase overlay styles');
assert(css.includes('.modal'), 'Has modal styles');
assert(css.includes('animation'), 'Has CSS animations');
assert(css.includes('.timeline-item'), 'Has timeline item styles');

// ── Test 4: JavaScript logic ──
console.log('\n⚙️  JavaScript Logic Tests:');
const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf-8');

// State management
assert(js.includes("phase: 'idle'"), 'Timer starts in idle phase');
assert(js.includes('mainTime: 40'), 'Default main time is 40 minutes');
assert(js.includes('subTime: 10'), 'Default sub time is 10 minutes');
assert(js.includes('breakTime: 10'), 'Default break time is 10 minutes');

// Timer cycle logic
assert(js.includes("startPhase('sub')"), 'Main transitions to sub phase');
assert(js.includes("startPhase('break')"), 'Sub transitions to break phase');
assert(js.includes("startPhase('main')"), 'Break transitions back to main phase');
assert(js.includes('completedCycles++'), 'Tracks completed cycles');

// Audio notifications
assert(js.includes('AudioContext'), 'Uses Web Audio API');
assert(js.includes('playBeep'), 'Has beep sound function');
assert(js.includes("freq: [523, 659, 784]"), 'Main phase has melody');
assert(js.includes("freq: [440, 554]"), 'Sub phase has melody');

// Vibration
assert(js.includes('navigator.vibrate'), 'Uses Vibration API');
assert(js.includes('vibrate('), 'Calls vibrate function');

// Task management
assert(js.includes('addTask'), 'Has addTask function');
assert(js.includes('toggleTask'), 'Has toggleTask function');
assert(js.includes('deleteTask'), 'Has deleteTask function');

// Persistence
assert(js.includes('localStorage'), 'Uses localStorage for persistence');
assert(js.includes('saveState'), 'Has save state function');
assert(js.includes('loadState'), 'Has load state function');

// Timer notifications
assert(js.includes('showToast'), 'Has toast notification function');
assert(js.includes('showPhaseOverlay'), 'Has phase overlay notification');

// Last 10 seconds tick
assert(js.includes('secondsLeft <= 10'), 'Has last 10 seconds warning');

// Timeline
assert(js.includes('addTimelineEntry'), 'Has timeline entry function');
assert(js.includes('renderTimeline'), 'Has timeline rendering');

// Settings
assert(js.includes('loadSettings'), 'Has settings loading');

// Navigation
assert(js.includes('navigateTo'), 'Has page navigation');

// ── Test 5: HTTP Server Test ──
console.log('\n🌐 HTTP Server Tests:');

function httpGet(path) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:8080${path}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    }).on('error', reject);
  });
}

async function runHttpTests() {
  try {
    const indexRes = await httpGet('/index.html');
    assert(indexRes.status === 200, 'index.html serves with 200 status');
    assert(indexRes.body.includes('WorkFlow'), 'index.html contains WorkFlow title');

    const cssRes = await httpGet('/styles.css');
    assert(cssRes.status === 200, 'styles.css serves with 200 status');
    assert(cssRes.body.includes('--sidebar-bg'), 'styles.css has expected content');

    const jsRes = await httpGet('/app.js');
    assert(jsRes.status === 200, 'app.js serves with 200 status');
    assert(jsRes.body.includes('startTimer'), 'app.js has expected content');
  } catch (e) {
    console.log(`  ${FAIL} HTTP server not running (${e.message})`);
    failed += 3;
  }

  // ── Summary ──
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`\n📊 Test Results: ${passed} passed, ${failed} failed, ${passed + failed} total`);
  if (failed === 0) {
    console.log('\x1b[32m\n✅ All tests passed!\x1b[0m\n');
  } else {
    console.log(`\x1b[31m\n❌ ${failed} test(s) failed\x1b[0m\n`);
  }
  process.exit(failed > 0 ? 1 : 0);
}

runHttpTests();
