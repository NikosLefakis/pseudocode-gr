"""Pausing before statements: which lines, with which values."""
import pytest

import interactive
from interactive import InteractiveSession


def debug(source, breakpoints=(), stepping=True, resume_with=None, inputs=()):
    """Runs to the end, answering every pause. Returns (pauses, done event)."""
    events, inputs = [], list(inputs)

    def emit(event):
        events.append(event)
        if event["type"] == "paused":
            session.resume(*(resume_with or (stepping, breakpoints)))
        elif event["type"] == "input_request":
            session.provide_input(inputs.pop(0))

    session = InteractiveSession(source, emit, breakpoints, stepping)
    session.run()
    return [e for e in events if e["type"] == "paused"], events[-1]


def program(body, declarations="ΑΚΕΡΑΙΕΣ: x, i", after=""):
    return f"ΠΡΟΓΡΑΜΜΑ T\nΜΕΤΑΒΛΗΤΕΣ\n{declarations}\nΑΡΧΗ\n{body}\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ\n{after}"


def values(event):
    return {v["name"]: v.get("value", v.get("cells")) for v in event["variables"]}


def lines(pauses):
    return [p["line"] for p in pauses]


def test_pause_comes_before_the_statement_runs():
    pauses, done = debug(program("x <- 5\nx <- x + 1"))
    assert [(p["line"], values(p)["x"]) for p in pauses] == [(5, None), (6, "5")]
    assert done["success"] and values(done)["x"] == "6"


def test_for_pauses_at_every_check():
    pauses, _ = debug(program("ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 2\nx <- i\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ"))
    assert [(p["line"], p["check"]) for p in pauses] == [
        (5, "1 <= 2"), (6, None), (5, "2 <= 2"), (6, None), (5, "3 <= 2")]


def test_descending_for_shows_its_own_comparison():
    pauses, _ = debug(program("ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 1 ΜΕ_ΒΗΜΑ -1\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ"))
    assert [p["check"] for p in pauses] == ["1 >= 1", "0 >= 1"]


def test_while_pauses_at_every_check():
    pauses, _ = debug(program("x <- 1\nΟΣΟ x > 0 ΕΠΑΝΑΛΑΒΕ\nx <- x - 1\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ"))
    assert lines(pauses) == [5, 6, 7, 6]


def test_repeat_pauses_at_its_condition():
    pauses, _ = debug(program("x <- 0\nΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ\nx <- x + 1\nΜΕΧΡΙΣ_ΟΤΟΥ x = 2"))
    assert lines(pauses) == [5, 6, 7, 8, 7, 8]


def test_only_the_chosen_branch_is_visited():
    pauses, _ = debug(program("x <- 2\nΑΝ x = 1 ΤΟΤΕ\nΓΡΑΨΕ 1\nΑΛΛΙΩΣ_ΑΝ x = 2 ΤΟΤΕ\nΓΡΑΨΕ 2\nΑΛΛΙΩΣ\nΓΡΑΨΕ 3\nΤΕΛΟΣ_ΑΝ"))
    assert lines(pauses) == [5, 6, 8, 9]


def test_breakpoint_stops_every_time_the_line_is_reached():
    loop = program("ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 3\nx <- i\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ")
    pauses, _ = debug(loop, breakpoints={6}, stepping=False)
    assert [values(p)["i"] for p in pauses] == ["1", "2", "3"]


def test_breakpoint_removed_during_a_pause_is_ignored():
    loop = program("ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 3\nx <- i\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ")
    pauses, done = debug(loop, breakpoints={6}, stepping=False, resume_with=(False, ()))
    assert len(pauses) == 1 and done["success"]


def test_plain_run_never_pauses():
    pauses, done = debug(program("x <- 1"), stepping=False)
    assert pauses == [] and done["success"]


def test_subprogram_shows_its_own_variables():
    procedure = "ΔΙΑΔΙΚΑΣΙΑ Diplo(n)\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: n\nΑΡΧΗ\nn <- n * 2\nΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ"
    pauses, done = debug(program("x <- 4\nΚΑΛΕΣΕ Diplo(x)\nΓΡΑΨΕ x", after=procedure))
    assert [(p["scope"], values(p)) for p in pauses] == [
        ("", {"x": None, "i": None}), ("", {"x": "4", "i": None}),
        ("Diplo", {"n": "4"}), ("", {"x": "8", "i": None})]
    assert done["scope"] == ""


def test_arrays_constants_and_types():
    source = program("A[1] <- 7\nB[2,1] <- ΑΛΗΘΗΣ", "ΑΚΕΡΑΙΕΣ: A[3], C[2,2,2]\nΛΟΓΙΚΕΣ: B[2,1]")
    _, done = debug(source.replace("ΜΕΤΑΒΛΗΤΕΣ", "ΣΤΑΘΕΡΕΣ\nK = 3.5\nΜΕΤΑΒΛΗΤΕΣ"))
    shown = {v["name"]: v for v in done["variables"]}
    assert shown["K"] == {"name": "K", "type": None, "value": "3.5"}
    assert shown["A"] == {"name": "A", "type": "INT", "dims": [3], "cells": ["7", None, None]}
    assert shown["B"]["cells"] == [[None], ["ΑΛΗΘΗΣ"]]
    assert shown["C"]["dims"] == [2, 2, 2] and shown["C"]["cells"] is None


def test_large_values_are_shortened():
    _, done = debug(program("s <- 'α'\nΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 9\ns <- s & s\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ",
                            "ΑΚΕΡΑΙΕΣ: i, A[5000]\nΧΑΡΑΚΤΗΡΕΣ: s"), stepping=False)
    shown = {v["name"]: v for v in done["variables"]}
    assert len(shown["s"]["value"]) == 201 and len(shown["A"]["cells"]) == 30


def test_error_keeps_the_values_of_the_failing_subprogram():
    function = "ΣΥΝΑΡΤΗΣΗ F(n): ΑΚΕΡΑΙΑ\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: n\nΑΡΧΗ\nF <- 1 DIV n\nΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ"
    _, done = debug(program("ΓΡΑΨΕ F(0)", after=function), stepping=False)
    assert not done["success"] and done["scope"] == "F" and values(done)["n"] == "0"


def test_syntax_error_has_no_variables():
    _, done = debug("ΠΡΟΓΡΑΜΜΑ")
    assert not done["success"] and done["variables"] == []


def test_input_and_pauses_do_not_mix():
    pauses, done = debug(program("ΔΙΑΒΑΣΕ x\nΓΡΑΨΕ x"), inputs=["7"])
    assert lines(pauses) == [5, 6] and values(done)["x"] == "7"


def test_forgotten_pause_ends(monkeypatch):
    monkeypatch.setattr(interactive, "INPUT_TIMEOUT", 0.01)
    events = []
    InteractiveSession(program("x <- 1"), events.append, stepping=True).run()
    assert "πολλή ώρα" in events[-1]["error"]


@pytest.mark.parametrize("body", ["ΟΣΟ 1 = 1 ΕΠΑΝΑΛΑΒΕ\nx <- 1\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ"])
def test_cancel_stops_a_silent_loop(body):
    events = []
    session = InteractiveSession(program(body), events.append)
    session.cancel()
    session.run()
    assert events == []
