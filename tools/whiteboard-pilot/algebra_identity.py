"""Curated Manim pilot: visual proof of (a+b)^2, with no generated code execution."""
from manim import (
    Scene, Text, Square, Rectangle, VGroup, MathTex,
    Create, FadeIn, Write, BLUE_D, GREEN_D, GOLD_D,
    BLACK, WHITE, UP, DOWN, LEFT, RIGHT, config,
)

config.background_color = WHITE


class AlgebraIdentity(Scene):
    def construct(self):
        # a=2, b=1 visual scale; algebraic labels retain generality.
        a, b = 2.4, 1.2
        heading = Text("SciMentra | Algebraic identities", color=BLACK, font_size=34).to_edge(UP)
        outline = Square(side_length=a+b, color=BLACK).shift(LEFT*2.5)
        origin = outline.get_corner(UP+LEFT)
        cells = VGroup(
            Square(side_length=a, color=BLACK, fill_color=BLUE_D, fill_opacity=.23)
                .move_to(origin + RIGHT*a/2 + DOWN*a/2),
            Rectangle(width=b, height=a, color=BLACK, fill_color=GOLD_D, fill_opacity=.23)
                .move_to(origin + RIGHT*(a+b/2) + DOWN*a/2),
            Rectangle(width=a, height=b, color=BLACK, fill_color=GOLD_D, fill_opacity=.23)
                .move_to(origin + RIGHT*a/2 + DOWN*(a+b/2)),
            Square(side_length=b, color=BLACK, fill_color=GREEN_D, fill_opacity=.23)
                .move_to(origin + RIGHT*(a+b/2) + DOWN*(a+b/2)),
        )
        top = MathTex("a+b", color=BLACK).next_to(outline, UP)
        left = MathTex("a+b", color=BLACK).next_to(outline, LEFT)
        labels = VGroup(*[MathTex(s, color=BLACK).move_to(cell)
                          for s, cell in zip(["a^2", "ab", "ab", "b^2"], cells)])
        equation = VGroup(
            MathTex("(a+b)^2", color=BLACK),
            MathTex("=a^2+ab+ab+b^2", color=BLACK),
            MathTex("=a^2+2ab+b^2", color=BLACK),
        ).arrange(DOWN, aligned_edge=LEFT, buff=.55).scale(.78).shift(RIGHT*2.65)
        self.play(Write(heading), Create(outline), Write(top), Write(left))
        self.wait(1)
        for cell, label in zip(cells, labels):
            self.play(FadeIn(cell), Write(label))
            self.wait(.6)
        for line in equation:
            self.play(Write(line))
            self.wait(1)
        self.wait(2)
