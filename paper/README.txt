ScholarLink LaTeX source package

Main file: scholarlink_paper_en.tex
Compiler: pdfLaTeX (TeX Live or MiKTeX)

Compile from this directory:
  pdflatex -synctex=1 -interaction=nonstopmode -halt-on-error scholarlink_paper_en.tex
  pdflatex -synctex=1 -interaction=nonstopmode -halt-on-error scholarlink_paper_en.tex

Overleaf: upload ScholarLink_LaTeX_Source.zip as a new project, select
scholarlink_paper_en.tex as the main document, and use pdfLaTeX.

The archive includes the main source, the official ICML 2026 style, and all
figure assets. References and the TikZ workflow are embedded in the source.
No external bibliography file or image-generation step is required.

In the repository, generate_paper_figures.py can regenerate the ablation
figure from ../results/ablation_report.json; it is not needed to compile
the paper and is not included in the source archive.
