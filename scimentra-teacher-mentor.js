/* Integrated Teacher Mentor. Chapters come from the QR, lessons from prepared data or the secure backend. */
(function (global) {
  "use strict";
  const ns = "http://www.w3.org/2000/svg", C = global.SciMentraMentorContract, M = global.SciMentraMath, E = global.SciMentraHandwriting;
  const colors = { white: "#fff8e5", yellow: "#ffda82", green: "#a9edc7" };
  let openSession = null;
  function prepared(scope) {
    if (/(^|\s)6(?:th)?(?:\s|$)/i.test(scope.className) && /math/i.test(scope.subject) && ["introduction to algebra", "inroduction to algebra"].includes(C.norm(scope.chapter)) && C.norm(scope.subtopic) === "simple equations" && global.SciMentraMathLessons) {
      const source = global.SciMentraMathLessons.algebra;
      return { version: 1, title: scope.subtopic, subtopic: scope.subtopic, prepared: true, stages: source.steps.map((s, i) => ({ heading: i === 0 ? "Solving a simple equation" : i === source.steps.length - 1 ? "Verify the solution" : "Worked example · Step " + i, board: s.content, narration: s.say, kind: i === 0 ? "concept" : i === source.steps.length - 1 ? "recap" : "worked-example", diagram: [] })) };
    }
    if (!/(^|\s)6(?:th)?(?:\s|$)/i.test(scope.className) || !/math/i.test(scope.subject) || C.norm(scope.chapter) !== "basic geometrical ideas") return null;
    const source = global.SciMentraPreparedGeometry;
    const lesson = source && source.lessons.find(l => C.norm(l.title) === C.norm(scope.subtopic));
    if (!lesson) return null;
    const stages = lesson.slides.map((s, i) => {
      // Only package-owned SVG is parsed. Generated lessons must use the validated primitive contract.
      const doc = new DOMParser().parseFromString('<svg xmlns="' + ns + '">' + s.art + '</svg>', "image/svg+xml");
      const diagram = Array.from(doc.documentElement.children).flatMap(el => {
        if (el.tagName === "path") return [{ kind: "path", d: el.getAttribute("d"), trusted: true, shade: el.classList.contains("vm-shade") }];
        if (el.tagName === "circle") return [{ kind: "dot", cx: Number(el.getAttribute("cx")), cy: Number(el.getAttribute("cy")), r: Number(el.getAttribute("r")), color: "yellow" }];
        if (el.tagName === "text") return [{ kind: "label", x: Number(el.getAttribute("x")), y: Number(el.getAttribute("y")) - 14, text: el.textContent, color: "yellow" }];
        return [];
      });
      const cues = source.teachingCues[s.title];
      return { heading: s.title, board: s.board.join("\n"), narration: cues ? cues.map(c => c[1]).join(" ") : s.speech, kind: /worked example/i.test(s.title) ? "worked-example" : i === lesson.slides.length - 1 ? "recap" : "concept", diagram, cues };
    });
    return { version: 1, title: scope.subtopic, subtopic: scope.subtopic, stages, prepared: true };
  }
  function circle(cx, cy, rx, ry) {
    const k = .55228475;
    return "M" + (cx - rx) + " " + cy + " C" + (cx - rx) + " " + (cy - k * ry) + " " + (cx - k * rx) + " " + (cy - ry) + " " + cx + " " + (cy - ry) + " C" + (cx + k * rx) + " " + (cy - ry) + " " + (cx + rx) + " " + (cy - k * ry) + " " + (cx + rx) + " " + cy + " C" + (cx + rx) + " " + (cy + k * ry) + " " + (cx + k * rx) + " " + (cy + ry) + " " + cx + " " + (cy + ry) + " C" + (cx - k * rx) + " " + (cy + ry) + " " + (cx - rx) + " " + (cy + k * ry) + " " + (cx - rx) + " " + cy;
  }
  function diagramStrokes(shapes) {
    const out = [];
    for (const item of shapes) {
      const s = item.trusted ? item : C.shape(item), color = colors[s.color] || colors.white;
      const push = (d, width = 2.7, fill) => out.push({ d, width, color, fill, offsetX: 550, offsetY: 152, scale: .96 });
      if (s.kind === "path") push(s.d, 2.7, s.shade ? "#73c69d" : null);
      else if (s.kind === "label") out.push(...E.strokeLine(s.text, s.x, s.y, { height: 18, color }).map(p => ({ ...p, offsetX: 550, offsetY: 152, scale: .96 })));
      else if (s.kind === "dot") push("M" + s.cx + " " + s.cy + " L" + (s.cx + .01) + " " + s.cy, s.r * 2);
      else if (s.kind === "circle" || s.kind === "ellipse") push(circle(s.cx, s.cy, s.rx || s.r, s.ry || s.r));
      else {
        push("M" + s.x1 + " " + s.y1 + " L" + s.x2 + " " + s.y2);
        if (s.kind === "arrow") {
          const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1), r = 11;
          push("M" + (s.x2 - r * Math.cos(a - .45)) + " " + (s.y2 - r * Math.sin(a - .45)) + " L" + s.x2 + " " + s.y2 + " L" + (s.x2 - r * Math.cos(a + .45)) + " " + (s.y2 - r * Math.sin(a + .45)));
        }
      }
    }
    return out;
  }
  function compile(lesson) {
    return lesson.stages.flatMap((stage, index) => {
      if (lesson.prepared && stage.cues) {
        const notes = M.layoutSteps(stage.board.split("\n").map(content => ({ content })), { x: 42, y: 88, width: 470, height: 345 }, { height: 27 });
        if (notes.missing.length) throw new Error("Some lesson notation cannot be displayed yet.");
        if (notes.pages.length === 1) {
          const board = notes.pages[0], noteStrokes = board.steps.map(s => board.strokes.slice(s.start, s.end));
          const shown = new Set(), written = new Set(), cumulative = [];
          return stage.cues.map(([ids, words, boardIds = []], part) => {
            const start = cumulative.length;
            for (const id of ids) if (!shown.has(id) && stage.diagram[id]) { shown.add(id); cumulative.push(...diagramStrokes([stage.diagram[id]])); }
            for (const id of boardIds) if (!written.has(id) && noteStrokes[id]) { written.add(id); cumulative.push(...noteStrokes[id]); }
            return { heading: stage.heading, kind: stage.kind, narration: words, strokes: cumulative.slice(), start, stage: index, part };
          });
        }
      }
      const result = M.layoutSteps([{ content: stage.board, say: stage.narration }], { x: 42, y: 88, width: stage.diagram.length ? 470 : 876, height: 345 }, { height: 27 });
      if (result.missing.length) throw new Error("Some lesson notation cannot be displayed yet.");
      return result.pages.map((page, part) => ({ heading: stage.heading, kind: stage.kind, narration: page.steps.map(s => s.say).join(" "), strokes: [...diagramStrokes(stage.diagram), ...page.strokes], start: 0, stage: index, part }));
    });
  }
  function open(context, chosen, topic, profile = {}) {
    if (openSession) openSession();
    if (!C || !M || !E) throw new Error("Teacher Mentor did not load. Refresh the page and try again.");
    const headings = [...new Set((Array.isArray(chosen) && chosen.length ? chosen : [String(topic || "").trim() || "Chapter overview"]).map(String).filter(Boolean))];
    const scopeBase = { ...context, board: context.board || "IIT & NEET Foundation" };
    C.scope({ ...scopeBase, subtopic: headings[0] });
    const overlay = document.createElement("div"); overlay.className = "tm-overlay"; overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true"); overlay.setAttribute("aria-label", "Teacher Mentor");
    overlay.innerHTML = '<section class="tm-panel"><header class="tm-header"><div><strong>Teacher Mentor</strong><p data-tm="greeting"></p></div><button data-tm="close" aria-label="Close Teacher Mentor">Close</button></header><div class="tm-context" data-tm="context"></div><label class="tm-topic">Choose a subtopic <select data-tm="topic"><option value="">Choose a subtopic</option></select></label><div class="tm-board" data-tm="shell"><svg width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="Visual teaching board"><g transform="scale(2)"><text class="tm-brand" x="42" y="30">SciMentra · Teacher Mentor</text><text class="tm-heading" x="42" y="63" data-tm="heading"></text><g data-tm="ink"></g><circle data-tm="pen" r="3" fill="#ffda82" visibility="hidden"/><text class="tm-footer" x="42" y="500" data-tm="count"></text></g></svg><p class="tm-hint" data-tm="hint">Choose a subtopic to begin</p><p class="tm-fullcaption" data-tm="fullcaption"></p><div class="tm-fscontrols"><button data-tm="fsplay">Play lesson</button><button data-tm="fspause" disabled>Pause</button><button data-tm="exit">Exit full screen</button></div></div><p class="tm-caption" data-tm="caption" aria-live="polite"></p><div class="tm-controls"><button data-tm="play" disabled>Play lesson</button><button data-tm="pause" disabled>Pause</button><button data-tm="previous" disabled>Previous step</button><button data-tm="next" disabled>Next step</button><button data-tm="preview" disabled>Show board</button><button data-tm="full">Full screen</button></div><div class="tm-settings"><label><input type="checkbox" data-tm="voice" checked> Live voice</label><label>Voice <select data-tm="voices"><option value="">Auto · prefer male English</option></select></label><label>Pace <select data-tm="pace"><option value=".75">Slow</option><option value="1" selected>Normal</option><option value="1.4">Fast</option></select></label></div><p class="tm-status" data-tm="status" role="status"></p></section>';
    document.body.appendChild(overlay);
    const q = key => overlay.querySelector('[data-tm="' + key + '"]');
    const oldFocus = document.activeElement, oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()));
    q("greeting").textContent = (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening") + (profile.displayName ? ", " + profile.displayName : "") + ".";
    for (const [label, value] of [["Class", context.className], ["Subject", context.subject], ["Chapter", context.chapter], ["School", profile.schoolName]]) {
      if (!value) continue; const p = document.createElement("p"); p.textContent = label + ": " + value; q("context").appendChild(p);
    }
    headings.forEach(title => { const option = document.createElement("option"); option.value = title; option.textContent = title; q("topic").appendChild(option); });
    let frames = [], frameIndex = 0, cursor = 0, running = false, busy = false, closed = false, epoch = 0, loading = 0, controller = null, drawCancel = null, speechCancel = null, selectedVoices = [], failedVoice = false, interrupted = false;
    const synth = global.speechSynthesis;
    const status = message => { q("status").textContent = message; };
    function stop() { epoch++; running = false; if (drawCancel) drawCancel(); if (speechCancel) speechCancel(); if (synth) synth.cancel(); q("pen").setAttribute("visibility", "hidden"); }
    function path(stroke) {
      const p = document.createElementNS(ns, "path"); p.setAttribute("d", stroke.d); p.setAttribute("stroke", stroke.color); p.setAttribute("stroke-width", stroke.width); p.setAttribute("fill", stroke.fill || "none"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
      if (stroke.fill) p.setAttribute("fill-opacity", ".25");
      if (stroke.offsetX !== undefined) p.setAttribute("transform", "translate(" + stroke.offsetX + " " + stroke.offsetY + ") scale(" + stroke.scale + ")");
      q("ink").appendChild(p); return p;
    }
    function render(count = cursor) { q("ink").replaceChildren(); if (frames[frameIndex]) frames[frameIndex].strokes.slice(0, count).forEach(path); q("hint").hidden = !!frames.length || busy; }
    function update() {
      const frame = frames[frameIndex];
      q("heading").textContent = frame ? frame.heading.length > 70 ? frame.heading.slice(0, 67) + "…" : frame.heading : "";
      q("count").textContent = frame ? "Step " + (frameIndex + 1) + " of " + frames.length + " · " + ({ concept: "Concept", "worked-example": "Worked example", misconception: "Common mistake", recap: "Recap" }[frame.kind]) : "";
      q("play").disabled = busy || running || (!frames.length && !q("topic").value);
      q("play").textContent = running ? "Teaching…" : interrupted ? "Resume lesson" : "Play lesson";
      q("pause").disabled = !running; q("previous").disabled = running || busy || frameIndex === 0; q("next").disabled = running || busy || frameIndex >= frames.length - 1; q("preview").disabled = running || busy || !frames.length;
      q("fsplay").disabled = q("play").disabled; q("fsplay").textContent = q("play").textContent; q("fspause").disabled = q("pause").disabled;
      overlay.setAttribute("aria-busy", String(busy));
    }
    function refreshVoices() {
      if (!synth) return;
      const old = q("voices").value;
      const male = v => !/female/i.test(v.name) && /\b(male|david|mark|daniel|george|ravi|prabhat|rishi|ryan|guy|alex|arthur|thomas)\b/i.test(v.name + " " + v.voiceURI);
      selectedVoices = Array.from(synth.getVoices() || []).filter(v => /^en(?:[-_]|$)/i.test(v.lang)).sort((a, b) => Number(male(b)) - Number(male(a)) || Number(/^en[-_]in$/i.test(b.lang)) - Number(/^en[-_]in$/i.test(a.lang)));
      q("voices").replaceChildren();
      for (const v of [{ name: "Auto · prefer male English", voiceURI: "" }, ...selectedVoices]) { const o = document.createElement("option"); o.value = v.voiceURI; o.textContent = v.name + (v.lang ? " (" + v.lang + ")" : ""); q("voices").appendChild(o); }
      q("voices").value = selectedVoices.some(v => v.voiceURI === old) ? old : "";
    }
    function speak(words, token) {
      if (!q("voice").checked || failedVoice) return { started: Promise.resolve(), finished: Promise.resolve() };
      if (!synth || !global.SpeechSynthesisUtterance) { failedVoice = true; status("Live voice is unavailable in this browser. The board and explanation remain available."); return { started: Promise.resolve(), finished: Promise.resolve() }; }
      let start, finish, timer, done = false;
      const started = new Promise(r => { start = r; }), finished = new Promise(r => { finish = r; });
      const u = new global.SpeechSynthesisUtterance(words), v = selectedVoices.find(v => v.voiceURI === q("voices").value) || selectedVoices[0];
      if (v) u.voice = v; u.lang = v ? v.lang : "en-IN"; u.rate = .93 * Math.max(.85, Math.min(1.2, Number(q("pace").value)));
      const settle = error => { if (done) return; done = true; clearTimeout(timer); u.onstart = u.onend = u.onerror = null; if (speechCancel === cancel) speechCancel = null; if (error && token === epoch) { failedVoice = true; synth.cancel(); status("Voice could not play. The explanation is displayed below the board; tap Play lesson to retry."); } start(); finish(); };
      const cancel = () => settle(false); speechCancel = cancel;
      u.onstart = () => { clearTimeout(timer); timer = setTimeout(() => settle(true), 90000); start(); }; u.onend = () => settle(false); u.onerror = () => settle(true);
      timer = setTimeout(() => settle(true), 4500); try { synth.speak(u); } catch (_) { settle(true); }
      return { started, finished };
    }
    function draw(stroke, token, duration) {
      return new Promise(resolve => {
        if (token !== epoch) { resolve(false); return; }
        const p = path(stroke); let length; try { length = Math.max(.1, p.getTotalLength()); } catch (_) { resolve(true); return; }
        const strokeDuration = Math.max(28, Math.min(2200, duration * Math.max(.5, Math.min(12, length / 26))));
        p.style.strokeDasharray = length + " " + length; p.style.strokeDashoffset = length;
        let began = null, id, done = false;
        const settle = ok => { if (done) return; done = true; cancelAnimationFrame(id); if (drawCancel === cancel) drawCancel = null; resolve(ok); };
        const cancel = () => settle(false); drawCancel = cancel;
        function tick(now) {
          if (token !== epoch) { settle(false); return; } if (began === null) began = now;
          const f = Math.min(1, (now - began) / strokeDuration); p.style.strokeDashoffset = length * (1 - f);
          const point = p.getPointAtLength(f * length), scale = stroke.scale || 1;
          q("pen").setAttribute("cx", point.x * scale + (stroke.offsetX || 0)); q("pen").setAttribute("cy", point.y * scale + (stroke.offsetY || 0)); q("pen").setAttribute("visibility", "visible");
          if (f < 1) id = requestAnimationFrame(tick); else { p.style.strokeDasharray = "none"; settle(true); }
        }
        id = requestAnimationFrame(tick);
      });
    }
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    async function play() {
      if (running || busy || !frames.length) return;
      stop(); const token = epoch; running = true; interrupted = false; failedVoice = false; cursor = 0;
      while (frameIndex < frames.length) {
        const frame = frames[frameIndex]; cursor = frame.start || 0; render(cursor); update(); q("caption").textContent = frame.narration; q("fullcaption").textContent = frame.narration;
        const speech = speak(frame.narration, token); await speech.started; if (token !== epoch) return;
        const duration = Math.max(28, Math.min(170, frame.narration.split(/\s+/).length * 380 / Math.max(1, frame.strokes.length - cursor))) / Number(q("pace").value);
        while (cursor < frame.strokes.length) { if (!await draw(frame.strokes[cursor], token, duration)) return; if (token !== epoch) return; cursor++; }
        q("pen").setAttribute("visibility", "hidden"); await speech.finished; if (token !== epoch) return;
        if (frameIndex === frames.length - 1) { running = false; update(); status(failedVoice ? "Lesson complete. Live voice could not play in this browser." : "Lesson complete. Replay a step or choose another selected subtopic."); return; }
        await delay(900); if (token !== epoch) return; frameIndex++;
      }
    }
    function safePlay() { play().catch(error => { stop(); update(); status("The lesson could not play: " + error.message); }); }
    async function choose() {
      stop(); if (controller) controller.abort(); const ticket = ++loading;
      frames = []; frameIndex = 0; cursor = 0; interrupted = false; render(0); q("caption").textContent = ""; q("fullcaption").textContent = "";
      const title = q("topic").value; if (!title) { busy = false; update(); return; }
      const scope = C.scope({ ...scopeBase, subtopic: title });
      busy = true; update(); q("hint").hidden = true; status("Preparing " + title + "…");
      let lesson = null;
      try {
        const local = prepared(scope);
        if (local) lesson = local;
        else {
          try { const cached = JSON.parse(localStorage.getItem("scimentra.mentor." + C.key(scope)) || "null"); if (cached && Date.now() - cached.savedAt < 30 * 86400000) lesson = C.validate(cached.lesson, scope); } catch (_) {}
          if (!lesson) {
            const raw = global.SciMentraMentorConfig && global.SciMentraMentorConfig.endpoint;
            if (!raw) throw new Error("Visual lessons for this subtopic are not available yet. Please contact your SciMentra administrator.");
            const endpoint = new URL(raw); if (endpoint.protocol !== "https:") throw new Error("The lesson service is not configured correctly.");
            const requestController = new AbortController(); controller = requestController; const timeout = setTimeout(() => requestController.abort(), 95000);
            try {
              const auth = typeof profile.getIdToken === "function" ? await profile.getIdToken() : null;
              if (closed || ticket !== loading) return;
              const response = await fetch(endpoint.href.replace(/\/$/, "") + "/lesson", { method: "POST", headers: { "Content-Type": "application/json", ...(auth ? { Authorization: "Bearer " + auth } : {}) }, body: JSON.stringify(scope), signal: requestController.signal });
              const payload = await response.json();
              if (!response.ok) throw new Error(payload.message || "The lesson service is unavailable. Please try again later.");
              lesson = C.validate(payload.lesson, scope);
              try { localStorage.setItem("scimentra.mentor." + C.key(scope), JSON.stringify({ savedAt: Date.now(), lesson })); } catch (_) {}
            } finally { clearTimeout(timeout); }
          }
        }
        if (closed || ticket !== loading) return;
        frames = compile(lesson); busy = false; update(); render(0); status("Teaching " + title + "."); safePlay();
      } catch (error) {
        if (closed || ticket !== loading) return; busy = false; frames = []; update(); q("hint").hidden = false; q("hint").textContent = "This lesson is not ready yet";
        status(error.name === "AbortError" ? "Preparing the lesson took too long. Tap Play lesson to try again." : error.message);
      }
    }
    function move(delta) { stop(); frameIndex = Math.max(0, Math.min(frames.length - 1, frameIndex + delta)); cursor = 0; interrupted = false; render(0); update(); q("caption").textContent = frames[frameIndex].narration; q("fullcaption").textContent = ""; status("Tap Play lesson to see and hear this step."); }
    q("topic").onchange = choose;
    q("play").onclick = q("fsplay").onclick = () => frames.length ? safePlay() : choose();
    q("pause").onclick = q("fspause").onclick = () => { stop(); interrupted = true; render(cursor); update(); status("Paused. Resume repeats this teaching step with its explanation."); };
    q("previous").onclick = () => move(-1); q("next").onclick = () => move(1);
    q("preview").onclick = () => { render(frames[frameIndex].strokes.length); q("caption").textContent = frames[frameIndex].narration; };
    q("voice").onchange = () => { if (!q("voice").checked && speechCancel) { speechCancel(); if (synth) synth.cancel(); } };
    q("full").onclick = async () => { try { await q("shell").requestFullscreen(); } catch (_) { q("shell").classList.add("tm-theater"); } };
    q("exit").onclick = () => { q("shell").classList.remove("tm-theater"); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
    function close() { if (closed) return; closed = true; loading++; stop(); if (controller) controller.abort(); if (synth && synth.removeEventListener) synth.removeEventListener("voiceschanged", refreshVoices); document.removeEventListener("keydown", key); global.removeEventListener("pagehide", close); document.body.style.overflow = oldOverflow; overlay.remove(); if (oldFocus) oldFocus.focus(); if (openSession === close) openSession = null; }
    function key(event) {
      if (event.key === "Escape") { if (q("shell").classList.contains("tm-theater")) q("shell").classList.remove("tm-theater"); else if (!document.fullscreenElement) close(); }
      if (event.key === "Tab") {
        const controls = Array.from(overlay.querySelectorAll("button,select,input")).filter(el => !el.disabled && el.getClientRects().length), first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    q("close").onclick = close; document.addEventListener("keydown", key); global.addEventListener("pagehide", close); openSession = close;
    if (synth) { refreshVoices(); if (synth.addEventListener) synth.addEventListener("voiceschanged", refreshVoices); }
    status("Choose one of your selected subtopics. Its visual explanation will open here."); update(); q("topic").focus();
    if (headings.length === 1) { q("topic").value = headings[0]; choose(); }
    return true;
  }
  const style = document.createElement("style");
  style.textContent = '.tm-overlay{position:fixed;inset:0;z-index:100000;background:#08221ce8;display:flex;justify-content:center;padding:12px;font:16px/1.45 system-ui,sans-serif;color:#183e33}.tm-overlay [hidden]{display:none!important}.tm-panel{background:#f0f5f2;border-radius:14px;width:min(1180px,100%);overflow:auto;padding:16px}.tm-header{display:flex;justify-content:space-between;align-items:start;gap:10px;background:transparent!important;padding:0!important;color:#183e33!important}.tm-header strong{font-size:22px}.tm-header p{margin:4px 0 10px}.tm-context{margin:4px 0 12px}.tm-context p{margin:2px 0;font-size:14px}.tm-topic{display:block;font-weight:650;margin:8px 0 12px}.tm-overlay button,.tm-overlay select{font:600 14px system-ui;border:1px solid #b4c9bd;border-radius:8px;background:white;color:#174e3a;padding:10px 12px;min-height:44px;max-width:100%}.tm-overlay button{cursor:pointer}.tm-overlay button:disabled{opacity:.45;cursor:default}.tm-overlay button:focus-visible,.tm-overlay select:focus-visible{outline:3px solid #d5aa48;outline-offset:2px}.tm-topic select{display:block;width:100%;margin-top:5px}.tm-board{position:relative;background:radial-gradient(ellipse at 45% 30%,#214a3d,#112d24);aspect-ratio:16/9;border:4px solid #9a7853;border-radius:9px;overflow:hidden}.tm-board svg{display:block;width:100%;height:100%}.tm-brand{font:14px system-ui;fill:#aacbbb}.tm-heading{font:600 19px system-ui;fill:#ffda82}.tm-footer{font:13px system-ui;fill:#a9c6b6}.tm-hint{position:absolute;top:44%;left:10%;right:10%;text-align:center;color:#d2e0d7;font-size:clamp(14px,2vw,23px)}.tm-caption{font-size:16px;min-height:3em;margin:12px 0}.tm-controls,.tm-settings{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.tm-controls button:first-child{background:#17644f;color:#fff}.tm-settings{gap:12px;font-size:14px}.tm-settings select{max-width:260px}.tm-status{font-size:14px;min-height:1.5em;color:#456554}.tm-fullcaption,.tm-fscontrols{display:none}.tm-board:fullscreen,.tm-board.tm-theater{width:100%;height:100%;background:#112d24;aspect-ratio:auto;border:0;border-radius:0}.tm-board.tm-theater{position:fixed;inset:0;z-index:100001}.tm-board:fullscreen .tm-fullcaption,.tm-board.tm-theater .tm-fullcaption{display:block;position:absolute;bottom:58px;left:5%;right:5%;background:#102b24ed;color:white;border-radius:8px;padding:7px 12px;font-size:clamp(12px,1.4vw,18px);text-align:center;max-height:6em;overflow:auto}.tm-board:fullscreen .tm-fullcaption:empty,.tm-board.tm-theater .tm-fullcaption:empty{display:none}.tm-board:fullscreen .tm-fscontrols,.tm-board.tm-theater .tm-fscontrols{display:flex;position:absolute;bottom:8px;right:10px;gap:6px}.tm-fscontrols button{background:#1a4338ed;color:white}.tm-settings input{accent-color:#17644f}@media(max-width:600px){.tm-overlay{padding:0}.tm-panel{padding:10px;border-radius:0}.tm-header strong{font-size:20px}.tm-caption{font-size:15px}.tm-context p{font-size:14px}.tm-settings select{max-width:210px}}';
  document.head.appendChild(style);
  global.SciMentraTeacherMentor = Object.freeze({ open });
})(window);
