
let appliances = JSON.parse(localStorage.getItem('solar_calc_apps') || '[]');
window.latestCalcSummary = null;

if (appliances.length === 0) {
  loadSampleHome(false);
} else {
  renderList();
  recalculate();
}

function saveState() {
  localStorage.setItem('solar_calc_apps', JSON.stringify(appliances));
}

function formatNaira(amount) {
  return '₦' + Math.round(amount).toLocaleString('en-NG');
}

function addPreset(name, watts, qty, hours) {
  const existing = appliances.find(a => a.name === name && a.watts === watts && a.hours === hours);
  if (existing) {
    existing.qty += qty;
  } else {
    appliances.push({ id: Date.now() + Math.random(), name, watts, qty, hours });
  }
  saveState();
  renderList();
  recalculate();
}

function addCustom() {
  const name = document.getElementById('appName').value.trim() || 'Custom Appliance';
  const watts = parseFloat(document.getElementById('appWatts').value);
  const qty = parseInt(document.getElementById('appQty').value, 10) || 1;
  const hours = parseFloat(document.getElementById('appHours').value) || 1;

  if (!watts || watts <= 0) {
    alert('Please enter a valid wattage.');
    return;
  }
  appliances.push({ id: Date.now() + Math.random(), name, watts, qty, hours });
  document.getElementById('appName').value = '';
  document.getElementById('appWatts').value = '';
  saveState();
  renderList();
  recalculate();
}

function changeQty(id, delta) {
  const item = appliances.find(a => a.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    appliances = appliances.filter(a => a.id !== id);
  }
  saveState();
  renderList();
  recalculate();
}

function removeItem(id) {
  appliances = appliances.filter(a => a.id !== id);
  saveState();
  renderList();
  recalculate();
}

function clearAll() {
  appliances = [];
  saveState();
  renderList();
  recalculate();
}

function loadSampleHome(save = true) {
  appliances = [
    { id: 1, name: 'LED Bulbs', watts: 10, qty: 6, hours: 6 },
    { id: 2, name: 'Standing Fan', watts: 65, qty: 2, hours: 8 },
    { id: 3, name: 'Wi-Fi Router', watts: 15, qty: 1, hours: 14 },
    { id: 4, name: 'Smart TV', watts: 110, qty: 1, hours: 5 },
    { id: 5, name: 'Laptop', watts: 65, qty: 1, hours: 6 }
  ];
  if (save) saveState();
  renderList();
  recalculate();
}

function renderList() {
  const listEl = document.getElementById('applianceList');
  document.getElementById('itemCount').textContent = appliances.length + (appliances.length === 1 ? ' item' : ' items');

  if (appliances.length === 0) {
    listEl.innerHTML = '<div style="text-align:center;color:var(--muted);font-size:0.85rem;padding:12px;">No appliances added yet. Tap a preset above.</div>';
    return;
  }

  listEl.innerHTML = appliances.map(item => {
    const totalW = item.watts * item.qty;
    const dailyWh = totalW * item.hours;
    return `
      <div class="app-item">
        <div class="app-info">
          <div class="app-name">${item.name} (${item.watts}W × ${item.qty})</div>
          <div class="app-meta">${totalW}W active • ${item.hours} hrs/day = <strong>${dailyWh.toLocaleString()} Wh</strong></div>
        </div>
        <div class="app-controls">
          <button class="qty-btn" onclick="changeQty(${item.id}, -1)">-</button>
          <span style="font-size:0.85rem;font-weight:700;min-width:16px;text-align:center;">${item.qty}</span>
          <button class="qty-btn" onclick="changeQty(${item.id}, 1)">+</button>
          <button class="del-btn" onclick="removeItem(${item.id})">✕</button>
        </div>
      </div>
    `;
  }).join('');
}

function estimateNairaCosts(inverterKva, requiredBatteryKwh, dod, voltage, panels450) {
  const kvaNum = parseFloat(inverterKva);

  let invLabel = '';
  let invLow = 0;
  let invHigh = 0;

  if (kvaNum <= 1.5) {
    invLabel = '1.5kVA Hybrid Inverter (12V/24V)';
    invLow = 185000;
    invHigh = 260000;
  } else if (kvaNum <= 2.5) {
    invLabel = '2.5kVA Hybrid Inverter (24V)';
    invLow = 280000;
    invHigh = 380000;
  } else if (kvaNum <= 3.5) {
    invLabel = '3.5kVA Hybrid Inverter (24V)';
    invLow = 400000;
    invHigh = 600000;
  } else if (kvaNum <= 5.5) {
    invLabel = '5kVA–5.5kVA Hybrid Inverter (48V)';
    invLow = 495000;
    invHigh = 720000;
  } else {
    const units = Math.ceil(kvaNum / 5);
    invLabel = `${Math.ceil(kvaNum)}kVA Hybrid Inverter Setup (${units} × 5kVA)`;
    invLow = units * 500000;
    invHigh = units * 750000;
  }

  let batLabel = '';
  let batLow = 0;
  let batHigh = 0;

  if (dod >= 0.75) {
    const roundedKwh = Math.max(1.5, Math.ceil(requiredBatteryKwh * 2) / 2);
    batLabel = `Lithium LiFePO4 Bank (~${roundedKwh.toFixed(1)} kWh)`;
    batLow = roundedKwh * 190000;
    batHigh = roundedKwh * 250000;
  } else {
    const seriesCount = voltage / 12;
    const rawUnits = Math.max(1, Math.ceil(requiredBatteryKwh / 2.64));
    const alignedUnits = Math.ceil(rawUnits / seriesCount) * seriesCount;
    batLabel = `${alignedUnits} × 220Ah 12V Tubular Batteries (${(alignedUnits * 2.64).toFixed(1)} kWh)`;
    batLow = alignedUnits * 240000;
    batHigh = alignedUnits * 300000;
  }

  const panelCount = Math.max(1, panels450);
  const panelLabel = `${panelCount} × 450W Monocrystalline Solar Panels`;
  const panelLow = panelCount * 85500;
  const panelHigh = panelCount * 117000;

  const hardwareLow = invLow + batLow + panelLow;
  const hardwareHigh = invHigh + batHigh + panelHigh;
  const installLow = Math.max(60000, hardwareLow * 0.14);
  const installHigh = Math.max(100000, hardwareHigh * 0.20);

  return {
    invLabel, invLow, invHigh,
    batLabel, batLow, batHigh,
    panelLabel, panelLow, panelHigh,
    installLow, installHigh,
    totalLow: hardwareLow + installLow,
    totalHigh: hardwareHigh + installHigh
  };
}

function recalculate() {
  const totalWatts = appliances.reduce((sum, a) => sum + (a.watts * a.qty), 0);
  const dailyWh = appliances.reduce((sum, a) => sum + (a.watts * a.qty * a.hours), 0);

  const dod = parseFloat(document.getElementById('batteryType').value);
  const voltage = parseFloat(document.getElementById('sysVoltage').value);
  const sunHours = parseFloat(document.getElementById('sunHours').value) || 4.5;
  const safety = parseFloat(document.getElementById('safetyMargin').value);

  const inverterWatts = Math.ceil(totalWatts * safety);
  const inverterKva = (inverterWatts / 1000 / 0.8).toFixed(1);

  const invEfficiency = 0.90;
  const requiredBatteryWh = dailyWh / (dod * invEfficiency);
  const requiredBatteryKwh = requiredBatteryWh / 1000;
  const requiredBatteryAh = Math.ceil(requiredBatteryWh / voltage);

  const solarEfficiency = 0.80;
  const requiredSolarWatts = Math.ceil(dailyWh / (sunHours * solarEfficiency));
  const panels450 = Math.ceil(requiredSolarWatts / 450);

  document.getElementById('totalWatts').textContent = totalWatts.toLocaleString() + ' W';
  document.getElementById('dailyWh').textContent = dailyWh.toLocaleString() + ' Wh / day';
  document.getElementById('recInverter').textContent = inverterWatts.toLocaleString() + ' W';
  document.getElementById('recKva').textContent = `~${inverterKva} kVA inverter rating`;
  document.getElementById('recBatteryKwh').textContent = requiredBatteryKwh.toFixed(2) + ' kWh';
  document.getElementById('recBatteryAh').textContent = `${requiredBatteryAh.toLocaleString()} Ah @ ${voltage}V`;
  document.getElementById('recSolar').textContent = requiredSolarWatts.toLocaleString() + ' W';
  document.getElementById('panelBreakdown').textContent = `${panels450} × 450W solar panels`;

  const recBox = document.getElementById('recommendationText');
  const costBox = document.getElementById('costBreakdown');

  if (totalWatts === 0) {
    window.latestCalcSummary = null;
    recBox.innerHTML = '<strong>System Architecture Guidance</strong>Add appliances above to see whether a portable solar generator or fixed inverter + battery setup fits best.';
    costBox.innerHTML = '<div class="cost-empty">Add appliances above to view estimated component & installation costs in Naira.</div>';
    return;
  }

  let architecture = '';
  if (inverterWatts <= 1200 && requiredBatteryKwh <= 2.2) {
    architecture = `Portable Solar Generator (~${Math.max(1000, Math.ceil(inverterWatts/100)*100)}W / ${Math.max(1, requiredBatteryKwh).toFixed(1)}kWh) or 1.5kVA 12V inverter`;
    recBox.innerHTML = `<strong>Best Fit: Portable Solar Generator (~${Math.max(1000, Math.ceil(inverterWatts/100)*100)}W / ${Math.max(1, requiredBatteryKwh).toFixed(1)}kWh)</strong>Your load is light enough for an all-in-one LiFePO4 portable power station (no wall wiring needed), or a compact 1.5kVA 12V inverter setup.`;
  } else if (inverterWatts <= 3000) {
    architecture = `Fixed Hybrid Inverter (${Math.max(2.5, Math.ceil(parseFloat(inverterKva)))}kVA / 24V) + ${requiredBatteryKwh.toFixed(1)}kWh Battery Bank`;
    recBox.innerHTML = `<strong>Best Fit: Fixed Hybrid Inverter (${Math.max(2.5, Math.ceil(parseFloat(inverterKva)))}kVA / 24V) + Battery Bank</strong>A fixed wall-mounted hybrid inverter with a ${requiredBatteryKwh.toFixed(1)}kWh battery bank is more cost-effective and handles appliance surges better than portable stations at this size.`;
  } else {
    architecture = `Heavy-Duty 48V Inverter (${Math.max(5, Math.ceil(parseFloat(inverterKva)))}kVA+) + ${requiredBatteryKwh.toFixed(1)}kWh Lithium Bank`;
    recBox.innerHTML = `<strong>Best Fit: Heavy-Duty 48V Inverter (${Math.max(5, Math.ceil(parseFloat(inverterKva)))}kVA+) + Lithium Bank</strong>High continuous load detected. Use a 48V hybrid inverter with a ${requiredBatteryKwh.toFixed(1)}kWh LiFePO4 battery bank and at least ${panels450} × 450W panels.`;
  }

  const c = estimateNairaCosts(inverterKva, requiredBatteryKwh, dod, voltage, panels450);

  window.latestCalcSummary = {
    appliances: appliances.map(a => `${a.qty}x ${a.name} (${a.watts}W, ${a.hours}h/day)`),
    totalWatts,
    dailyWh,
    inverterWatts,
    inverterKva,
    requiredBatteryKwh: requiredBatteryKwh.toFixed(2),
    requiredBatteryAh,
    voltage,
    chemistry: dod >= 0.75 ? 'Lithium LiFePO4' : 'Tubular / Lead-Acid',
    requiredSolarWatts,
    panels450,
    architecture,
    totalLow: formatNaira(c.totalLow),
    totalHigh: formatNaira(c.totalHigh)
  };

  costBox.innerHTML = `
    <div class="cost-row">
      <div>
        <div class="cost-item-title">${c.invLabel}</div>
        <div class="cost-item-sub">Pure sine wave with built-in MPPT solar charge controller</div>
      </div>
      <div class="cost-amt">${formatNaira(c.invLow)} – ${formatNaira(c.invHigh)}</div>
    </div>
    <div class="cost-row">
      <div>
        <div class="cost-item-title">${c.batLabel}</div>
        <div class="cost-item-sub">${dod >= 0.75 ? 'Long-life 6,000-cycle LiFePO4 storage' : 'Deep-cycle wet tubular bank (requires periodic distilled water)'}</div>
      </div>
      <div class="cost-amt">${formatNaira(c.batLow)} – ${formatNaira(c.batHigh)}</div>
    </div>
    <div class="cost-row">
      <div>
        <div class="cost-item-title">${c.panelLabel}</div>
        <div class="cost-item-sub">Tier-1 monocrystalline panels (~₦190–₦260/W)</div>
      </div>
      <div class="cost-amt">${formatNaira(c.panelLow)} – ${formatNaira(c.panelHigh)}</div>
    </div>
    <div class="cost-row">
      <div>
        <div class="cost-item-title">Installation, Racks & Protection</div>
        <div class="cost-item-sub">Roof mounting rails, DC/AC breakers, surge arrestors & workmanship</div>
      </div>
      <div class="cost-amt">${formatNaira(c.installLow)} – ${formatNaira(c.installHigh)}</div>
    </div>
    <div class="cost-total">
      <div class="cost-total-label">Estimated Turnkey Total</div>
      <div class="cost-total-val">${formatNaira(c.totalLow)} – ${formatNaira(c.totalHigh)}</div>
    </div>
    <div class="cost-note">* Estimates reflect typical 2026 Nigerian retail and Lagos/urban installation rates. Actual quotes vary by brand tier (e.g., Felicity, Cworth, itel, Growatt, Deye) and roof wiring distance.</div>
  `;
}
