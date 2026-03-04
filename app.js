const priceDisplay = document.getElementById('priceDisplay');
const changeDisplay = document.getElementById('changeDisplay');
const highDisplay = document.getElementById('highDisplay');
const lowDisplay = document.getElementById('lowDisplay');
const timestampDisplay = document.getElementById('timestampDisplay');
const connectionStatus = document.getElementById('connectionStatus');
const tickList = document.getElementById('tickList');

const formatUSD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

const maxTicks = 8;
let lastPrice = null;

function updateConnection(text, className) {
  connectionStatus.textContent = text;
  connectionStatus.className = `connection ${className}`;
}

function addTick(price, time) {
  const li = document.createElement('li');
  const priceNode = document.createElement('span');
  const timeNode = document.createElement('span');

  priceNode.textContent = formatUSD.format(price);
  if (lastPrice !== null) {
    priceNode.className = price >= lastPrice ? 'up' : 'down';
  }

  timeNode.className = 'tick-time';
  timeNode.textContent = time.toLocaleTimeString();

  li.append(priceNode, timeNode);
  tickList.prepend(li);

  while (tickList.children.length > maxTicks) {
    tickList.removeChild(tickList.lastChild);
  }
}

function connect() {
  const ws = new WebSocket('wss://stream.binance.com:9443/ws/btcusdt@ticker');

  ws.addEventListener('open', () => {
    updateConnection('Live', 'live');
  });

  ws.addEventListener('message', (event) => {
    const payload = JSON.parse(event.data);
    const currentPrice = Number(payload.c);
    const changePercent = Number(payload.P);
    const high = Number(payload.h);
    const low = Number(payload.l);
    const timestamp = new Date(payload.E);

    priceDisplay.textContent = formatUSD.format(currentPrice);
    changeDisplay.textContent = `${changePercent.toFixed(2)}%`;
    changeDisplay.className = changePercent >= 0 ? 'up' : 'down';

    highDisplay.textContent = formatUSD.format(high);
    lowDisplay.textContent = formatUSD.format(low);
    timestampDisplay.textContent = timestamp.toLocaleTimeString();

    addTick(currentPrice, timestamp);
    lastPrice = currentPrice;
  });

  ws.addEventListener('close', () => {
    updateConnection('Reconnecting…', 'connecting');
    setTimeout(connect, 2000);
  });

  ws.addEventListener('error', () => {
    updateConnection('Connection issue', 'error');
    ws.close();
  });
}

connect();
