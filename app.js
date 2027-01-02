const icons = {
  train: 'M5 15V6Q5 3 9 3H15Q19 3 19 6V15Q19 18 16 18H8Q5 18 5 15ZM5 11H19M8 18L5 21M16 18L19 21M9 14.5h.1M15 14.5h.1M10 6h4',
  alarm: 'M5 17v-5a7 7 0 0 1 14 0v5M3 17h18v4H3zM12 1v1M2 5l2 2M22 5l-2 2M9 12q0-3 3-3',
  scan: 'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M6 12h12',
  arrow: 'M12 20V4M5 11l7-7 7 7',
  open: 'M12 4v16M8 8l-4 4 4 4m8-8 4 4-4 4',
  close: 'M12 4v16M4 8l4 4-4 4m16-8-4 4 4 4',
  fault: 'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 10v4m0 3v.1',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  pass: 'M15 4a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0ZM5 12l2-3 5-2 4 5h4M12 7l-2 7 5 3v5M10 14l-2 5-4 2'
};
const names = ['未知', '全关', '开门中', '全开', '关门中', '故障'];

function createPanel(template, parent, type, title) {
  const panel = document.querySelector(template).content.firstElementChild.cloneNode(true);
  panel.classList.add(type);
  panel.querySelector('h2').textContent = title;
  document.querySelector(parent).append(panel);
  return panel;
}

// 以通道中心为原点，出站通道沿水平方向的中轴翻转。
function drawLane(type, title, x, direction) {
  const lanes = document.querySelector('#lanes');
  lanes.insertAdjacentHTML('beforeend', `
    <g class="lane ${type}" transform="translate(${x} 150)">
      <g transform="scale(1 ${direction})">
        <path d="M-112 -106 A106 106 0 0 1 -6 0 M112 -106 A106 106 0 0 0 6 0"
          fill="none" stroke="#afc0d6" stroke-dasharray="5 5"/>
        <path d="M0 -42V38" stroke="#b5c4d8" stroke-dasharray="5 5"/>
        <path d="M-16 -70l16-13 16 13M-16 -56l16-13 16 13"
          fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/>
        <g fill="currentColor">
          <rect x="-128" y="-80" width="5" height="60" rx="2"/>
          <rect x="123" y="-80" width="5" height="60" rx="2"/>
          <path d="M-152 104l9-10 9 10h-6v6h-6v-6Z"/>
        </g>
        <path d="M-149 -107l12 12m0-12-12 12" stroke="#ff636b" stroke-width="3"/>
        ${[1, -1].map(side => `
          <g transform="scale(${side} 1) translate(-112 0)">
            <g class="wing">
              <rect y="-9" width="107" height="18" rx="5"/>
              <path d="M9 -5h89" stroke="#fff" stroke-opacity=".65" stroke-width="3"/>
            </g>
            <circle r="10" fill="#42536a" stroke="#f4f8fc" stroke-width="2"/>
            <circle r="4" fill="#bfcbda"/>
          </g>`).join('')}
      </g>
      <text text-anchor="middle" y="${direction * 78 + 6}">${title}</text>
      <path class="cross" d="M-21 -21L21 21M-21 21L21 -21" stroke="#e33544" stroke-width="10" stroke-linecap="round"/>
      <g class="person" fill="#2463eb" stroke="white" stroke-width="3">
        <circle r="21"/>
        <circle r="5" cy="-6" fill="white"/>
        <path d="M-10 11q0-16 20 0Z" fill="white"/>
      </g>
    </g>`);
  return lanes.lastElementChild;
}

function createLane(type, title, x, direction) {
  const lane = drawLane(type, title, x, direction);
  const summary = createPanel('#summary', '#status', type, title + '通道');
  const control = createPanel('#controller', '#controls', type, title + '控制');
  const [open, close, fault, reset, pass] = control.querySelectorAll('button');
  const sensor = control.querySelector('input');
  const gate = new Gate(render);

  function render() {
    const state = gate.state;
    lane.dataset.state = state;
    lane.classList.toggle('occupied', gate.occupied);
    summary.dataset.state = state;
    summary.querySelector('.state').textContent = names[state] + ' · ' + state;
    summary.querySelector('strong').textContent = gate.count;
    open.disabled = !gate.canOpen;
    close.disabled = !gate.canClose;
    fault.disabled = !gate.canFault;
    sensor.disabled = state === State.FAULT;
    reset.disabled = gate.evacuating || state === State.UNKNOWN;
    pass.disabled = state !== State.OPEN;

    let notice = '';
    if (gate.evacuating) notice = '疏散中，门翼已锁定全开';
    else if (state === State.FAULT) notice = '闸机故障，请复位';
    else if (state === State.UNKNOWN) notice = '正在自检…';
    else if (gate.protectedOpen) notice = '防夹已触发，门翼重新打开，请等待人员离开';
    else if (gate.occupied) notice = '通道有人，暂时无法关门';
    control.querySelector('.notice').textContent = notice;
  }

  open.onclick = () => gate.open();
  close.onclick = () => gate.close();
  fault.onclick = () => gate.fault();
  reset.onclick = () => gate.reset();
  pass.onclick = () => gate.pass();
  sensor.onchange = () => {
    const reversing = sensor.checked && gate.state === State.CLOSING;
    gate.setOccupied(sensor.checked);
    if (!reversing) return;

    // CSS 会缩短反向过渡，按门翼实际到位时间结束防夹动作。
    const [motion] = lane.querySelector('.wing').getAnimations();
    if (motion) {
      motion.addEventListener('finish', () => gate.finishOpening(), { once: true });
    } else {
      gate.finishOpening();
    }
  };
  render();
  return gate;
}

const gates = [createLane('entry', '进站', 247, 1), createLane('exit', '出站', 533, -1)];
const evacuate = document.querySelector('#evacuate');
evacuate.onclick = () => {
  const active = !gates[0].evacuating;
  gates.forEach(gate => gate.setEvacuation(active));
  evacuate.setAttribute('aria-pressed', String(active));
  evacuate.querySelector('span').textContent = active ? '退出疏散' : '疏散模式';
  document.querySelector('.system').textContent = active ? '疏散中' : '系统在线';
  document.body.classList.toggle('evacuating', active);
};

document.querySelectorAll('[data-icon]').forEach(element => {
  element.insertAdjacentHTML('afterbegin', `
    <svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path d="${icons[element.dataset.icon]}"/>
    </svg>`);
});

function updateClock() {
  document.querySelector('time').textContent = new Date().toLocaleTimeString('zh-CN', { hour12: false });
}
updateClock();
setInterval(updateClock, 1000);
