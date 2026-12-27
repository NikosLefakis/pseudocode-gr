"""Ο πίνακας τιμών: ποια εντολή άλλαξε τι, με τη σειρά που έγινε."""
import pytest

import value_table
from interactive import InteractiveSession


def table(source, inputs=()):
    """Οι γραμμές του πίνακα από όλα τα μηνύματα, και αν γέμισε."""
    events, inputs = [], list(inputs)

    def emit(event):
        events.append(event)
        if event["type"] == "input_request":
            session.provide_input(inputs.pop(0))

    session = InteractiveSession(source, emit)
    session.run()
    return [row for e in events for row in e.get("table", [])], events[-1]["table_full"]


def rows(body, declarations="ΑΚΕΡΑΙΕΣ: x, i, Π[3], Τ[2,2]", after="", inputs=()):
    source = f"ΠΡΟΓΡΑΜΜΑ T\nΜΕΤΑΒΛΗΤΕΣ\n{declarations}\nΑΡΧΗ\n{body}\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ\n{after}"
    return [(r["line"], r["scope"], r["values"], r["output"]) for r in table(source, inputs)[0]]


def test_only_what_changed_is_written():
    assert rows("x <- 5\nx <- 5\ni <- x + 1\nΓΡΑΨΕ i") == [
        (5, "", {"x": "5"}, ""), (7, "", {"i": "6"}, ""), (8, "", {}, "6\n")]


def test_the_counter_belongs_to_the_for_line():
    assert rows("ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 2\nx <- i * 10\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ") == [
        (5, "", {"i": "1"}, ""), (6, "", {"x": "10"}, ""),
        (5, "", {"i": "2"}, ""), (6, "", {"x": "20"}, ""), (5, "", {"i": "3"}, "")]


def test_input_and_array_cells():
    assert rows("ΔΙΑΒΑΣΕ x, Π[2]\nΤ[1,2] <- x", inputs=["7", "8"]) == [
        (5, "", {"x": "7", "Π[2]": "8"}, ""), (6, "", {"Τ[1,2]": "7"}, "")]


FUNCTION = "ΣΥΝΑΡΤΗΣΗ Διπλό(ν): ΑΚΕΡΑΙΑ\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: ν\nΑΡΧΗ\nΔιπλό <- 2 * ν\nΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ"


def test_a_call_shows_its_arguments_its_result_and_then_the_caller():
    assert rows("x <- Διπλό(4)", after=FUNCTION) == [
        (5, "Διπλό", {"ν": "4"}, ""), (11, "Διπλό", {"Διπλό": "8"}, ""), (5, "", {"x": "8"}, "")]


def test_output_belongs_to_the_line_that_writes_it():
    assert rows("ΓΡΑΨΕ Διπλό(4)", after=FUNCTION)[-1] == (5, "", {}, "8\n")


def test_procedure_changes_reach_the_caller():
    procedure = "ΔΙΑΔΙΚΑΣΙΑ Αύξηση(α)\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: α\nΑΡΧΗ\nα <- α + 1\nΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ"
    assert rows("x <- 1\nΚΑΛΕΣΕ Αύξηση(x)", after=procedure) == [
        (5, "", {"x": "1"}, ""), (6, "Αύξηση", {"α": "1"}, ""), (12, "Αύξηση", {"α": "2"}, ""), (6, "", {"x": "2"}, "")]


def test_an_error_keeps_the_rows_before_it():
    assert rows("x <- 5\ni <- x DIV 0") == [(5, "", {"x": "5"}, "")]


LOOP = "ΠΡΟΓΡΑΜΜΑ T\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: i, Π[100,100]\nΑΡΧΗ\nΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 5000\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ"


@pytest.mark.parametrize("source", [LOOP, LOOP.replace(", Π[100,100]", "")], ids=["big array", "many rows"])
def test_a_big_loop_fills_the_table_and_still_finishes(source):
    written, full = table(source)
    assert full and 0 < len(written) <= value_table.MAX_ROWS
