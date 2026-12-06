/* Shared browser/Worker contract. Generated lessons contain data, never HTML or executable code. */
(function (global) {
  "use strict";
  const norm = value => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const kinds = ["concept", "worked-example", "misconception", "recap"];
  const shapeKinds = ["path", "line", "arrow", "circle", "ellipse", "dot", "label"];
  const string = (value, name, max, empty = false) => {
    if (typeof value !== "string" || value.length > max || (!empty && !value.trim())) throw new Error("Invalid " + name + ".");
    return value.trim();
  };
  function scope(value) {
    if (!value || typeof value !== "object") throw new Error("Chapter details are required.");
    return { className: string(value.className, "class", 80), board: string(value.board || "IIT & NEET Foundation", "board", 120), subject: string(value.subject, "subject", 120), chapter: string(value.chapter, "chapter", 220), subtopic: string(value.subtopic, "subtopic", 240), language: value.language==='Telugu'?'Telugu':'English', duration:[5,10,15].includes(Number(value.duration))?Number(value.duration):'complete' };
  }
  const key = value => JSON.stringify([2, ...Object.values(scope(value)).map(norm)]);
  function shape(value) {
    if (!value || !shapeKinds.includes(value.kind)) throw new Error("Invalid diagram element.");
    const out = { kind: value.kind, color: ["white", "yellow", "green"].includes(value.color) ? value.color : "white" };
    function number(name, max = 360, min = 0) {
      const n = value[name]; if (!Number.isFinite(n) || n < min || n > max) throw new Error("Invalid diagram coordinate."); out[name] = n;
    }
    if (value.kind === "path") {
      const d = string(value.d, "diagram path", 1600);
      if (!/^M/.test(d) || /[^MLQCZ0-9.,\s\-]/.test(d) || !/\d/.test(d)) throw new Error("Only absolute drawing paths are supported.");
      const segments = [...d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)];
      for (const segment of segments) {
        const numbers = segment[2].match(/-?\d+(?:\.\d+)?/g) || [], count = { M: 2, L: 2, Q: 4, C: 6, Z: 0 }[segment[1]];
        if (count ? !numbers.length || numbers.length % count !== 0 : numbers.length) throw new Error("Invalid diagram path coordinates.");
        if (numbers.some((n, i) => Number(n) < 0 || Number(n) > (i % 2 ? 240 : 360))) throw new Error("Diagram path exceeds the board.");
      }
      out.d = d;
    } else if (value.kind === "line" || value.kind === "arrow") {
      number("x1"); number("y1", 240); number("x2"); number("y2", 240);
    } else if (["circle", "ellipse", "dot"].includes(value.kind)) {
      number("cx"); number("cy", 240);
      if (value.kind === "ellipse") { number("rx", 170, 1); number("ry", 110, 1); }
      else { if (value.kind === "dot" && value.r === undefined) out.r = 3; else number("r", 110, 1); }
      const rx = out.rx || out.r, ry = out.ry || out.r;
      if (out.cx - rx < 0 || out.cx + rx > 360 || out.cy - ry < 0 || out.cy + ry > 240) throw new Error("Diagram extends outside its area.");
    } else {
      number("x"); number("y", 220); out.text = string(value.text, "diagram label", 50);
      if (global.SciMentraHandwriting && out.x + global.SciMentraHandwriting.measure(out.text, { height: 18 }) > 358) throw new Error("A diagram label does not fit its area.");
    }
    return out;
  }
  // A teaching action references existing diagram primitives and original board lines, never executable markup.
  function teachingActions(value,board,diagram){
    if(value===undefined)return undefined;
    if(!Array.isArray(value)||!value.length||value.length>24)throw Error('Invalid teaching actions.');
    const lineCount=board.split('\n').length,seenD=new Set(),seenL=new Set();
    const indices=(list,max,seen)=>{
      if(!Array.isArray(list)||list.length>max)throw Error('Invalid teaching action targets.');
      return list.map(i=>{if(!Number.isInteger(i)||i<0||i>=max||seen.has(i))throw Error('Invalid or repeated teaching action target.');seen.add(i);return i;});
    };
    const actions=value.map(a=>({narration:string(a?.narration,'teaching action narration',500),diagram:indices(a?.diagram,diagram.length,seenD),lines:indices(a?.lines,lineCount,seenL)}));
    if(seenD.size!==diagram.length||board.split('\n').some((line,i)=>line.trim()&&!seenL.has(i)))throw Error('Teaching actions must cover every board line and diagram element.');
    return actions;
  }
  function validateStage(stage) {
      const heading = string(stage.heading, "stage heading", 160), board = string(stage.board, "board content", 1200), narration = string(stage.narration, "explanation", 2000);
      if (!kinds.includes(stage.kind) || !Array.isArray(stage.diagram) || stage.diagram.length > 60) throw new Error("Invalid teaching stage.");
      const diagram = stage.diagram.map(shape);
      if (global.SciMentraMath) global.SciMentraMath.parse(board);
      const illustrationPrompt = stage.illustrationPrompt ? string(stage.illustrationPrompt, 'illustration prompt', 1200) : '';
      const image=typeof stage.image==='string' && stage.image.length<=5600000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(stage.image)?stage.image:'';
      const actions=teachingActions(stage.actions,board,diagram);
      if(actions && actions.map(a=>a.narration).join(' ').replace(/\s+/g,' ')!==narration.replace(/\s+/g,' '))throw Error('Teaching actions must reproduce the full stage narration in order.');
      return { heading, board, narration, kind: stage.kind, diagram, ...(actions?{actions}:{}), ...(illustrationPrompt?{illustrationPrompt}:{}),...(image?{image}:{}) };
  }
  function validate(value, expected) {
    if (!value || typeof value !== "object" || !Array.isArray(value.stages) || value.stages.length < 2 || value.stages.length > 40) throw new Error("The lesson must contain 2 to 40 teaching stages.");
    const title = string(value.title, "lesson title", 240), subtopic = string(value.subtopic, "lesson subtopic", 240);
    if (expected && norm(subtopic) !== norm(expected.subtopic)) throw new Error("The lesson does not match the selected subtopic.");
    const stages = value.stages.map(validateStage);
    if (!stages.some(s => s.kind === "worked-example")) throw new Error("The lesson needs a complete worked example.");
    return { version: 1, title, subtopic, stages };
  }
  const diagramSchema = { type: "object", properties: {
    kind: { type: "string", enum: shapeKinds }, color: { type: "string", enum: ["white", "yellow", "green"] },
    d: { type: "string" }, text: { type: "string" },
    ...Object.fromEntries(["x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "x", "y"].map(k => [k, { type: "number" }]))
  }, required: ["kind"] };
  const actionSchema={type:'object',properties:{narration:{type:'string'},diagram:{type:'array',items:{type:'integer'}},lines:{type:'array',items:{type:'integer'}}},required:['narration','diagram','lines']};
  const schema = { type: "object", properties: {
    title: { type: "string" }, subtopic: { type: "string" }, stages: { type: "array", minItems: 2, maxItems: 40, items: { type: "object", properties: {
      heading: { type: "string" }, board: { type: "string" }, narration: { type: "string" }, kind: { type: "string", enum: kinds }, diagram: { type: "array", items: diagramSchema }, illustrationPrompt: {type:'string'}, actions:{type:'array',items:actionSchema}
    }, required: ["heading", "board", "narration", "kind", "diagram"] } }
  }, required: ["title", "subtopic", "stages"] };
  // Constrained decoding must not branch across every unused diagram coordinate.
  // Keep the Live tool contract, but give text generation five small shape variants.
  const variant = (names, fields) => ({ type:'object', properties:{kind:{type:'string',enum:names},color:diagramSchema.properties.color,...Object.fromEntries(fields.map(name=>[name,diagramSchema.properties[name]]))},required:['kind','color',...fields] });
  const generationSchema={...schema,properties:{...schema.properties,stages:{type:'array',items:{...schema.properties.stages.items,properties:{...schema.properties.stages.items.properties,diagram:{type:'array',items:{anyOf:[variant(['path'],['d']),variant(['line','arrow'],['x1','y1','x2','y2']),variant(['circle','dot'],['cx','cy','r']),variant(['ellipse'],['cx','cy','rx','ry']),variant(['label'],['x','y','text'])]}}}}}}};
  global.SciMentraMentorContract = Object.freeze({ norm, scope, key, validate, validateStage, shape, teachingActions, schema, generationSchema });
})(typeof window !== "undefined" ? window : globalThis);
