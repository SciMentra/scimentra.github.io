/* Worked examples for the Phase 2 visual teaching player. Lesson content is independent of rendering. */
(function (global) {
  "use strict";
  const step = (content, say) => ({ content, say });
  global.SciMentraMathLessons = Object.freeze({
    fractions: { title: "Adding fractions", steps: [
      step("Adding Unlike Fractions", "Let us add two fractions with different denominators."),
      step("\\frac{1}{2} + \\frac{1}{3}", "We have one half plus one third. First, we need a common denominator."),
      step("LCM of 2 and 3 = 6", "The least common multiple of two and three is six."),
      step("\\frac{1}{2} = \\frac{1 × 3}{2 × 3} = \\frac{3}{6}", "We multiply the numerator and denominator of one half by three. This gives three sixths, with the same value."),
      step("\\frac{1}{3} = \\frac{1 × 2}{3 × 2} = \\frac{2}{6}", "We multiply the numerator and denominator of one third by two. This gives two sixths."),
      step("\\frac{3}{6} + \\frac{2}{6} = \\frac{3 + 2}{6}", "The denominators are now equal. We add the numerators and keep the denominator six."),
      step("\\frac{1}{2} + \\frac{1}{3} = \\frac{5}{6}", "Our answer is five sixths. Remember, we do not add the denominators.")
    ] },
    algebra: { title: "Solving an equation", steps: [
      step("Solving a Linear Equation", "Let us solve an equation by doing the same operation on both sides."),
      step("2x + 5 = 17", "We begin with two x plus five equals seventeen."),
      step("2x + 5 − 5 = 17 − 5", "Subtract five from both sides to keep the equation balanced."),
      step("2x = 12", "The fives cancel on the left. Seventeen minus five is twelve."),
      step("\\frac{2x}{2} = \\frac{12}{2}", "Now divide both sides by two."),
      step("x = 6", "We obtain x equals six."),
      step("Check: 2 × 6 + 5 = 17", "Substitute six into the original equation. Twelve plus five is seventeen, so the solution is correct.")
    ] },
    roots: { title: "Square and cube roots", steps: [
      step("Square and Cube Roots", "Let us connect powers with square roots and cube roots."),
      step("5^{2} = 5 × 5 = 25", "Five squared means five times five, which is twenty-five."),
      step("\\sqrt{25} = 5", "The square root symbol gives the non-negative number whose square is twenty-five. That number is five."),
      step("\\sqrt{9 + 16} = \\sqrt{25} = 5", "The bar covers the whole expression nine plus sixteen. We add inside the root first, then take the square root."),
      step("3^{3} = 3 × 3 × 3 = 27", "Three cubed means three multiplied by itself three times, giving twenty-seven."),
      step("\\sqrt[3]{27} = 3", "The small three on the radical tells us to find the cube root. The cube root of twenty-seven is three."),
      step("x^{2} = 25  gives  x = ±5", "Notice the distinction. Solving x squared equals twenty-five gives two solutions, positive five and negative five.")
    ] },
    powers: { title: "Laws of exponents", steps: [
      step("Powers and Exponents", "Let us work with powers and two useful laws of exponents."),
      step("2^{3} = 2 × 2 × 2 = 8", "The exponent three tells us to use three factors of two. Their product is eight."),
      step("2^{3} × 2^{2} = 2^{3+2}", "When multiplying powers with the same base, we add the exponents."),
      step("2^{3+2} = 2^{5} = 32", "Three plus two is five. Two to the fifth power is thirty-two."),
      step("\\frac{2^{5}}{2^{2}} = 2^{5−2} = 2^{3} = 8", "When dividing powers with the same nonzero base, we subtract the denominator's exponent from the numerator's exponent."),
      step("2^{−3} = \\frac{1}{2^{3}} = \\frac{1}{8}", "A negative exponent gives a reciprocal. Two to the power negative three equals one over eight.")
    ] },
    quadratic: { title: "Quadratic formula", steps: [
      step("A Quadratic Worked Example", "Let us solve a quadratic equation using the quadratic formula."),
      step("x^{2} − 5x + 6 = 0", "We have x squared minus five x plus six equals zero."),
      step("a = 1;  b = −5;  c = 6", "The coefficients are a equals one, b equals negative five, and c equals six."),
      step("x = \\frac{−b ± \\sqrt{b^{2} − 4ac}}{2a}", "The quadratic formula is negative b, plus or minus the square root of b squared minus four a c, all divided by two a."),
      step("x = \\frac{5 ± \\sqrt{25 − 24}}{2}", "Substitute the coefficients carefully. The discriminant becomes twenty-five minus twenty-four."),
      step("x = \\frac{5 ± 1}{2}", "The square root of one is one."),
      step("x = \\frac{6}{2} = 3  or  x = \\frac{4}{2} = 2", "The plus sign gives three, and the minus sign gives two."),
      step("Check: 3^{2} − 5 × 3 + 6 = 0", "For x equals three, nine minus fifteen plus six is zero."),
      step("Check: 2^{2} − 5 × 2 + 6 = 0", "For x equals two, four minus ten plus six is also zero.")
    ] },
    physics: { title: "Average speed", steps: [
      step("Average Speed", "Let us find average speed using a fraction."),
      step("Distance = 120 m;  Time = 10 s", "An object travels one hundred and twenty metres in ten seconds."),
      step("Speed = \\frac{Distance}{Time}", "Average speed equals the total distance divided by the total time."),
      step("Speed = \\frac{120 m}{10 s}", "Substitute the distance in metres and the time in seconds."),
      step("Speed = 12 m/s", "We obtain twelve metres per second."),
      step("Check: 12 × 10 = 120 m", "At this constant speed, in ten seconds the object covers one hundred and twenty metres.")
    ] },
    chemistry: { title: "Chemical notation", steps: [
      step("Chemical Formulae", "Let us read chemical subscripts and balance a simple equation."),
      step("Water: H_{2}O", "The subscript two applies to hydrogen. A water molecule contains two hydrogen atoms and one oxygen atom."),
      step("Carbon dioxide: CO_{2}", "In carbon dioxide, the subscript two applies to oxygen."),
      step("2H_{2} + O_{2} → 2H_{2}O", "Two hydrogen molecules react with one oxygen molecule to form two water molecules."),
      step("Hydrogen: 4 atoms on each side", "There are four hydrogen atoms on the left and four on the right."),
      step("Oxygen: 2 atoms on each side", "There are two oxygen atoms on each side. The equation is balanced.")
    ] },
    biology: { title: "The living cell", steps: [
      step("The Living Cell", "Let us review three important ideas about cells."),
      step("The cell is the basic unit of life.", "The cell is the basic structural and functional unit of life."),
      step("The nucleus contains genetic material.", "In a eukaryotic cell, the nucleus contains genetic material."),
      step("The membrane controls movement of substances.", "The cell membrane regulates the movement of substances into and out of the cell.")
    ] },
    alphabet: { title: "Letters and symbols", steps: [
      step("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "These are the capital letters of the English alphabet."),
      step("abcdefghijklmnopqrstuvwxyz", "These are the small letters of the English alphabet."),
      step("0123456789", "Here are the ten decimal digits."),
      step("+ − × ÷ = ≠ < > ≤ ≥ ≈ ±", "These are arithmetic and comparison symbols."),
      step("( ) [ ] { } . , : ; ! ? % °", "Here are brackets, punctuation marks and scientific symbols."),
      step("π θ α β Δ √ ∞ →", "Here are Greek letters and other mathematical symbols."),
      step("x^{2} + y^{3}; H_{2}O; CO_{2}", "Observe the raised powers and the lowered chemical subscripts.")
    ] }
  });
})(typeof window !== "undefined" ? window : globalThis);
