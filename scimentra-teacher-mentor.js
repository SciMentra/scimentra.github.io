/* Integrated Teacher Mentor. Chapters come from the QR, lessons from prepared data or the secure backend. */
(function (global) {
  "use strict";
  const ns = "http://www.w3.org/2000/svg", C = global.SciMentraMentorContract, M = global.SciMentraMath, E = global.SciMentraHandwriting;
  const colors = { white: "#fff8e5", yellow: "#ffda82", green: "#a9edc7" };
  let openSession = null, pickerSequence = 0;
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
        const notes = M.layoutSteps(stage.board.split("\n").map(content => ({ content })), { x: 42, y: 88, width: 470, height: 345 }, { height: 18, slant: .015, weight: .075, spacing: 1 });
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
      const result = M.layoutSteps([{ content: stage.board, say: stage.narration }], { x: 42, y: 88, width: stage.diagram.length ? 470 : 876, height: 345 }, { height: 18, slant: .015, weight: .075, spacing: 1 });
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
    overlay.innerHTML = '<section class="tm-panel"><header class="tm-header"><div><strong>Teacher Mentor</strong><p data-tm="greeting"></p></div><button data-tm="close" aria-label="Close Teacher Mentor">Close</button></header><div class="tm-context" data-tm="context"></div><div class="tm-topic"><span class="tm-topic-label">Choose a subtopic</span><div class="tm-topic-picker" data-tm="topicPicker"><button type="button" class="tm-topic-trigger" data-tm="topic" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Choose a subtopic" value=""><span class="tm-topic-value" data-tm="topicValue">Select a subtopic to begin</span><svg class="tm-chevron" aria-hidden="true" viewBox="0 0 20 20" width="20" height="20"><path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="tm-topic-menu" data-tm="topicMenu" hidden><div class="tm-topic-search-wrap"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><input class="tm-topic-search" data-tm="topicSearch" type="search" placeholder="Search subtopics…" aria-label="Search subtopics" autocomplete="off" spellcheck="false"></div><div class="tm-topic-options" data-tm="topicOptions" role="listbox" aria-label="Chapter subtopics"></div><p class="tm-topic-empty" data-tm="topicEmpty" hidden>No matching subtopics. Try another word.</p><p class="tm-topic-count" data-tm="topicCount" role="status"></p></div></div></div><div class="tm-board" data-tm="shell"><svg width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="Visual teaching board"><g transform="scale(2)"><text class="tm-brand" x="42" y="30">SciMentra · Teacher Mentor</text><text class="tm-heading" x="42" y="63" data-tm="heading"></text><g data-tm="ink"></g><circle data-tm="pen" r="3" fill="#ffda82" visibility="hidden"/><text class="tm-footer" x="42" y="500" data-tm="count"></text></g></svg><p class="tm-hint" data-tm="hint">Choose a subtopic to begin</p><p class="tm-fullcaption" data-tm="fullcaption"></p><div class="tm-fscontrols"><button data-tm="fsplay">Play lesson</button><button data-tm="fspause" disabled>Pause</button><button data-tm="exit">Exit full screen</button></div></div><p class="tm-caption" data-tm="caption" aria-live="polite"></p><div class="tm-controls"><button data-tm="play" disabled>Play lesson</button><button data-tm="pause" disabled>Pause</button><button data-tm="previous" disabled>Previous step</button><button data-tm="next" disabled>Next step</button><button data-tm="preview" disabled>Show board</button><button data-tm="full">Full screen</button></div><div class="tm-settings"><label><input type="checkbox" data-tm="voice" checked> Live voice</label><label>Voice <select data-tm="voices"><option value="">Auto · prefer male English</option></select></label><label>Pace <select data-tm="pace"><option value=".75">Slow</option><option value="1" selected>Normal</option><option value="1.4">Fast</option></select></label></div><p class="tm-status" data-tm="status" role="status"></p></section>';
    document.body.appendChild(overlay);
    const q = key => overlay.querySelector('[data-tm="' + key + '"]');
    const oldFocus = document.activeElement, oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()));
    q("greeting").textContent = (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening") + (profile.displayName ? ", " + profile.displayName : "") + ".";
    for (const [label, value] of [["Class", context.className], ["Subject", context.subject], ["Chapter", context.chapter], ["School", profile.schoolName]]) {
      if (!value) continue; const p = document.createElement("p"); p.textContent = label + ": " + value; q("context").appendChild(p);
    }
    const geminiPanel = document.createElement("div");
    q("context").after(geminiPanel);
    const unmountGemini = global.SciMentraGeminiConnection?.mount(geminiPanel) || (() => {});
    installTopicPicker();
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
              if (!global.SciMentraGeminiConnection) throw new Error("Refresh the teacher page to load personal Gemini connections.");
              const teacherToken = await global.SciMentraGeminiConnection.token();
              if (closed || ticket !== loading) return;
              const response = await fetch(endpoint.href.replace(/\/$/, "") + "/lesson", { method: "POST", headers: { "Content-Type": "application/json", ...(auth ? { Authorization: "Bearer " + auth } : {}), "X-Teacher-Token": teacherToken }, body: JSON.stringify(scope), signal: requestController.signal });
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

    q("play").onclick = q("fsplay").onclick = () => frames.length ? safePlay() : choose();
    q("pause").onclick = q("fspause").onclick = () => { stop(); interrupted = true; render(cursor); update(); status("Paused. Resume repeats this teaching step with its explanation."); };
    q("previous").onclick = () => move(-1); q("next").onclick = () => move(1);
    q("preview").onclick = () => { render(frames[frameIndex].strokes.length); q("caption").textContent = frames[frameIndex].narration; };
    q("voice").onchange = () => { if (!q("voice").checked && speechCancel) { speechCancel(); if (synth) synth.cancel(); } };
    q("full").onclick = async () => { try { await q("shell").requestFullscreen(); } catch (_) { q("shell").classList.add("tm-theater"); } };
    q("exit").onclick = () => { q("shell").classList.remove("tm-theater"); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
    function visibleTopics() { return Array.from(q("topicOptions").children).filter(el => !el.hidden); }
    function filterTopics() {
      const query = C.norm(q("topicSearch").value);
      for (const option of q("topicOptions").children) option.hidden = !C.norm(option.value).includes(query);
      const count = visibleTopics().length;
      q("topicEmpty").hidden = count > 0;
      q("topicCount").textContent = count === headings.length ? count + (count === 1 ? " subtopic" : " subtopics") : count + " of " + headings.length + " subtopics";
    }
    function closeTopics(restoreFocus = false) {
      q("topicMenu").hidden = true; q("topic").setAttribute("aria-expanded", "false");
      if (restoreFocus) q("topic").focus({ preventScroll: true });
    }
    function openTopics(focusSearch = true) {
      q("topicSearch").value = ""; filterTopics(); q("topicMenu").hidden = false; q("topic").setAttribute("aria-expanded", "true");
      if (focusSearch) q("topicSearch").focus({ preventScroll: true });
      else { const options = visibleTopics(); (options.find(el => el.value === q("topic").value) || options[0] || q("topicSearch")).focus({ preventScroll: true }); }
    }
    function selectTopic(title) {
      q("topic").value = title; q("topicValue").textContent = title; q("topic").classList.add("has-selection"); q("topic").setAttribute("aria-label", "Choose a subtopic: " + title);
      for (const option of q("topicOptions").children) option.setAttribute("aria-selected", String(option.value === title));
      closeTopics(true); choose();
    }
    function outsidePicker(event) { if (!q("topicPicker").contains(event.target)) closeTopics(); }
    function installTopicPicker() {
      const id = "tm-subtopics-" + (++pickerSequence); q("topicOptions").id = id; q("topic").setAttribute("aria-controls", id);
      headings.forEach((title, index) => {
        const option = document.createElement("button"); option.type = "button"; option.className = "tm-topic-option"; option.value = title; option.tabIndex = -1; option.setAttribute("role", "option"); option.setAttribute("aria-selected", "false");
        const number = document.createElement("span"); number.className = "tm-option-number"; number.textContent = index + 1; number.setAttribute("aria-hidden", "true");
        const name = document.createElement("span"); name.className = "tm-option-name"; name.textContent = title;
        const check = document.createElement("span"); check.className = "tm-option-check"; check.textContent = "✓"; check.setAttribute("aria-hidden", "true");
        option.append(number, name, check); option.onclick = () => selectTopic(title); q("topicOptions").appendChild(option);
      });
      q("topic").onclick = () => q("topicMenu").hidden ? openTopics() : closeTopics();
      q("topic").onkeydown = event => { if (["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); openTopics(false); } };
      q("topicSearch").oninput = filterTopics;
      q("topicMenu").onkeydown = event => {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeTopics(true); return; }
        const options = visibleTopics(), index = options.indexOf(document.activeElement);
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && options.length) {
          if ((event.key === "Home" || event.key === "End") && document.activeElement === q("topicSearch")) return;
          event.preventDefault(); const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : event.key === "ArrowDown" ? (index + 1) % options.length : index <= 0 ? options.length - 1 : index - 1;
          options[next].focus({ preventScroll: true }); options[next].scrollIntoView({ block: "nearest" });
        } else if (event.key === "Enter" && document.activeElement === q("topicSearch") && options.length) { event.preventDefault(); selectTopic(options[0].value); }
      };
      document.addEventListener("pointerdown", outsidePicker); filterTopics();
    }
    function close() { if (closed) return; closed = true; loading++; unmountGemini(); stop(); if (controller) controller.abort(); if (synth && synth.removeEventListener) synth.removeEventListener("voiceschanged", refreshVoices); document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", outsidePicker); global.removeEventListener("pagehide", close); document.body.style.overflow = oldOverflow; overlay.remove(); if (oldFocus) oldFocus.focus(); if (openSession === close) openSession = null; }
    function key(event) {
      if (event.key === "Escape" && !q("topicMenu").hidden) { event.preventDefault(); closeTopics(true); return; }
      if (event.key === "Escape") { if (q("shell").classList.contains("tm-theater")) q("shell").classList.remove("tm-theater"); else if (!document.fullscreenElement) close(); }
      if (event.key === "Tab") {
        const controls = Array.from(overlay.querySelectorAll("button,select,input")).filter(el => !el.disabled && el.getClientRects().length), first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    q("close").onclick = close; document.addEventListener("keydown", key); global.addEventListener("pagehide", close); openSession = close;
    if (synth) { refreshVoices(); if (synth.addEventListener) synth.addEventListener("voiceschanged", refreshVoices); }
    status("Choose one of your selected subtopics. Its visual explanation will open here."); update(); q("topic").focus();
    if (headings.length === 1) selectTopic(headings[0]);
    return true;
  }
  const style = document.createElement("style");
  style.textContent = '.tm-overlay{position:fixed;inset:0;z-index:100000;background:#08221ce8;display:flex;justify-content:center;padding:12px;font:16px/1.45 system-ui,sans-serif;color:#183e33}.tm-overlay [hidden]{display:none!important}.tm-panel{background:#f0f5f2;border-radius:14px;width:min(1180px,100%);overflow:auto;padding:16px}.tm-header{display:flex;justify-content:space-between;align-items:start;gap:10px;background:transparent!important;padding:0!important;color:#183e33!important}.tm-header strong{font-size:22px}.tm-header p{margin:4px 0 10px}.tm-context{margin:4px 0 12px}.tm-context p{margin:2px 0;font-size:14px}.tm-topic{display:block;font-weight:650;margin:8px 0 12px}.tm-overlay button,.tm-overlay select{font:600 14px system-ui;border:1px solid #b4c9bd;border-radius:8px;background:white;color:#174e3a;padding:10px 12px;min-height:44px;max-width:100%}.tm-overlay button{cursor:pointer}.tm-overlay button:disabled{opacity:.45;cursor:default}.tm-overlay button:focus-visible,.tm-overlay select:focus-visible{outline:3px solid #d5aa48;outline-offset:2px}.tm-topic select{display:block;width:100%;margin-top:5px}.tm-board{position:relative;background:radial-gradient(ellipse at 45% 30%,#214a3d,#112d24);aspect-ratio:16/9;border:4px solid #9a7853;border-radius:9px;overflow:hidden}.tm-board svg{display:block;width:100%;height:100%}.tm-brand{font:14px system-ui;fill:#aacbbb}.tm-heading{font:600 19px system-ui;fill:#ffda82}.tm-footer{font:13px system-ui;fill:#a9c6b6}.tm-hint{position:absolute;top:44%;left:10%;right:10%;text-align:center;color:#d2e0d7;font-size:clamp(14px,2vw,23px)}.tm-caption{font-size:16px;min-height:3em;margin:12px 0}.tm-controls,.tm-settings{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.tm-controls button:first-child{background:#17644f;color:#fff}.tm-settings{gap:12px;font-size:14px}.tm-settings select{max-width:260px}.tm-status{font-size:14px;min-height:1.5em;color:#456554}.tm-fullcaption,.tm-fscontrols{display:none}.tm-board:fullscreen,.tm-board.tm-theater{width:100%;height:100%;background:#112d24;aspect-ratio:auto;border:0;border-radius:0}.tm-board.tm-theater{position:fixed;inset:0;z-index:100001}.tm-board:fullscreen .tm-fullcaption,.tm-board.tm-theater .tm-fullcaption{display:block;position:absolute;bottom:58px;left:5%;right:5%;background:#102b24ed;color:white;border-radius:8px;padding:7px 12px;font-size:clamp(12px,1.4vw,18px);text-align:center;max-height:6em;overflow:auto}.tm-board:fullscreen .tm-fullcaption:empty,.tm-board.tm-theater .tm-fullcaption:empty{display:none}.tm-board:fullscreen .tm-fscontrols,.tm-board.tm-theater .tm-fscontrols{display:flex;position:absolute;bottom:8px;right:10px;gap:6px}.tm-fscontrols button{background:#1a4338ed;color:white}.tm-settings input{accent-color:#17644f}@media(max-width:600px){.tm-overlay{padding:0}.tm-panel{padding:10px;border-radius:0}.tm-header strong{font-size:20px}.tm-caption{font-size:15px}.tm-context p{font-size:14px}.tm-settings select{max-width:210px}}';
  style.textContent += '.tm-topic-label{display:block;margin-bottom:7px;font-size:14px;color:#355c4c}.tm-topic-picker{position:relative}.tm-overlay .tm-topic-trigger{width:100%;min-height:58px;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 16px;text-align:left;background:#fff;border:1px solid #b9cfc1;border-radius:12px;font-size:16px;font-weight:600;color:#607a6c;box-shadow:0 2px 5px #153e2810}.tm-overlay .tm-topic-trigger.has-selection{color:#174e3a}.tm-topic-trigger:hover{border-color:#49876a}.tm-topic-trigger[aria-expanded="true"]{border-color:#216b4c;box-shadow:0 0 0 3px #216b4c18}.tm-topic-value{overflow-wrap:anywhere;flex:1}.tm-chevron{flex:none;transition:transform .15s}.tm-topic-trigger[aria-expanded="true"] .tm-chevron{transform:rotate(180deg)}.tm-topic-menu{position:absolute;z-index:12;top:calc(100% + 7px);left:0;right:0;background:white;border:1px solid #c5d8cc;border-radius:13px;box-shadow:0 14px 40px #0c352332;overflow:hidden;padding:8px}.tm-topic-search-wrap{display:flex;align-items:center;gap:9px;margin:2px 3px 8px;padding:0 11px;border:1px solid #d4e0d8;border-radius:9px;color:#648775;background:#f5f8f6}.tm-topic-search-wrap:focus-within{border-color:#28764f;box-shadow:0 0 0 2px #28764f15}.tm-overlay .tm-topic-search{width:100%;min-width:0;min-height:44px;border:0!important;outline:0!important;box-shadow:none!important;background:transparent;padding:10px 0!important;color:#183e33;font:16px system-ui;border-radius:0}.tm-topic-options{max-height:260px;max-height:min(260px,38vh);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#a2bfae transparent}.tm-overlay .tm-topic-option{display:flex;align-items:center;gap:11px;width:100%;border:0;border-radius:8px;min-height:50px;padding:11px 12px;margin:2px 0;text-align:left;font-size:15px;font-weight:550;color:#244f3b;background:white}.tm-overlay .tm-topic-option:hover,.tm-overlay .tm-topic-option:focus{outline:none;background:#edf5ef}.tm-overlay .tm-topic-option:focus-visible{box-shadow:inset 0 0 0 2px #4b8b67}.tm-overlay .tm-topic-option[aria-selected="true"]{background:#e1f0e6;color:#105734}.tm-option-number{width:26px;height:26px;border-radius:7px;display:grid;place-items:center;flex:none;background:#eef3ef;color:#5c7c68;font-size:13px;font-weight:700}.tm-topic-option[aria-selected="true"] .tm-option-number{background:#c6e3d0;color:#145c36}.tm-option-name{flex:1;overflow-wrap:anywhere}.tm-option-check{font-size:18px;color:#176f41;visibility:hidden;flex:none}.tm-topic-option[aria-selected="true"] .tm-option-check{visibility:visible}.tm-topic-empty{padding:16px 12px;font-size:14px;font-weight:400;color:#577260}.tm-topic-count{padding:8px 11px 2px;margin:7px 0 1px;border-top:1px solid #e3ebe5;font-size:13px;font-weight:400;color:#65806e}@media(prefers-reduced-motion:reduce){.tm-chevron{transition:none}}';
  document.head.appendChild(style);
  global.SciMentraTeacherMentor = Object.freeze({ open });
})(window);
