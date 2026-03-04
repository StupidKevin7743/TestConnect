const elements = {
  currentPrice: document.getElementById('currentPrice'),
  change24h: document.getElementById('change24h'),
  sessionHigh: document.getElementById('sessionHigh'),
  sessionLow: document.getElementById('sessionLow'),
  sampleCount: document.getElementById('sampleCount'),
  lastUpdate: document.getElementById('lastUpdate'),
  connectionDot: document.getElementById('connectionDot'),
  connectionLabel: document.getElementById('connectionLabel'),
  chart: document.getElementById('chart'),
  rangeButtons: Array.from(document.querySelectorAll('.range-btn')),
};

const formatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

let windowSeconds = 300;
let samples = [];
let socket;

const drawChart = () => {
  const ctx = elements.chart.getContext('2d');
  const { width, height } = elements.chart;
  ctx.clearRect(0, 0, width, height);

  const cutoff = Date.now() - windowSeconds * 1000;
  const inWindow = samples.filter((item) => item.time >= cutoff);

  elements.sampleCount.textContent = String(inWindow.length);

  if (inWindow.length < 2) {
    ctx.fillStyle = 'rgba(159,176,232,0.8)';
    ctx.font = '16px sans-serif';
    ctx.fillText('Waiting for more ticks…', 24, 40);
    return;
  }

  const prices = inWindow.map((item) => item.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const pad = (max - min || 1) * 0.1;
  const floor = min - pad;
  const ceil = max + pad;

  ctx.strokeStyle = 'rgba(101,164,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i += 1) {
    const y = (height / 5) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const firstTime = inWindow[0].time;
  const lastTime = inWindow[inWindow.length - 1].time;

  ctx.beginPath();
  inWindow.forEach((item, i) => {
    const x = ((item.time - firstTime) / (lastTime - firstTime || 1)) * (width - 24) + 12;
    const y = height - ((item.price - floor) / (ceil - floor)) * (height - 24) - 12;

    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });

  const latest = inWindow[inWindow.length - 1];
  const earliest = inWindow[0];

  ctx.strokeStyle = latest.price >= earliest.price ? '#2bd67b' : '#ff5f6d';
  ctx.lineWidth = 3;
  ctx.stroke();
};

const setConnectionState = (state) => {
  const config = {
    connecting: { label: 'Connecting…', color: '#ffb347' },
    open: { label: 'Live', color: '#2bd67b' },
    closed: { label: 'Reconnecting…', color: '#ff5f6d' },
  }[state];

  elements.connectionLabel.textContent = config.label;
  elements.connectionDot.style.background = config.color;
  elements.connectionDot.style.color = config.color;
};

const updateTiles = (tick) => {
  const now = new Date();
  elements.currentPrice.textContent = formatter.format(tick.price);
  elements.lastUpdate.textContent = now.toLocaleTimeString();

  const allPrices = samples.map((item) => item.price);
  const sessionHigh = Math.max(...allPrices);
  const sessionLow = Math.min(...allPrices);

  elements.sessionHigh.textContent = formatter.format(sessionHigh);
  elements.sessionLow.textContent = formatter.format(sessionLow);

  const change = tick.open24h ? ((tick.price - tick.open24h) / tick.open24h) * 100 : 0;
  elements.change24h.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
  elements.change24h.classList.toggle('up', change >= 0);
  elements.change24h.classList.toggle('down', change < 0);
};

const connect = () => {
  setConnectionState('connecting');
  socket = new WebSocket('wss://ws-feed.exchange.coinbase.com');

  socket.addEventListener('open', () => {
    setConnectionState('open');
    socket.send(
      JSON.stringify({
        type: 'subscribe',
        channels: [{ name: 'ticker', product_ids: ['BTC-USD'] }],
      }),
    );
  });

  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.type !== 'ticker' || !data.price) return;

    const price = Number(data.price);
    const open24h = Number(data.open_24h);

    if (Number.isNaN(price)) return;

    samples.push({ time: Date.now(), price });
    if (samples.length > 7200) samples = samples.slice(-7200);

    updateTiles({ price, open24h });
    drawChart();
  });

  socket.addEventListener('close', () => {
    setConnectionState('closed');
    setTimeout(connect, 2000);
  });

  socket.addEventListener('error', () => {
    socket.close();
  });
};

elements.rangeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    windowSeconds = Number(btn.dataset.window);
    elements.rangeButtons.forEach((node) => node.classList.remove('active'));
    btn.classList.add('active');
    drawChart();
  });
});

window.addEventListener('resize', drawChart);

connect();
