"""Render synthetic PDF QA pages and verify text/bounds; never opens live records."""
from pathlib import Path
import re
import pymupdf

folder = Path(__file__).resolve().parent.parent / "out" / "smpe-qa"
for name in ("completed-smpe", "long-answer-smpe"):
    doc = pymupdf.open(folder / (name + ".pdf"))
    text = " ".join(" ".join(page.get_text().split()) for page in doc)
    for value in ("Student Medical & Physical Examination", "SMPE-TEST-001", "PAT-TEST-001",
                  "Personal Background", "Medical History", "Vital Signs and Physical Assessment",
                  "Female", "158", "120/80", "Clinic Review", "Synthetic Reviewer",
                  "Confidential patient record.", "25. Delayed menstruation"):
        assert value in text, (name, "missing text", value)
    assert "26. " not in text
    assert len(re.findall(r"\bPage \d+ of \d+\b", text)) == len(doc), (name, "page numbering")
    if name == "long-answer-smpe":
        assert text.count("TEST ONLY - Full patient answer, no clipping.") == 275, "Long answers lost or clipped"
        assert text.count("TEST ONLY - Review explanation remains readable and complete.") == 30, "Review notes lost"
    for index, page in enumerate(doc):
        for word in page.get_text("words"):
            x0, y0, x1, y1 = word[:4]
            assert x0 >= 25 and x1 <= page.rect.width - 25, (name, index + 1, "horizontal clipping", word)
            assert y0 >= 20 and y1 <= page.rect.height - 12, (name, index + 1, "vertical clipping", word)
        page.get_pixmap(dpi=110).save(folder / (name + "-page-" + str(index + 1) + ".png"))
    print(name + ": " + str(len(doc)) + " A4 pages, text complete, bounds valid, PNGs rendered.")
