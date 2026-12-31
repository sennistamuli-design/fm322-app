// Voz para la chat de la plataforma. Google no deja usar el micrófono dentro de su página: lo usa la app y le pasa solo el texto.
// La usan las apps (la página va dentro) y voz/ (ventana aparte, si la plataforma se abre con el enlace directo).
const VOZ_ORIGEN = /^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/;
function fm322Voz(lengua, texto, error) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { error('no'); return { para() {} }; }
  let vivo = true, r, dichas = 0, vacias = 0;
  const arranca = () => {
    r = new R(); r.lang = lengua; r.continuous = true; r.interimResults = true; dichas = 0; let oido = false;
    r.onresult = e => {
      if (!vivo) return;
      let f = '', q = '';
      for (let i = dichas; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal && !q) { f += ' ' + x[0].transcript; dichas = i + 1; } else q += x[0].transcript; }
      oido = true; vacias = 0; texto(f.trim(), q.trim());
    };
    r.onerror = e => {
      if (!vivo || e.error === 'no-speech' || e.error === 'aborted') return;
      vivo = false; error(/not-allowed|audio-capture/.test(e.error) ? 'permiso' : 'no');
    };
    // el navegador corta solo tras un silencio: sigue hasta que la persona pulse
    r.onend = () => { if (!vivo) return; if (!oido && ++vacias > 8) { vivo = false; error('no'); return; } setTimeout(() => { if (vivo) try { arranca(); } catch (e) { vivo = false; error('no'); } }, 150); };
    r.start();
  };
  try { arranca(); } catch (e) { vivo = false; error('no'); }
  return { para() { vivo = false; try { r.stop(); } catch (e) {} } };
}
// Grabación: sin sonido y sin elegir idioma. Entrega el audio; lo pasa a texto el programa de la plataforma.
function fm322Graba(listo, nivel, error) {
  let vivo = true, guarda = false, rec = null, flujo = null, ac = null, reloj = 0; const partes = [];
  const suelta = () => { clearInterval(reloj); if (flujo) flujo.getTracks().forEach(t => t.stop()); if (ac) ac.close().catch(() => {}); ac = flujo = null; };
  const falla = x => { if (!vivo) return; vivo = false; suelta(); error(x); };
  if (!window.MediaRecorder || !navigator.mediaDevices) { setTimeout(() => falla('no')); return { fin() {}, para() { vivo = false; } }; }
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(f => {
    flujo = f; if (!vivo) return suelta();
    const tipo = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(f, Object.assign({ audioBitsPerSecond: 32000 }, tipo ? { mimeType: tipo } : {}));
    rec.ondataavailable = e => { if (e.data && e.data.size) partes.push(e.data); };
    rec.onerror = () => falla('no');
    // también llega aquí si el sistema corta el micrófono (una llamada): lo grabado no se pierde
    rec.onstop = () => {
      if (!vivo) return; vivo = false; suelta();
      const b = new Blob(partes, { type: rec.mimeType || tipo || 'audio/webm' });
      if (!b.size) return error('no');
      const l = new FileReader(); l.onload = () => listo(String(l.result).split(',').pop(), b.type.split(';')[0]); l.onerror = () => error('no'); l.readAsDataURL(b);
    };
    rec.start(1000);
    if (guarda) return rec.stop();
    nivel(0);
    try {
      ac = new AudioContext(); const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(f).connect(an); const d = new Uint8Array(an.fftSize);
      reloj = setInterval(() => { an.getByteTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x - 128)); nivel(Math.min(1, m / 64)); }, 90);
    } catch (e) {}
  }).catch(e => falla(e && /NotAllowed|NotFound|Security/.test(e.name) ? 'permiso' : 'no'));
  return { fin() { guarda = true; if (rec && rec.state !== 'inactive') rec.stop(); }, para() { vivo = false; if (rec && rec.state !== 'inactive') rec.stop(); suelta(); } };
}
// App: contesta a la página que lleva dentro
function fm322VozApp() {
  let v = null;
  addEventListener('message', e => {
    const d = e.data && e.data.fm322_voz;
    if (!d || !VOZ_ORIGEN.test(e.origin)) return;
    const di = m => e.source.postMessage(m, e.origin);
    if (d === 'hola') { di({ fm322_voz: 'aqui', graba: !!(window.MediaRecorder && navigator.mediaDevices), abre: !!window.FM322_ABRE }); window.FM322_ABRE = false; }
    else if (d === 'para') { if (v) v.para(); v = null; }
    else if (d === 'fin') { if (v && v.fin) v.fin(); }
    else if (d === 'graba') {
      if (v) v.para();
      v = fm322Graba((a, t) => { v = null; di({ fm322_voz: 'audio', d: a, t }); }, n => di({ fm322_voz: 'nivel', n }), x => { v = null; di({ fm322_voz: 'error', e: x }); });
    }
    else if (d === 'empieza') {
      if (v) v.para();
      v = fm322Voz(/^[a-z]{2}-[A-Z]{2}$/.test(e.data.l) ? e.data.l : 'it-IT', (f, q) => di({ fm322_voz: 'texto', f, q }), x => { v = null; di({ fm322_voz: 'error', e: x }); });
    }
  });
}
