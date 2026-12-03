/* Compatibility entry for old integrations. The current portal loads scimentra-teacher-mentor.js directly. */
(function(global){
  "use strict";
  global.SciMentraVisualMentor = Object.freeze({
    open(context, selected, topic, teacher) {
      if (!global.SciMentraTeacherMentor) throw new Error("Refresh SciMentra to load Teacher Mentor.");
      return global.SciMentraTeacherMentor.open(context, selected, topic, {displayName: teacher});
    },
    available(context, selected = []) {
      const C = global.SciMentraMentorContract, data = global.SciMentraPreparedGeometry;
      if (!C || !data || !/6/.test(context.className || "") || !/math/i.test(context.subject || "") || C.norm(context.chapter) !== "basic geometrical ideas") return [];
      return data.lessons.filter(lesson => !selected.length || selected.some(t => C.norm(t) === C.norm(lesson.title)));
    }
  });
})(window);
