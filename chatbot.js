
(function () {
  const STORAGE_KEY = 'solar_gemini_api_key';
  let chatInitialized = false;

  function updateModeLabel() {
    const key = localStorage.getItem(STORAGE_KEY) || '';
    const label = document.getElementById('chatModeLabel');
    if (label) {
      label.textContent = key ? 'Live Gemini AI Connected' : 'Offline Built-in Solar Advisor';
    }
  }

  window.toggleChat = function () {
    const win = document.getElementById('chatWindow');
    const isOpen = win.classList.toggle('open');
    win.setAttribute('aria-hidden', String(!isOpen));

    if (isOpen && !chatInitialized) {
      chatInitialized = true;
      const savedKey = localStorage.getItem(STORAGE_KEY) || '';
      document.getElementById('geminiKey').value = savedKey;
      updateModeLabel();
      appendMessage(
        'bot',
        'Hi! I am your Solar Sizing Assistant. Ask me to explain your current inverter & Naira estimate, compare Lithium vs. Tubular batteries, check if your setup can run a freezer/AC, or type "add 2 standing fans for 6 hours" to update your load list.'
      );
    }
  };

  window.toggleApiSettings = function () {
    document.getElementById('chatSettings').classList.toggle('open');
  };

  window.saveApiKey = function () {
    const val = document.getElementById('geminiKey').value.trim();
    if (val) {
      localStorage.setItem(STORAGE_KEY, val);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    updateModeLabel();
    document.getElementById('chatSettings').classList.remove('open');
    appendMessage('bot', val ? 'API key saved! Live AI mode is now active.' : 'Switched back to Offline Built-in Solar Advisor.');
  };

  window.sendQuickPrompt = function (text) {
    document.getElementById('chatInput').value = text;
    window.handleChatSubmit(new Event('submit'));
  };

  function appendMessage(role, text) {
    const box = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = 'msg ' + role;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function tryParseAddCommand(query) {
    const q = query.toLowerCase();
    if (!q.startsWith('add ')) return null;

    const catalog = [
      { keys: ['led', 'bulb'], name: 'LED Bulb', watts: 10 },
      { keys: ['standing fan', 'fan'], name: 'Standing Fan', watts: 65 },
      { keys: ['ceiling fan'], name: 'Ceiling Fan', watts: 75 },
      { keys: ['laptop'], name: 'Laptop', watts: 65 },
      { keys: ['router', 'wifi', 'wi-fi'], name: 'Wi-Fi Router', watts: 15 },
      { keys: ['tv', 'television'], name: 'Smart TV', watts: 110 },
      { keys: ['fridge', 'refrigerator'], name: 'Inverter Fridge', watts: 150 },
      { keys: ['freezer'], name: 'Deep Freezer (Medium)', watts: 250 },
      { keys: ['1hp ac', '1 hp ac', 'inverter ac', 'ac'], name: '1HP Inverter AC', watts: 900 },
      { keys: ['dispenser'], name: 'Water Dispenser', watts: 500 }
    ];

    const hoursMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)/);
    const hours = hoursMatch ? parseFloat(hoursMatch[1]) : 5;

    let added = [];
    for (const item of catalog) {
      for (const k of item.keys) {
        if (q.includes(k)) {
          const qtyRegex = new RegExp('(\\d+)\\s*' + k.replace('-', '\\-'));
          const qtyMatch = q.match(qtyRegex);
          const qty = qtyMatch ? parseInt(qtyMatch[1], 10) : 1;
          window.addPreset(item.name, item.watts, qty, hours);
          added.push(`${qty}× ${item.name} (${item.watts}W, ${hours} hrs/day)`);
          break;
        }
      }
    }

    if (added.length > 0) {
      const s = window.latestCalcSummary;
      return `Added ${added.join(' and ')} to your load list.\n\nUpdated recommendation: ~${s.inverterKva}kVA inverter, ${s.requiredBatteryKwh}kWh battery bank, and ${s.panels450} × 450W panels (${s.totalLow} – ${s.totalHigh}).`;
    }
    return null;
  }

  function generateOfflineReply(query) {
    const addResult = tryParseAddCommand(query);
    if (addResult) return addResult;

    const q = query.toLowerCase();
    const s = window.latestCalcSummary;

    if (q.includes('explain') || q.includes('result') || q.includes('summary') || q.includes('my load')) {
      if (!s) return 'Your appliance list is currently empty. Tap a few appliances at the top of the page first, then ask me again!';
      return `Your current appliances draw ${s.totalWatts}W continuously and use ${s.dailyWh.toLocaleString()} Wh per day.\n\n• Recommended Inverter: ~${s.inverterKva}kVA (${s.inverterWatts}W with surge headroom)\n• Storage Needed: ${s.requiredBatteryKwh} kWh (${s.requiredBatteryAh}Ah @ ${s.voltage}V ${s.chemistry})\n• Solar Panels: ${s.panels450} × 450W panels\n• Estimated Nigerian Turnkey Cost: ${s.totalLow} – ${s.totalHigh}`;
    }

    if (q.includes('lithium') || q.includes('tubular') || q.includes('lead')) {
      return 'Lithium (LiFePO4) vs. Tubular in Nigeria:\n\n• Lithium LiFePO4: Allows 80% usable depth of discharge, charges 2–3× faster during short sun/NEPA windows, requires zero water maintenance, and lasts 5–8+ years (6,000 cycles).\n• Tubular Batteries: Lower upfront Naira cost, but only 50% usable capacity, heavier, requires periodic distilled water top-ups, and typically lasts 2–3 years.';
    }

    if (q.includes('ac') || q.includes('air condition') || q.includes('freezer') || q.includes('fridge') || q.includes('pump')) {
      return 'Running Fridges, Freezers & ACs:\n\n• Non-inverter compressors have a 3×–5× startup surge. Set Surge Safety Margin to 1.50x in Step 3.\n• A 1HP Inverter AC (~900W running) requires at least a 3.5kVA–5kVA 24V/48V hybrid inverter and a 5kWh+ Lithium battery bank if you plan to run it at night.\n• Portable solar generators under 1,500W generally struggle with deep freezer startup surges.';
    }

    if (q.includes('generator') && q.includes('inverter')) {
      return 'Solar Generator vs. Inverter:\n\n• Solar Generator: All-in-one portable box (battery + inverter + MPPT inside). Best for renters, gadgets, fans, and TVs under 1,200W.\n• Fixed Hybrid Inverter: Wall-mounted unit wired to external batteries and rooftop panels. Better value and surge handling for homes above 2kVA.';
    }

    if (q.includes('cost') || q.includes('price') || q.includes('naira') || q.includes('budget')) {
      if (!s) return 'Add your appliances first so I can calculate your itemized Naira estimate!';
      return `Your estimated turnkey budget in Nigeria is ${s.totalLow} – ${s.totalHigh} for a ${s.architecture}. To lower upfront cost, reduce overnight AC/freezer hours or start with fewer panels and expand later.`;
    }

    return 'I can help you:\n1. Explain your current kVA, battery, and Naira estimate\n2. Compare Lithium LiFePO4 vs. Tubular batteries\n3. Check if your system can handle an AC, freezer, or pump\n4. Add appliances directly (e.g., "Add 2 standing fans for 8 hours")';
  }

  async function queryGeminiLive(apiKey, userMessage) {
    const context = window.latestCalcSummary
      ? JSON.stringify(window.latestCalcSummary)
      : 'No appliances selected yet.';

    const systemPrompt =
      'You are an expert Nigerian solar energy sizing assistant embedded inside a Solar Generator & Inverter Calculator web app. ' +
      'Keep answers concise, practical, and tailored to Nigerian grid realities, appliances, and Naira (₦) pricing. ' +
      'Current user calculator state: ' + context;

    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }]
      })
    });

    if (!response.ok) {
      throw new Error('API request failed');
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response received.';
  }

  window.handleChatSubmit = async function (e) {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    appendMessage('user', text);

    const apiKey = localStorage.getItem(STORAGE_KEY) || '';
    const localAction = tryParseAddCommand(text);
    if (localAction) {
      appendMessage('bot', localAction);
      return;
    }

    if (apiKey && navigator.onLine) {
      const thinkingEl = appendMessage('bot', 'Thinking...');
      try {
        const reply = await queryGeminiLive(apiKey, text);
        thinkingEl.textContent = reply;
      } catch (err) {
        thinkingEl.textContent = generateOfflineReply(text) + '\n\n(Note: Live API call failed, answered via offline advisor.)';
      }
    } else {
      appendMessage('bot', generateOfflineReply(text));
    }
  };
})();
