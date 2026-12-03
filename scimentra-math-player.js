/* SciMentra Phase 2 player: a teaching step owns both its handwriting and its live narration. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id), M = window.SciMentraMath, lessons = window.SciMentraMathLessons;
  const synth = window.speechSynthesis, ns = "http://www.w3.org/2000/svg", ink = $("ink"), pen = $("pen"), shell = $("shell");
  let sample = "fractions", pages = [], page = 0, strokeIndex = 0, epoch = 0, running = false, started = false, complete = false;
  let preview = false, pendingStep = null, activeSpeech = null, activeDraw = null, voices = [], voiceFailed = false, captions = true, millisecondsPerWord = 390;
  const status = message => { $("status").textContent = message; };
  const saved = key => { try { return localStorage.getItem("scimentra.math." + key); } catch (_) { return null; } };
  const save = (key, value) => { try { localStorage.setItem("scimentra.math." + key, value); } catch (_) {} };
  function stop() {
    epoch++; running = false;
    if (activeDraw) activeDraw(false);
    if (activeSpeech) activeSpeech.finish(false);
    if (synth) try { synth.cancel(); } catch (_) {}
    pen.setAttribute("visibility", "hidden");
  }
  function path(stroke) {
    const el = document.createElementNS(ns, "path");
    el.setAttribute("d", stroke.d); el.setAttribute("stroke", stroke.color); el.setAttribute("stroke-width", stroke.width); el.setAttribute("class", "chalk");
    ink.appendChild(el); return el;
  }
  function render(count = strokeIndex) {
    ink.replaceChildren();
    if (pages[page]) for (const s of pages[page].strokes.slice(0, count)) path(s);
    $("hint").hidden = count > 0 || running;
  }
  function update() {
    const total = pages[page] ? pages[page].strokes.length : 0;
    const progress = pages.length ? Math.round((page + (total ? strokeIndex / total : 0)) / pages.length * 100) : 0;
    $("page").textContent = pages.length ? "Board " + (page + 1) + " of " + pages.length : "Ready";
    $("boardPage").textContent = pages.length ? (page + 1) + " / " + pages.length : "";
    $("bar").style.width = progress + "%"; $("progress").setAttribute("aria-valuenow", progress);
    $("play").textContent = complete ? "Replay lesson" : running ? "Writing…" : started ? "Resume writing" : "Start writing";
    $("play").disabled = running || !pages.length; $("pause").disabled = !running;
    $("prev").disabled = running || !pages.length || page === 0; $("next").disabled = running || page >= pages.length - 1;
    $("preview").disabled = running || !pages.length; $("preview").textContent = preview ? "Hide full board" : "Show full board";
    $("fsPlay").textContent = $("play").textContent; $("fsPlay").disabled = $("play").disabled; $("fsPause").disabled = !running;
  }
  function refreshVoices() {
    if (!synth) { $("voiceNote").textContent = "Live voice is unavailable in this browser. Writing is available."; return; }
    let list; try { list = synth.getVoices() || []; } catch (_) { return; }
    const old = $("voices").value || saved("voice") || "";
    const male = v => !/\bfemale\b/i.test(v.name) && /\b(male|david|mark|daniel|george|ravi|prabhat|rishi|ryan|guy|alex|arthur|thomas)\b/i.test(v.name + " " + v.voiceURI);
    voices = Array.from(list).filter(v => /^en(?:[-_]|$)/i.test(v.lang));
    voices.sort((a, b) => Number(male(b)) - Number(male(a)) || Number(/^en[-_]in$/i.test(b.lang)) - Number(/^en[-_]in$/i.test(a.lang)));
    $("voices").replaceChildren();
    for (const v of [{ voiceURI: "", name: "Auto · prefer male English" }, ...voices]) {
      const option = document.createElement("option"); option.value = v.voiceURI; option.textContent = v.name + (v.lang ? " (" + v.lang + ")" : ""); $("voices").appendChild(option);
    }
    $("voices").value = voices.some(v => v.voiceURI === old) ? old : "";
    $("voiceNote").textContent = "Uses live speech from your device. Choose a voice and tap Hear voice.";
  }
  // Wait for the voice's actual start before moving the chalk. Both gates settle on cancellation.
  function speak(content, token) {
    if (!$("voice").checked || voiceFailed) return { started: Promise.resolve(), finished: Promise.resolve(false) };
    if (!synth || !window.SpeechSynthesisUtterance) {
      voiceFailed = true; status("Live voice unavailable. Open this page directly in Chrome for narration.");
      return { started: Promise.resolve(), finished: Promise.resolve(false) };
    }
    let startResolve, endResolve, timer, done = false, began = 0;
    const startedPromise = new Promise(resolve => { startResolve = resolve; });
    const finishedPromise = new Promise(resolve => { endResolve = resolve; });
    const utterance = new window.SpeechSynthesisUtterance(content);
    const task = { finish(ok) {
      if (done) return; done = true; clearTimeout(timer);
      utterance.onstart = null; utterance.onend = null; utterance.onerror = null;
      if (activeSpeech === task) activeSpeech = null;
      if (ok && began) {
        const words = content.trim().split(/\s+/).length, elapsed = performance.now() - began;
        if (words > 4) millisecondsPerWord = Math.max(180, Math.min(650, elapsed / words * utterance.rate));
      }
      if (!ok && token === epoch) {
        voiceFailed = true; status("Live voice is unavailable. Writing continues; try Hear voice in Chrome.");
        try { synth.cancel(); } catch (_) {}
      }
      startResolve(); endResolve(ok);
    } };
    activeSpeech = task;
    const voice = voices.find(v => v.voiceURI === $("voices").value) || voices[0];
    if (voice) utterance.voice = voice;
    utterance.lang = voice ? voice.lang : "en-IN";
    utterance.rate = .95 * Math.max(.85, Math.min(1.2, Number($("speed").value)));
    utterance.onstart = () => { if (done) return; began = performance.now(); clearTimeout(timer); timer = setTimeout(() => task.finish(false), 90000); startResolve(); };
    utterance.onend = () => task.finish(true); utterance.onerror = () => task.finish(false);
    timer = setTimeout(() => task.finish(false), 4500);
    try { synth.speak(utterance); } catch (_) { task.finish(false); }
    return { started: startedPromise, finished: finishedPromise };
  }
  function build() {
    stop(); page = 0; strokeIndex = 0; pendingStep = null; preview = false; started = false; complete = false;
    try {
      if (!M || !lessons) throw new Error("The maths engine did not load. Refresh this page.");
      const steps = sample ? lessons[sample].steps : $("text").value.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(content => ({ content }));
      if (!steps.length) { pages = []; render(0); update(); status("Enter at least one teaching step."); return; }
      const result = M.layoutSteps(steps, { x: 42, y: 50, width: 876, height: 414 }, { height: Number($("size").value), color: $("color").value });
      pages = result.pages;
      $("boardTitle").textContent = sample ? lessons[sample].title : "Your board content";
      $("board").setAttribute("aria-label", "Handwritten board: " + $("boardTitle").textContent);
      $("caption").textContent = "Ready. We will work through each step together."; $("fsCaption").textContent = "";
      render(0); update();
      status(result.missing.length ? "Unsupported characters appear as ?: " + result.missing.join(" ") : steps.length + " teaching steps · " + pages.length + " boards · live narration and handwriting");
    } catch (error) {
      pages = []; render(0); update(); status(error.message); $("caption").textContent = "Please adjust the board content and try again."; $("fsCaption").textContent = "";
    }
  }
  function draw(stroke, token, msPerStroke) {
    return new Promise(resolve => {
      if (token !== epoch) { resolve(false); return; }
      const el = path(stroke); let length;
      try { length = Math.max(.1, el.getTotalLength()); } catch (_) { resolve(true); return; }
      el.style.strokeDasharray = length + " " + length; el.style.strokeDashoffset = length;
      let began = null, frameId, done = false;
      const duration = Math.max(24, Math.min(360, msPerStroke * Math.max(.5, Math.min(1.5, length / 26)))) / Number($("speed").value);
      function finish(ok) { if (done) return; done = true; cancelAnimationFrame(frameId); if (activeDraw === finish) activeDraw = null; resolve(ok); }
      activeDraw = finish;
      function frame(now) {
        if (token !== epoch) { finish(false); return; }
        if (began === null) began = now;
        const fraction = Math.min(1, (now - began) / duration); el.style.strokeDashoffset = length * (1 - fraction);
        try { const point = el.getPointAtLength(length * fraction); pen.setAttribute("cx", point.x); pen.setAttribute("cy", point.y); pen.setAttribute("visibility", "visible"); } catch (_) {}
        if (fraction < 1) frameId = requestAnimationFrame(frame);
        else { el.style.strokeDasharray = "none"; finish(true); }
      }
      frameId = requestAnimationFrame(frame);
    });
  }
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function play() {
    if (running || !pages.length) return;
    if (complete) { page = 0; strokeIndex = 0; pendingStep = null; complete = false; }
    if (pendingStep && pendingStep.page === page) strokeIndex = pendingStep.start;
    stop(); const token = epoch; running = true; started = true; preview = false; voiceFailed = false;
    render(); update();
    while (page < pages.length) {
      const board = pages[page];
      for (const step of board.steps) {
        if (strokeIndex >= step.end) continue;
        pendingStep = { page, start: step.start };
        $("caption").textContent = step.say; $("fsCaption").textContent = step.say;
        const words = step.say.trim().split(/\s+/).length, strokes = step.end - step.start;
        const perStroke = Math.max(32, Math.min(260, Math.max(1300, words * millisecondsPerWord) / Math.max(1, strokes)));
        const narration = speak(step.say, token);
        await narration.started; if (token !== epoch) return;
        while (strokeIndex < step.end) {
          if (!await draw(board.strokes[strokeIndex], token, perStroke)) return;
          if (token !== epoch) return;
          strokeIndex++; update();
        }
        pen.setAttribute("visibility", "hidden");
        await narration.finished; if (token !== epoch) return;
        pendingStep = null;
        await delay(400 / Number($("speed").value)); if (token !== epoch) return;
      }
      if (page === pages.length - 1) {
        running = false; complete = true; update();
        status(voiceFailed ? "Writing complete. Use Hear voice to try narration again." : "Lesson complete. Replay it or choose another worked lesson."); return;
      }
      status("Board complete. Continuing on the next board…");
      await delay(1500); if (token !== epoch) return;
      page++; strokeIndex = 0; pendingStep = null; render(0); update();
    }
  }
  function safePlay() { play().catch(error => { stop(); render(); update(); status("Playback stopped: " + error.message); }); }
  function selectSample(key) {
    if (!lessons || !lessons[key]) return;
    sample = key; $("text").value = lessons[key].steps.map(s => s.content).join("\n");
    for (const b of document.querySelectorAll("[data-sample]")) b.setAttribute("aria-pressed", String(b.dataset.sample === key));
    build();
  }
  function pause() { stop(); render(); update(); status("Paused. Resume repeats the current teaching step with its explanation."); }
  function move(direction) {
    stop(); page = Math.max(0, Math.min(pages.length - 1, page + direction)); strokeIndex = 0; pendingStep = null; complete = false; started = false; preview = false;
    render(0); update(); $("caption").textContent = "Selected board. Tap Start writing to continue from here."; $("fsCaption").textContent = "";
  }
  for (const b of document.querySelectorAll("[data-sample]")) b.onclick = () => selectSample(b.dataset.sample);
  $("play").onclick = $("fsPlay").onclick = safePlay; $("pause").onclick = $("fsPause").onclick = pause;
  $("restart").onclick = build; $("prev").onclick = () => move(-1); $("next").onclick = () => move(1);
  $("preview").onclick = () => { preview = !preview; render(preview ? pages[page].strokes.length : strokeIndex); update(); };
  $("size").onchange = $("color").onchange = build;
  $("apply").onclick = () => { sample = null; for (const b of document.querySelectorAll("[data-sample]")) b.setAttribute("aria-pressed", "false"); build(); };
  $("voices").onchange = () => save("voice", $("voices").value);
  $("voice").onchange = () => { if (!$("voice").checked && activeSpeech) { activeSpeech.finish(true); if (synth) synth.cancel(); } };
  $("testVoice").onclick = async () => {
    stop(); render(); update(); voiceFailed = false; const token = epoch;
    status("Speaking with the selected live voice…");
    const result = await speak("Welcome to SciMentra. Let us work through this example together.", token).finished;
    if (result && token === epoch) status("Voice sample finished. Choose a worked lesson and tap Start writing.");
  };
  function theater(on) { shell.classList.toggle("theater", on); document.body.classList.toggle("theater", on); }
  $("full").onclick = async () => {
    try {
      const request = shell.requestFullscreen || shell.webkitRequestFullscreen;
      if (!request) { theater(true); return; }
      await request.call(shell);
      if (screen.orientation && screen.orientation.lock) try { await screen.orientation.lock("landscape"); } catch (_) {}
    } catch (_) { theater(true); }
  };
  $("fsExit").onclick = () => { theater(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); };
  $("fsCaptionToggle").onclick = () => { captions = !captions; $("fsCaption").hidden = !captions; $("fsCaptionToggle").setAttribute("aria-pressed", String(captions)); };
  document.addEventListener("keydown", event => { if (event.key === "Escape") theater(false); });
  if (synth) { refreshVoices(); if (synth.addEventListener) synth.addEventListener("voiceschanged", refreshVoices); } else refreshVoices();
  window.addEventListener("pagehide", stop);
  const requested = new URLSearchParams(location.search).get("lesson");
  selectSample(requested && Object.prototype.hasOwnProperty.call(lessons || {}, requested) ? requested : "fractions");
})();
