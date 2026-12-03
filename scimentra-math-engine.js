/* SciMentra Mathematical Handwriting 2.0. Uses the reusable stroke engine; no fonts, network or eval. */
(function (global) {
  "use strict";
  const E = global.SciMentraHandwriting;
  if (!E) throw new Error("Load the SciMentra handwriting engine first.");
  const text = value => ({ type: "text", value });
  const row = children => ({ type: "row", children });
  const commands = { times: "×", div: "÷", cdot: "×", pm: "±", pi: "π", theta: "θ", alpha: "α", beta: "β", Delta: "Δ", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", infty: "∞", to: "→" };

  // A deliberately small, bounded notation parser. Curly braces outside commands remain literal text.
  function parse(source) {
    source = String(source);
    if (source.length > 2000) throw new Error("Use up to 2,000 characters per teaching step.");
    let at = 0;
    function sequence(close, depth) {
      if (depth > 12) throw new Error("This expression is nested too deeply.");
      const children = [];
      let buffer = "";
      const flush = () => { if (buffer) { children.push(text(buffer)); buffer = ""; } };
      function argument() {
        while (source[at] === " ") at++;
        if (source[at] !== "{") throw new Error("Use braces, for example \\frac{1}{2} or x^{2}.");
        at++;
        return sequence("}", depth + 1);
      }
      while (at < source.length) {
        const ch = source[at];
        if (close && ch === close) { flush(); at++; return row(children); }
        if (ch === "\\") {
          flush(); at++;
          const match = /^[A-Za-z]+/.exec(source.slice(at));
          if (!match) throw new Error("Write a command after the backslash, for example \\sqrt{25}.");
          const command = match[0]; at += command.length;
          if (command === "frac") children.push({ type: "fraction", numerator: argument(), denominator: argument() });
          else if (command === "sqrt") {
            let index = null;
            if (source[at] === "[") { at++; index = sequence("]", depth + 1); }
            children.push({ type: "root", radicand: argument(), index });
          } else if (commands[command]) children.push(text(commands[command]));
          else throw new Error("Unknown command \\" + command + ". Use fractions, roots, powers or subscripts.");
        } else if (ch === "^" || ch === "_") {
          flush(); at++;
          if (!children.length) throw new Error("Write a base before a power or subscript.");
          let base = children.pop();
          if (base.type === "text" && Array.from(base.value).length > 1) {
            const chars = Array.from(base.value), last = chars.pop();
            children.push(text(chars.join(""))); base = text(last);
          }
          let script;
          if (source[at] === "{") script = argument();
          else {
            if (at >= source.length || /[\s^_}]/.test(source[at])) throw new Error("A power or subscript needs a value.");
            script = text(Array.from(source.slice(at))[0]); at += script.value.length;
          }
          const key = ch === "^" ? "sup" : "sub";
          if (base.type !== "scripts" || base[key]) base = { type: "scripts", base };
          base[key] = script; children.push(base);
        } else { buffer += ch; at++; }
      }
      if (close) throw new Error("Close the expression with " + close + ".");
      flush(); return row(children);
    }
    return sequence(null, 0);
  }

  function speech(node) {
    switch (node.type) {
      case "row": return node.children.map(speech).join("");
      case "text": return String(node.value)
        .replace(/²/g, " squared ").replace(/³/g, " cubed ")
        .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, c => " " + "₀₁₂₃₄₅₆₇₈₉".indexOf(c) + " ")
        .replace(/⁰|¹|⁴|⁵|⁶|⁷|⁸|⁹/g, c => " to the power " + "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c) + " ")
        .replace(/[+−\-×÷=≠≤≥<>±π√→/]/g, c => " " + ({ "+": "plus", "−": "minus", "-": "minus", "×": "times", "÷": "divided by", "=": "equals", "≠": "is not equal to", "≤": "is less than or equal to", "≥": "is greater than or equal to", "<": "is less than", ">": "is greater than", "±": "plus or minus", "π": "pi", "√": "square root of", "→": "gives", "/": "over" }[c]) + " ");
      case "fraction": return " the fraction " + speech(node.numerator) + " over " + speech(node.denominator) + ", ";
      case "root": {
        const n = node.index ? speech(node.index).trim() : "2";
        return " " + (n === "2" ? "square root of " : n === "3" ? "cube root of " : "root with index " + n + " of ") + speech(node.radicand) + ", ";
      }
      case "scripts": return speech(node.base) + (node.sub ? " subscript " + speech(node.sub) : "") + (node.sup ? " to the power " + speech(node.sup) : "") + " ";
      default: throw new Error("Unsupported mathematical element.");
    }
  }
  const narrate = node => speech(typeof node === "string" ? parse(node) : node).replace(/\s+/g, " ").trim();
  function shifted(strokes, x, y) {
    return strokes.map(s => ({ ...s, d: s.d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, a, b) => (Number(a) + x).toFixed(2) + " " + (Number(b) + y).toFixed(2)) }));
  }

  // All boxes share a mathematical baseline and include handwriting ascenders and descenders.
  function box(node, opts, depth = 0) {
    if (!node || typeof node !== "object" || depth > 16) throw new Error("Invalid mathematical content.");
    const h = opts.height, small = factor => ({ ...opts, height: Math.max(8, h * factor) });
    const child = (n, o = opts) => box(n, o, depth + 1);
    const group = parts => {
      const width = Math.max(0, ...parts.map(p => p.x + p.box.width));
      const ascent = Math.max(0, ...parts.map(p => p.box.ascent - p.y));
      const descent = Math.max(0, ...parts.map(p => p.box.descent + p.y));
      return { width, ascent, descent, strokes: parts.flatMap(p => shifted(p.box.strokes, p.x, p.y)) };
    };
    const rule = (d, width, ascent, descent) => ({ width, ascent, descent, strokes: [{ d, color: opts.color, width: Math.max(1.1, h * .07), character: "rule" }] });
    switch (node.type) {
      case "text": {
        const value = String(node.value);
        return { width: E.measure(value, opts) + (value.trim() ? h * .13 : 0), ascent: h * 1.18, descent: h * .53, strokes: E.strokeLine(value, 0, -h, opts) };
      }
      case "row": {
        if (!Array.isArray(node.children) || node.children.length > 2200) throw new Error("Invalid expression row.");
        let x = 0;
        return group(node.children.map(n => { const b = child(n), p = { box: b, x, y: 0 }; x += b.width; return p; }));
      }
      case "fraction": {
        const a = child(node.numerator, small(.78)), b = child(node.denominator, small(.78));
        const pad = h * .24, width = Math.max(a.width, b.width) + 2 * pad, axis = -h * .38, gap = h * .16;
        const line = rule("M0 " + axis + " L" + width + " " + axis, width, -axis, 0);
        return group([{ box: a, x: (width - a.width) / 2, y: axis - gap - a.descent }, { box: line, x: 0, y: 0 }, { box: b, x: (width - b.width) / 2, y: axis + gap + b.ascent }]);
      }
      case "root": {
        const b = child(node.radicand), index = node.index ? child(node.index, small(.46)) : null;
        const lead = h * (index ? 1 : .78), pad = h * .15, top = -b.ascent - pad, width = lead + b.width + pad;
        const root = rule("M" + (lead - h * .76) + " " + (-h * .35) + " L" + (lead - h * .58) + " " + (-h * .45) + " L" + (lead - h * .4) + " " + (h * .08) + " L" + (lead - h * .13) + " " + top + " L" + width + " " + top, width, -top, h * .12);
        const parts = [{ box: root, x: 0, y: 0 }, { box: b, x: lead, y: 0 }];
        if (index) parts.push({ box: index, x: 0, y: top + h * .2 });
        return group(parts);
      }
      case "scripts": {
        const base = child(node.base), parts = [{ box: base, x: 0, y: 0 }];
        if (node.sup) { const b = child(node.sup, small(.61)); parts.push({ box: b, x: base.width + h * .04, y: -Math.max(h * .72, base.ascent * .7) - b.descent }); }
        if (node.sub) { const b = child(node.sub, small(.61)); parts.push({ box: b, x: base.width + h * .04, y: h * .08 + b.ascent }); }
        return group(parts);
      }
      default: throw new Error("Unsupported mathematical element: " + node.type);
    }
  }
  function settings(opts = {}) {
    const height = opts.height === undefined ? 30 : Number(opts.height);
    if (!Number.isFinite(height) || height < 8 || height > 100) throw new Error("Invalid writing size.");
    return { ...opts, height, color: typeof opts.color === "string" ? opts.color : "#fff8e5" };
  }
  function measure(content, opts) {
    const b = box(typeof content === "string" ? parse(content) : content, settings(opts));
    return { width: b.width, ascent: b.ascent, descent: b.descent, height: b.ascent + b.descent };
  }
  function strokeExpression(content, x = 0, baseline = 0, opts) {
    return shifted(box(typeof content === "string" ? parse(content) : content, settings(opts)).strokes, x, baseline);
  }
  function wrap(node, width, opts) {
    const atoms = node.type === "row" ? node.children.flatMap(n => n.type === "text" ? n.value.split(/(\r\n|[\r\n]|[^\S\r\n]+)/).filter(Boolean).map(text) : [n]) : [node];
    const lines = []; let current = [];
    const push = () => { while (current.length && current[current.length - 1].type === "text" && !current[current.length - 1].value.trim()) current.pop(); if (current.length) lines.push(row(current)); current = []; };
    for (const atom of atoms) {
      if (atom.type === "text" && /[\r\n]/.test(atom.value)) { push(); continue; }
      const space = atom.type === "text" && !atom.value.trim();
      if (space && !current.length) continue;
      if (box(row([...current, atom]), opts).width <= width) { current.push(atom); continue; }
      push(); if (space) continue;
      if (box(atom, opts).width > width) {
        // A formula is indivisible; fit it once at row layout, or reject if it cannot stay legible.
        if (atom.type !== "text") { current.push(atom); continue; }
        for (const ch of Array.from(atom.value)) {
          if (current.length && box(row([...current, text(ch)]), opts).width > width) push();
          current.push(text(ch));
        }
      } else current.push(atom);
    }
    push(); return lines.length ? lines : [text("")];
  }
  function missing(node) {
    if (node.type === "text") return E.unsupported(node.value);
    if (node.type === "row") return node.children.flatMap(missing);
    if (node.type === "fraction") return [...missing(node.numerator), ...missing(node.denominator)];
    if (node.type === "root") return [...missing(node.radicand), ...(node.index ? missing(node.index) : [])];
    if (node.type === "scripts") return [...missing(node.base), ...(node.sup ? missing(node.sup) : []), ...(node.sub ? missing(node.sub) : [])];
    return [];
  }
  function layoutSteps(steps, bounds = {}, options = {}) {
    const opts = settings(options), { x = 42, y = 50, width = 876, height = 420 } = bounds;
    if (![x, y, width, height].every(Number.isFinite) || width < 60 || height < 60) throw new Error("Invalid board dimensions.");
    if (!Array.isArray(steps) || steps.length > 200) throw new Error("Use up to 200 teaching steps.");
    const pages = [], unsupported = new Set(), rowGap = opts.height * .32, stepGap = opts.height * .5;
    let page = null, used = 0, lineCount = 0;
    function newPage() { page = { lines: [], strokes: [], steps: [] }; pages.push(page); used = 0; }
    for (let id = 0; id < steps.length; id++) {
      const source = steps[id], node = typeof source.content === "string" ? parse(source.content) : source.content;
      for (const c of missing(node)) unsupported.add(c);
      const lines = wrap(node, width, opts).map(n => {
        let b = box(n, opts);
        if (b.width > width || b.ascent + b.descent > height) {
          const factor = Math.min(1, width / b.width, height / (b.ascent + b.descent));
          if (opts.height * factor < 18) throw new Error("This formula is too large. Split it into shorter teaching steps.");
          b = box(n, { ...opts, height: opts.height * factor * .98 });
        }
        return { node: n, box: b };
      });
      const wholeHeight = lines.reduce((n, l) => n + l.box.ascent + l.box.descent, 0) + rowGap * Math.max(0, lines.length - 1);
      if (!page || (wholeHeight <= height && used && used + stepGap + wholeHeight > height)) newPage();
      let chunk = [], chunkStart = page.strokes.length, chunkPage = page;
      function finishChunk() {
        if (!chunk.length) return;
        const complete = chunk.length === lines.length;
        chunkPage.steps.push({ id, start: chunkStart, end: chunkPage.strokes.length, line: chunk.map(narrate).join(" "), say: complete && source.say ? source.say : chunk.map(narrate).join(" ") });
        chunk = [];
      }
      for (const l of lines) {
        const gap = used ? (chunk.length ? rowGap : stepGap) : 0, h = l.box.ascent + l.box.descent;
        if (used && used + gap + h > height) { finishChunk(); newPage(); chunkPage = page; chunkStart = 0; }
        const actualGap = used ? (chunk.length ? rowGap : stepGap) : 0;
        const baseline = y + used + actualGap + l.box.ascent;
        page.strokes.push(...shifted(l.box.strokes, x, baseline)); page.lines.push(narrate(l.node));
        used += actualGap + h; chunk.push(l.node); lineCount++;
      }
      finishChunk();
    }
    return { pages, missing: [...unsupported], lineCount };
  }
  global.SciMentraMath = Object.freeze({ version: "2.0.1", parse, narrate, measure, strokeExpression, layoutSteps });
})(typeof window !== "undefined" ? window : globalThis);
