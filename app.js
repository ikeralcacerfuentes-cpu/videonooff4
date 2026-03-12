(function(){
  const splash = document.getElementById("splash");
  const appEl  = document.getElementById("app");
  const view   = document.getElementById("view");
  const topTitle = document.getElementById("topTitle");
  const topSub   = document.getElementById("topSub");
  const toastEl  = document.getElementById("toast");
  const btnReset = document.getElementById("btnReset");

  // Modal
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalText = document.getElementById("modalText");
  const modalCancel = document.getElementById("modalCancel");
  const modalAccept = document.getElementById("modalAccept");

  let modalResolver = null;

  const tabs = [
    { id:"tabHome", route:"#/home" },
    { id:"tabDevices", route:"#/devices" },
    { id:"tabSearch", route:"#/search" },
    { id:"tabPolice", route:"#/police" },
    { id:"tabSettings", route:"#/settings" }
  ];

  setTimeout(() => {
    splash.style.display = "none";
    appEl.removeAttribute("aria-hidden");
    navigate(location.hash || "#/home");
  }, 520);

  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => navigate(btn.getAttribute("data-route")));
  });

  btnReset.addEventListener("click", () => {
    stopLoop();
    resetAll();
    seed();
    toast("Restablecido.");
    navigate("#/home");
  });

  window.addEventListener("hashchange", () => navigate(location.hash || "#/home"));

  function setActiveTab(hash){
    tabs.forEach(t => {
      const el = document.getElementById(t.id);
      if(!el) return;
      el.classList.toggle("active", hash.startsWith(t.route));
    });
  }

  function navigate(hash){
    if(!hash.startsWith("#/")) hash = "#/home";
    history.replaceState(null, "", hash);
    setActiveTab(hash);
    render(hash);
  }

  let toastTimer = null;
  function toast(msg){
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1400);
  }

  function openConsent(text){
    modalText.textContent = text;
    modalBackdrop.classList.add("show");
    modalBackdrop.setAttribute("aria-hidden","false");
    return new Promise((resolve) => {
      modalResolver = resolve;
    });
  }

  function closeConsent(result){
    modalBackdrop.classList.remove("show");
    modalBackdrop.setAttribute("aria-hidden","true");
    if(modalResolver){
      modalResolver(result);
      modalResolver = null;
    }
  }

  modalCancel.addEventListener("click", () => closeConsent(false));
  modalAccept.addEventListener("click", () => closeConsent(true));
  modalBackdrop.addEventListener("click", (e) => {
    if(e.target === modalBackdrop) closeConsent(false);
  });

  let loopTimer = null;
  const TICK_MS = 6200;

  function stopLoop(){
    if(loopTimer) clearInterval(loopTimer);
    loopTimer = null;
  }

  function startLoop(){
    stopLoop();
    loopTimer = setInterval(() => {
      const st = state();
      if(st.device.mode !== "recovery") return;

      st.device.lastPulse = tstamp();
      st.device.batteryPct = Math.max(62, st.device.batteryPct - 1);

      if(st.scriptIndex < Script.length){
        const s = Script[st.scriptIndex];
        st.events.push({ ...s, at: tstamp() });
        if(s.kind === "ping") st.device.ping += 1;
        st.scriptIndex += 1;
      } else {
        const visibleEvents = st.events.filter(e => e.title && e.meta);
        const pingCount = visibleEvents.filter(e => e.kind === "ping").length;
        if(pingCount % 3 === 0){
          st.events.push({ title:"Pulso de ubicación", meta:"Actualización registrada", kind:"ping", at:tstamp() });
          st.device.ping += 1;
        }
      }

      saveState(st);

      if(location.hash.startsWith("#/search")) {
        updateSearchLive(st);
      }
      if(location.hash.startsWith("#/devices")) {
        render("#/devices", true);
      }
      if(location.hash.startsWith("#/police")) {
        render("#/police", true);
      }
    }, TICK_MS);
  }

  function burstStartEvents(){
    const burst = [
      Script[1],
      Script[2],
      Script[3],
      Script[4]
    ].filter(Boolean);

    burst.forEach((ev, i) => {
      setTimeout(() => {
        const st = state();
        if(st.device.mode !== "recovery") return;
        if(st.events.some(x => x.title === ev.title)) return;

        st.events.push({ ...ev, at: tstamp() });

        const idx = Script.findIndex(x => x.title === ev.title);
        if(idx >= 0 && st.scriptIndex <= idx) st.scriptIndex = idx + 1;

        saveState(st);

        if(location.hash.startsWith("#/search")) {
          updateSearchLive(st);
        }
        if(location.hash.startsWith("#/devices")) {
          render("#/devices", true);
        }
        if(location.hash.startsWith("#/police")) {
          render("#/police", true);
        }
      }, 900 * (i + 1));
    });
  }

  async function startRouteVideoFromUserGesture() {
    const video = document.getElementById("routeVideo");
    if (!video) return false;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.removeAttribute("loop");
    video.loop = false;
    video.currentTime = 0;

    // al terminar, se queda en el último frame
    video.addEventListener("ended", () => {
      try {
        video.pause();
      } catch {}
    }, { once: true });

    try {
      await video.play();
      return true;
    } catch {
      return false;
    }
  }

  function render(hash, isTick=false){
    const st = state();

    if(hash.startsWith("#/home")){
      topTitle.textContent = "Nooff";
      topSub.textContent = "Inicio";
      view.innerHTML = homeScreen(st);
      bindHome();
    }
    else if(hash.startsWith("#/devices")){
      topTitle.textContent = "Nooff";
      topSub.textContent = "Dispositivo";
      view.innerHTML = devicesScreen(st);
      bindDevices();
    }
    else if(hash.startsWith("#/search")){
      topTitle.textContent = "Nooff";
      topSub.textContent = "Buscar";
      view.innerHTML = searchScreen(st);
      bindSearch();
    }
    else if(hash.startsWith("#/police")){
      topTitle.textContent = "Nooff";
      topSub.textContent = "Policía";
      view.innerHTML = policeScreen(st);
      bindPolice();
    }
    else if(hash.startsWith("#/settings")){
      topTitle.textContent = "Nooff";
      topSub.textContent = "Ajustes";
      view.innerHTML = settingsScreen(st);
      bindSettings();
    }
    else{
      navigate("#/home");
      return;
    }

    if(!isTick) view.classList.add("fadein");
    setTimeout(() => view.classList.remove("fadein"), 140);
  }

  function updateSearchLive(st){
    const statusEl = document.getElementById("searchStatusText");
    if(statusEl) {
      statusEl.textContent = modeLabel(st.device.mode);
    }

    const lastEl = document.getElementById("searchLastPulse");
    if(lastEl) {
      lastEl.textContent = st.device.lastPulse ? fmtTime(st.device.lastPulse) : "—";
    }

    const pingEl = document.getElementById("livePing");
    if(pingEl) {
      pingEl.textContent = `Pulso #${String(st.device.ping).padStart(2,"0")}`;
    }

    const hudPingEl = document.getElementById("hudPing");
    if(hudPingEl) {
      hudPingEl.textContent = `Pulso #${String(st.device.ping).padStart(2,"0")}`;
    }

    const batteryChip = document.getElementById("liveBattery");
    if(batteryChip) {
      batteryChip.textContent = `Batería ${st.device.batteryPct}%`;
    }

    const acc = 25 + Math.floor(Math.random() * 45);
    const sig = 2 + Math.floor(Math.random() * 3);
    const motion = st.scriptIndex < 7 ? "En movimiento" : (st.scriptIndex < 11 ? "Disminuye" : "Sin movimiento");

    const accEl = document.getElementById("liveAcc");
    if(accEl) accEl.textContent = `± ${acc} m`;

    const sigEl = document.getElementById("liveSignal");
    if(sigEl) sigEl.textContent = `Señal ${sig}/4`;

    const hudAccEl = document.getElementById("hudAcc");
    if(hudAccEl) hudAccEl.textContent = `± ${acc} m`;

    const hudSigEl = document.getElementById("hudSignal");
    if(hudSigEl) hudSigEl.textContent = `Señal ${sig}/4`;

    const hudMotionEl = document.getElementById("hudMotion");
    if(hudMotionEl) hudMotionEl.textContent = motion;

    const timeline = document.getElementById("searchTimeline");
    if(timeline) {
      timeline.innerHTML = timelineHTMLContent(st.events.slice(-10));
    }

    const activateBtn = document.getElementById("activateBtn");
    if(activateBtn) activateBtn.disabled = st.device.mode !== "normal";

    const recoverBtn = document.getElementById("recoverBtn");
    if(recoverBtn) recoverBtn.disabled = st.device.mode !== "recovery";

    const badge = document.getElementById("searchBadge");
    if(badge){
      badge.className = st.device.mode === "recovery"
        ? "badge live"
        : st.device.mode === "recovered"
          ? "badge ok"
          : "badge";
      badge.textContent = st.device.mode === "recovery"
        ? "Activo"
        : st.device.mode === "recovered"
          ? "Cerrado"
          : "Inactivo";
    }
  }

  function homeScreen(st){
    const d = st.device;
    const badge = statusBadge(d.mode);

    return `
      <section class="section card">
        <div class="row">
          <div>
            <div class="h1">Protección continua</div>
            <div class="p">Recuperación y control del dispositivo desde cualquier lugar.</div>
          </div>
          ${badge}
        </div>

        <div class="hr"></div>

        <div class="chips">
          <span class="chip ok">Bajo consumo</span>
          <span class="chip">Acceso universal</span>
          <span class="chip">Registro seguro</span>
          <span class="chip">Movilidad</span>
        </div>

        <div class="row" style="margin-top:14px;">
          <button class="btn" id="goSearch">Buscar</button>
          <button class="btn btn-ghost" id="goPolice">Policía</button>
          <button class="btn btn-ghost" id="goDevice">Dispositivo</button>
        </div>

        <div class="p" style="margin-top:14px;">
          Cuenta: <strong>${escapeHtml(st.user.name)}</strong>
          · <span class="small">${escapeHtml(st.user.email)}</span>
        </div>
      </section>

      <section class="section card">
        <div class="h2">Dispositivo</div>
        <div class="device">
          <div>
            <strong>${escapeHtml(d.name)}</strong>
            <div class="p">Red: ${escapeHtml(d.network)} · Autonomía: ${d.autonomyH}h</div>
          </div>
          ${badge}
        </div>
      </section>
    `;
  }

  function devicesScreen(st){
    const d = st.device;
    const last = d.lastPulse ? fmtTime(d.lastPulse) : "—";
    const badge = statusBadge(d.mode);

    return `
      <section class="section card">
        <div class="row">
          <div>
            <div class="h1">${escapeHtml(d.name)}</div>
            <div class="p">ID: ${escapeHtml(d.id)} · Último pulso: ${last}</div>
          </div>
          ${badge}
        </div>

        <div class="hr"></div>

        <div class="chips">
          <span class="chip ok">Módulo activo</span>
          <span class="chip">${escapeHtml(d.network)}</span>
          <span class="chip">Autonomía: ${d.autonomyH}h</span>
          <span class="chip">Batería: ${d.batteryPct}%</span>
        </div>

        <div class="row" style="margin-top:14px;">
          <button class="btn" id="openSearch">Buscar</button>
          <button class="btn btn-ghost" id="openPolice">Policía</button>
          <button class="btn btn-ghost" id="renameBtn">Renombrar</button>
        </div>
      </section>

      <section class="section card">
        <div class="h2">Actividad reciente</div>
        ${timelineHTML(st.events.slice(-6))}
        <div class="row" style="margin-top:14px;">
          <button class="btn btn-ghost" id="toSearch">Ver seguimiento</button>
          <button class="btn btn-ghost" id="clearEvents">Limpiar</button>
        </div>
      </section>
    `;
  }

  function searchScreen(st){
    const d = st.device;
    const mode = d.mode;

    const badgeClass = mode === "recovery" ? "badge live" : mode === "recovered" ? "badge ok" : "badge";
    const badgeText = mode === "recovery" ? "Activo" : mode === "recovered" ? "Cerrado" : "Inactivo";

    const canActivate = mode === "normal";
    const canRecover = mode === "recovery";

    const pingTxt = `Pulso #${String(d.ping).padStart(2,"0")}`;
    const acc = 25 + Math.floor(Math.random()*45);
    const sig = 2 + Math.floor(Math.random()*3);
    const motion = st.scriptIndex < 7 ? "En movimiento" : (st.scriptIndex < 11 ? "Disminuye" : "Sin movimiento");
    const last = d.lastPulse ? fmtTime(d.lastPulse) : "—";

    return `
      <section class="section card">
        <div class="row">
          <div>
            <div class="h1">Buscar</div>
            <div class="p">Seguimiento y registro de actividad.</div>
          </div>
          <span class="${badgeClass}" id="searchBadge">${badgeText}</span>
        </div>

        <div class="hr"></div>

        <div class="row">
          <button class="btn" id="activateBtn" ${canActivate ? "" : "disabled"}>Activar recuperación</button>
          <button class="btn btn-ghost" id="policeBtn">Policía</button>
          <button class="btn btn-danger" id="recoverBtn" ${canRecover ? "" : "disabled"}>Recuperado</button>
        </div>

        <div class="p" style="margin-top:14px;">
          Estado: <strong id="searchStatusText">${modeLabel(mode)}</strong>
          · Último pulso: <strong id="searchLastPulse">${last}</strong>
        </div>
      </section>

      <section class="section card">
        <div class="row">
          <div class="h2">Seguimiento</div>
          <div class="chips">
            <span class="chip ok" id="livePing">${pingTxt}</span>
            <span class="chip" id="liveAcc">± ${acc} m</span>
            <span class="chip" id="liveSignal">Señal ${sig}/4</span>
            <span class="chip" id="liveBattery">Batería ${d.batteryPct}%</span>
          </div>
        </div>

        <div class="video-wrap" style="margin-top:14px;">
          <video id="routeVideo" class="video" muted playsinline preload="auto">
            <source src="route.mp4" type="video/mp4" />
          </video>
          <div class="hud">
            <div class="hud-top">
              <span class="hud-pill" id="hudPing">${pingTxt}</span>
              <span class="hud-pill" id="hudAcc">± ${acc} m</span>
              <span class="hud-pill" id="hudSignal">Señal ${sig}/4</span>
            </div>
            <div class="hud-bottom">
              <span class="hud-pill" id="hudMotion">${motion}</span>
              <span class="hud-pill">Integridad: OK</span>
            </div>
          </div>
        </div>

        <div class="p" style="margin-top:12px;">Actualización periódica en modo de bajo consumo.</div>
      </section>

      <section class="section card">
        <div class="row">
          <div class="h2">Eventos</div>
          <div class="chips">
            <span class="chip">Eficiencia energética</span>
            <span class="chip">Red de baja potencia</span>
          </div>
        </div>
        <div id="searchTimeline">
          ${timelineHTMLContent(st.events.slice(-10))}
        </div>
      </section>
    `;
  }

  function policeScreen(st){
    const d = st.device;
    const last = d.lastPulse ? fmtTime(d.lastPulse) : "—";
    const status = modeLabel(d.mode);

    const lastEvent = st.events.length ? st.events[st.events.length - 1] : null;
    const lastEventText = lastEvent ? `${lastEvent.title} · ${fmtTime(lastEvent.at)}` : "—";

    const report = buildPoliceReport(st);

    return `
      <section class="section card">
        <div class="h1">Policía</div>
        <div class="p">Facilita los datos del dispositivo y su registro de actividad.</div>

        <div class="hr"></div>

        <div class="chips">
          <span class="chip ok">${escapeHtml(d.name)}</span>
          <span class="chip">ID: ${escapeHtml(d.id)}</span>
          <span class="chip">${status}</span>
        </div>

        <div class="hr"></div>

        <div class="p">
          Último pulso: <strong>${last}</strong><br/>
          Último evento: <strong>${escapeHtml(lastEventText)}</strong><br/>
          Eventos: <strong>${st.events.length}</strong>
        </div>

        <div class="hr"></div>

        <div class="col">
          <button class="btn" id="sharePolice">Compartir con Policía</button>
          <button class="btn btn-ghost" id="goSearchFromPolice">Ver seguimiento</button>
        </div>

        <div class="hr"></div>

        <div class="p small" style="white-space:pre-wrap;" id="policeText">${escapeHtml(report)}</div>
      </section>
    `;
  }

  function settingsScreen(st){
    return `
      <section class="section card">
        <div class="h1">Ajustes</div>
        <div class="p">Cuenta y preferencias.</div>

        <div class="hr"></div>

        <div class="h2">Cuenta</div>
        <div class="col" style="margin-top:12px;">
          <label class="p">Nombre<br/>
            <input id="setName" value="${escapeAttr(st.user.name)}" />
          </label>
          <label class="p">Correo<br/>
            <input id="setEmail" value="${escapeAttr(st.user.email)}" />
          </label>
          <button class="btn" id="saveUser">Guardar</button>
        </div>

        <div class="hr"></div>

        <div class="h2">Dispositivo</div>
        <div class="row" style="margin-top:12px;">
          <button class="btn btn-ghost" id="renameDevice">Renombrar</button>
          <button class="btn btn-ghost" id="clearEvents">Borrar eventos</button>
          <button class="btn btn-danger" id="fullReset">Restablecer todo</button>
        </div>
      </section>
    `;
  }

  function bindHome(){
    document.getElementById("goSearch")?.addEventListener("click", () => navigate("#/search"));
    document.getElementById("goPolice")?.addEventListener("click", () => navigate("#/police"));
    document.getElementById("goDevice")?.addEventListener("click", () => navigate("#/devices"));
  }

  function bindDevices(){
    document.getElementById("openSearch")?.addEventListener("click", () => navigate("#/search"));
    document.getElementById("openPolice")?.addEventListener("click", () => navigate("#/police"));
    document.getElementById("toSearch")?.addEventListener("click", () => navigate("#/search"));

    document.getElementById("clearEvents")?.addEventListener("click", () => {
      const st = state();
      st.events = [];
      st.scriptIndex = 0;
      st.device.ping = 0;
      saveState(st);
      toast("Eventos borrados.");
      render("#/devices");
    });

    document.getElementById("renameBtn")?.addEventListener("click", () => {
      const st = state();
      const name = prompt("Nuevo nombre del dispositivo:", st.device.name);
      if(name && name.trim()){
        st.device.name = name.trim();
        saveState(st);
        toast("Actualizado.");
        render("#/devices");
      }
    });
  }

  function bindSearch(){
    document.getElementById("policeBtn")?.addEventListener("click", () => navigate("#/police"));

    document.getElementById("activateBtn")?.addEventListener("click", async () => {
      const s = state();
      if(s.device.mode !== "normal") return;

      const ok = confirm("Activar modo recuperación. ¿Continuar?");
      if(!ok) return;

      s.device.mode = "recovery";
      s.device.startedAt = tstamp();
      s.device.ping = 0;
      s.device.lastPulse = tstamp();
      s.events = [];
      s.scriptIndex = 0;
      s.events.push({ ...Script[0], at:tstamp() });
      s.scriptIndex = 1;
      saveState(s);

      render("#/search");

      const played = await startRouteVideoFromUserGesture();
      if (!played) {
        toast("Pulsa sobre el vídeo si el navegador bloquea la reproducción.");
      } else {
        toast("Recuperación activada.");
      }

      burstStartEvents();
      startLoop();
      updateSearchLive(state());
    });

    document.getElementById("recoverBtn")?.addEventListener("click", () => {
      const s = state();
      if(s.device.mode !== "recovery") return;

      const ok = confirm("Marcar como recuperado. ¿Continuar?");
      if(!ok) return;

      stopLoop();

      s.device.mode = "recovered";
      s.events.push({ title:"Dispositivo recuperado", meta:"Estado cerrado", kind:"ok", at:tstamp() });
      saveState(s);

      render("#/devices");
      toast("Cerrado.");
    });
  }

  function bindPolice(){
    document.getElementById("goSearchFromPolice")?.addEventListener("click", () => navigate("#/search"));

    document.getElementById("sharePolice")?.addEventListener("click", async () => {
      const st = state();
      const report = buildPoliceReport(st);

      const consentText =
`Vas a compartir los datos del dispositivo con la Policía con el fin de facilitar la gestión y la recuperación.

Esta acción puede incluir:
• Identificación del dispositivo
• Estado y registro de actividad reciente`;

      const accepted = await openConsent(consentText);
      if(!accepted){
        toast("Cancelado.");
        return;
      }

      const s2 = state();
      s2.events.push({ title:"Informe compartido con Policía", meta:"Autorización concedida por la propietaria", kind:"police_share", at:tstamp() });
      saveState(s2);

      setTimeout(() => {
        toast("Enviado.");
        render("#/police");
      }, 700);

      void report;
    });
  }

  function bindSettings(){
    document.getElementById("saveUser")?.addEventListener("click", () => {
      const st = state();
      const n = document.getElementById("setName").value.trim() || "Linda";
      const e = document.getElementById("setEmail").value.trim() || "linda@gmail.com";
      st.user.name = n;
      st.user.email = e;
      saveState(st);
      toast("Guardado.");
    });

    document.getElementById("renameDevice")?.addEventListener("click", () => {
      const st = state();
      const name = prompt("Nuevo nombre del dispositivo:", st.device.name);
      if(name && name.trim()){
        st.device.name = name.trim();
        saveState(st);
        toast("Actualizado.");
      }
    });

    document.getElementById("clearEvents")?.addEventListener("click", () => {
      const st = state();
      st.events = [];
      st.scriptIndex = 0;
      st.device.ping = 0;
      saveState(st);
      toast("Borrado.");
    });

    document.getElementById("fullReset")?.addEventListener("click", () => {
      const ok = confirm("Restablecer todo. ¿Continuar?");
      if(!ok) return;
      stopLoop();
      resetAll();
      seed();
      toast("Restablecido.");
      navigate("#/home");
    });
  }

  function modeLabel(mode){
    if(mode === "recovery") return "Recuperación";
    if(mode === "recovered") return "Recuperado";
    return "Normal";
  }

  function statusBadge(mode){
    if(mode === "recovery") return `<span class="badge live">Recuperación</span>`;
    if(mode === "recovered") return `<span class="badge ok">Recuperado</span>`;
    return `<span class="badge">Normal</span>`;
  }

  function timelineHTML(events){
    return `<div class="timeline">${timelineHTMLContent(events)}</div>`;
  }

  function timelineHTMLContent(events){
    const filtered = (events || []).filter(e => e.title && e.meta);
    if(!filtered.length){
      return `<div class="p" style="margin-top:12px;">Sin eventos.</div>`;
    }
    return filtered.slice().reverse().map(ev => `
      <div class="event">
        <div class="dot"></div>
        <div>
          <div class="ev-title">${escapeHtml(ev.title)}</div>
          <div class="ev-meta">${escapeHtml(ev.meta)} · ${fmtTime(ev.at)}</div>
        </div>
      </div>
    `).join("");
  }

  function buildPoliceReport(st){
    const d = st.device;
    const lastPulse = d.lastPulse ? fmtTime(d.lastPulse) : "—";
    const status = modeLabel(d.mode);
    const lastEvent = st.events.length ? st.events[st.events.length - 1] : null;

    const lines = [];
    lines.push("NOOFF — INFORME PARA AUTORIDADES");
    lines.push("");
    lines.push(`Propietaria: ${st.user.name}`);
    lines.push(`Contacto: ${st.user.email}`);
    lines.push("");
    lines.push(`Dispositivo: ${d.name}`);
    lines.push(`ID: ${d.id}`);
    lines.push(`Estado: ${status}`);
    lines.push(`Red: ${d.network}`);
    lines.push(`Último pulso: ${lastPulse}`);
    lines.push(`Eventos: ${st.events.filter(e => e.title).length}`);
    if(lastEvent) lines.push(`Último evento: ${lastEvent.title} (${fmtTime(lastEvent.at)})`);
    lines.push("");
    lines.push("Registro reciente:");
    st.events
      .filter(e => e.title && e.meta)
      .slice(-10)
      .forEach(ev => lines.push(`- ${fmtTime(ev.at)} · ${ev.title} — ${ev.meta}`));

    return lines.join("\n");
  }

  function escapeHtml(s){
    return String(s ?? "")
      .replaceAll("&","&amp;")
      .replaceAll("<","&lt;")
      .replaceAll(">","&gt;")
      .replaceAll('"',"&quot;")
      .replaceAll("'","&#039;");
  }

  function escapeAttr(s){
    return escapeHtml(s).replaceAll("\n"," ");
  }

  const st0 = state();
  if(st0.device.mode === "recovery"){
    startLoop();
  }
})();