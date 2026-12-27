"""Τα κουτιά του διαγράμματος ροής και το κείμενο μέσα τους."""
import pytest
from fastapi.testclient import TestClient

import main
from flowchart import MAX_BLOCKS, flowcharts, text
from interpreter import compile_glossa

client = TestClient(main.app)


def source(body, after=""):
    return (f"ΠΡΟΓΡΑΜΜΑ T\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: x, y, i, Π[3]\nΛΟΓΙΚΕΣ: λ\nΧΑΡΑΚΤΗΡΕΣ: s\nΑΡΧΗ\n{body}\n"
            f"ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ\n{after}")


def boxes(body):
    return flowcharts(compile_glossa(source(body)))[0]["blocks"]


def box(shape, label, **branches):
    return {"shape": shape, "text": label, **branches}


@pytest.mark.parametrize("target, expression", [
    ("x", "(x + 1) * 2 - (y - (x - 1))"), ("x", "x DIV 2 * (y MOD 3)"), ("x", "2 ^ 3 ^ 2"), ("x", "(2 ^ 3) ^ 2"),
    ("x", "-2 ^ 2"), ("x", "(-2) ^ 2"), ("x", "Π[x + 1]"), ("x", "Α_Μ(2.5 * 2)"),
    ("λ", "ΟΧΙ (x = 1 Ή λ) ΚΑΙ (y > 2 Ή ΑΛΗΘΗΣ)"), ("λ", "ΟΧΙ x = 1 ΚΑΙ λ"), ("s", "'α' & \"ο'β\""),
])
def test_an_expression_keeps_its_meaning_and_only_the_needed_parentheses(target, expression):
    program = compile_glossa(source(f"{target} <- {expression}"))
    assert text(program.body[0].value) == expression


def test_simple_statements():
    assert boxes("ΔΙΑΒΑΣΕ x, Π[1]\ny <- x\nΓΡΑΨΕ 'y=', y") == [
        box("io", "ΔΙΑΒΑΣΕ x, Π[1]"), box("process", "y ← x"), box("io", "ΓΡΑΨΕ 'y=', y")]


def test_for_is_written_with_its_test_and_its_step():
    assert boxes("ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 3\nΓΡΑΨΕ i\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ") == [
        box("process", "i ← 1"), box("while", "i <= 3", body=[box("io", "ΓΡΑΨΕ i"), box("process", "i ← i + 1")])]
    assert boxes("ΓΙΑ i ΑΠΟ 9 ΜΕΧΡΙ 1 ΜΕ_ΒΗΜΑ -2\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ")[1] == box(
        "while", "i >= 1", body=[box("process", "i ← i - 2")])
    assert boxes("ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 9 ΜΕ_ΒΗΜΑ x\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ")[1]["text"] == "i έως 9"


def test_select_becomes_a_chain_of_questions():
    chain = boxes("ΕΠΙΛΕΞΕ x\nΠΕΡΙΠΤΩΣΗ 1, 2\ny <- 1\nΠΕΡΙΠΤΩΣΗ 3..5\ny <- 2\nΠΕΡΙΠΤΩΣΗ > 9\ny <- 3\n"
                  "ΠΕΡΙΠΤΩΣΗ ΑΛΛΙΩΣ\ny <- 4\nΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ")
    seen = []
    while chain[0]["shape"] == "if":
        seen.append(chain[0]["text"])
        chain = chain[0]["no"]
    assert seen == ["x = 1 Ή x = 2", "x >= 3 ΚΑΙ x <= 5", "x > 9"]
    assert chain == [box("process", "y ← 4")]


def test_every_subprogram_gets_its_own_chart():
    after = "ΣΥΝΑΡΤΗΣΗ Φ(α): ΑΚΕΡΑΙΑ\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: α\nΑΡΧΗ\nΦ <- α\nΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ"
    reply = client.post("/api/flowchart", json={"code": source("x <- Φ(1)", after)}).json()
    assert [chart["name"] for chart in reply["charts"]] == ["T", "Φ"] and reply["error"] is None


def test_mistakes_and_huge_programs_get_a_message():
    wrong = client.post("/api/flowchart", json={"code": source("x <-")}).json()
    assert wrong["charts"] == [] and wrong["error_line"] == 7
    huge = client.post("/api/flowchart", json={"code": source("x <- 1\n" * (MAX_BLOCKS + 1))}).json()
    assert huge["charts"] == [] and "πολύ μεγάλο" in huge["error"]


def test_many_nested_questions_do_not_break_the_reply():
    body = "ΑΝ x = 0 ΤΟΤΕ\n" + "ΑΛΛΙΩΣ_ΑΝ x = 1 ΤΟΤΕ\n" * (MAX_BLOCKS - 1) + "ΤΕΛΟΣ_ΑΝ"
    assert client.post("/api/flowchart", json={"code": source(body)}).status_code == 200


@pytest.mark.parametrize("example", main.EXAMPLES, ids=lambda e: str(e["id"]))
def test_every_example_has_a_chart(example):
    assert flowcharts(compile_glossa(example["code"]))[0]["blocks"]
