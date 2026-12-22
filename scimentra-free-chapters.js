// SciMentra complimentary teacher access: first chapters only.
// Matches the chapter formats used by both the original and updated QR codes.
(typeof window === "undefined" ? globalThis : window).SCIMENTRA_FREE_ACCESS = (() => {
  const freeMathChapters = [
    ["6th Class", "Inroduction to Algebra"],
    ["7th Class", "Number System"],
    ["8th Class", "Exponents & Powers; Square Roots & Cube Roots"],
    ["9th Class", "Theory of Numbers - Basics"]
  ];

  // Biology sample edition: one complete first chapter per class.
  const freeBiologyChapters = [
    ["6th Class", "Nutrition in Plants"],
    ["7th Class", "Living World"],
    ["8th Class", "Biological Classification"],
    ["9th Class", "Origin & Evolution (Evolution)"]
  ];

  const firstPhysicsAssimilations = [
    {
      className: "6th Class",
      chapter: "Units and Measurements",
      subtopics: "Importance of Measurements, Physical Quantity and its Types, Unit"
    },
    {
      className: "7th Class",
      chapter: "Units and Measurements",
      subtopics: "Physical Quantity, Fundamental Physical Quantity, Derived Quantity, Unit, System of Units, Guidelines for Writing Units"
    },
    {
      className: "8th Class",
      chapter: "Units and Dimensions",
      subtopics: "Physical Quantities, Standards and Units, Definitions of Fundamental Units, Multiplication Factors of Units"
    },
    {
      className: "9th Class",
      chapter: "Basics",
      subtopics: "Physical Quantity, Multiples And Sub –Multiples, Dimensions Of A Physical Quantities, Rest and Motion, Speed And Velocity, Acceleration And Its Types, Equations Of Motion"
    }
  ];

  function normal(value) {
    return String(value == null ? "" : value)
      .replace(/[‐‑‒–—−]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function normalTopics(value) {
    return normal(value).replace(/[^a-z0-9]+/g, " ").trim();
  }

  // Chemistry sample edition: one first assimilation per class.
  const firstChemistryAssimilations = [
    {
      "className": "6th Class",
      "chapter": "Nature of Chemistry",
      "subtopics": "Universe and Radiation, Matter and Its Properties, Particle Nature of Matter, Physical Classification of Matter, Interconversion of States of Matter"
    },
    {
      "className": "7th Class",
      "chapter": "States of Matter",
      "subtopics": "Chemical Classification of Matter, Pure Substances, Elements and Their Physical States, Metals, Non-metals and Metalloids, Radioactive Elements, Compounds"
    },
    {
      "className": "8th Class",
      "chapter": "Basic Principles of Chemistry",
      "subtopics": "Scope of Chemistry, Atoms and Molecules, Atomic Structure and Nuclide Notation, Ions and Isoelectronic Species, Atomic and Molecular Masses, Chemical Formulae"
    },
    {
      "className": "9th Class",
      "chapter": "Stoichiometry - II",
      "subtopics": "Balancing Chemical Equations, Quantitative Relations in Reactions, Mole–Mole and Mass–Mass Calculations, Limiting Reactants and Percentage Yield, Mass–Volume and Volume–Volume Calculations"
    }
  ];
  const legacyClass7Worksheet = "States of Matter: Assimilation 2 (Subtopics: Pure Substances, Elements, Types of Elements, Physical Properties of Metals and Non-Metals, Metalloids, Radioactive Elements, Compounds)";

  function hasSampleTopic(rule, topic) {
    return !!topic && rule.subtopics.split(",").some(item => normalTopics(item) === normalTopics(topic));
  }

  function isChemistrySampleFree(cls, chapter, location, topic) {
    const params = new URLSearchParams(location?.search);
    const match = chapter.match(/^(.*?)\s*(?::|\()\s*Assimilation\s*(\d+)\b/i);
    const embedded = chapter.match(/\(\s*Subtopics\s*:\s*(.*?)\)\s*$/i);
    const base = match ? match[1].trim() : (embedded ? chapter.slice(0, embedded.index).trim() : chapter);
    const rule = firstChemistryAssimilations.find(item =>
      cls === normal(item.className) && normal(base) === normal(item.chapter)
    );
    if (!rule) return false;

    const separate = params.get("subtopics") || params.get("subtopic") || "";
    // Class VII's printed worksheet retains its original Firestore key.
    // Accept only this exact worksheet alias, never other Assimilation 2 keys.
    if (cls === normal("7th Class") &&
        location?.pathname?.endsWith("/scimentra-book-learning-support.html") &&
        normal(chapter) === normal(legacyClass7Worksheet) &&
        normal(params.get("displayChapter")) === normal("States of Matter: Assimilation 1") &&
        normalTopics(separate) === normalTopics(rule.subtopics)) {
      return true;
    }

    if (match) return Number(match[2]) === 1;
    // Class VIII contains a single assimilation, also encoded as a bare title.
    if (cls === normal("8th Class") && normal(chapter) === normal(rule.chapter)) return true;
    const topics = separate || (embedded ? embedded[1] : "");
    return topics ? normalTopics(topics) === normalTopics(rule.subtopics) : hasSampleTopic(rule, topic);
  }

  function isTeacherChapterFree(context = {}, location = typeof window === "undefined" ? undefined : window.location, selectedTopic = "") {
    const cls = normal(context.className || context.class);
    const board = normal(context.board);
    const subject = normal(context.subject);
    const chapter = String(context.chapter || "").trim();

    if (board !== normal("IIT & NEET Foundation")) return false;

    if (subject === normal("Math IIT")) {
      return freeMathChapters.some(([c, title]) =>
        cls === normal(c) && normal(chapter) === normal(title)
      );
    }

    if (subject === normal("Biology NEET")) {
      return freeBiologyChapters.some(([c, title]) =>
        cls === normal(c) && normal(chapter) === normal(title)
      );
    }

    if (subject === normal("Chemistry IIT & NEET")) {
      return isChemistrySampleFree(cls, chapter, location, selectedTopic);
    }

    if (subject !== normal("Physics IIT & NEET")) return false;

    // The QR chapter can be either:
    // "Units and Measurements (Assimilation 1)"
    // "Units and Measurements: Assimilation 1 (Subtopics: ...)"
    // or the bare chapter title with subtopics in a separate URL parameter.
    const match = chapter.match(
      /^(.*?)\s*(?::|\()\s*Assimilation\s*(\d+)\b/i
    );
    const baseChapter = match ? match[1].trim() : chapter;
    const assimilationNumber = match ? Number(match[2]) : null;

    const rule = firstPhysicsAssimilations.find(item =>
      cls === normal(item.className) && normal(baseChapter) === normal(item.chapter)
    );
    if (!rule) return false;

    // Assimilation 2 and later are never complimentary.
    if (assimilationNumber !== null) {
      return assimilationNumber === 1;
    }

    // For older QR codes without an assimilation label, verify their
    // exact first-assimilation subtopics to avoid freeing Assimilation 2.
    const params = new URLSearchParams(location?.search);
    const separate = params.get("subtopics") || params.get("subtopic") || "";
    const embedded = chapter.match(/\(\s*Subtopics\s*:\s*(.*?)\)\s*$/i);
    const topics = separate || (embedded ? embedded[1] : "");

    return topics ? normalTopics(topics) === normalTopics(rule.subtopics) : hasSampleTopic(rule, selectedTopic);
  }

  function isComplimentaryMentorScope(scope) {
    return !!scope?.subtopic && isTeacherChapterFree(scope, null, scope.subtopic);
  }

  return { isTeacherChapterFree, isComplimentaryMentorScope };
})();
