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
// App: contesta a la página que lleva dentro
function fm322VozApp() {
  let v = null;
  addEventListener('message', e => {
    const d = e.data && e.data.fm322_voz;
    if (!d || !VOZ_ORIGEN.test(e.origin)) return;
    const di = m => e.source.postMessage(m, e.origin);
    if (d === 'hola') di({ fm322_voz: 'aqui' });
    else if (d === 'para') { if (v) v.para(); v = null; }
    else if (d === 'empieza') {
      if (v) v.para();
      v = fm322Voz(/^[a-z]{2}-[A-Z]{2}$/.test(e.data.l) ? e.data.l : 'it-IT', (f, q) => di({ fm322_voz: 'texto', f, q }), x => { v = null; di({ fm322_voz: 'error', e: x }); });
    }
  });
}
