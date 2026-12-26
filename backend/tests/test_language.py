"""ΓΛΩΣΣΑ as taught in ΑΕΠΠ: accepted syntax and rejected mistakes."""
import pytest

import main
from interpreter import run_glossa
from interpreter.checker import BUILTIN_SIGNATURES
from interpreter.interpreter import BUILTINS
from interpreter.lexer import KEYWORDS

DECLARATIONS = """ΑΚΕΡΑΙΕΣ: x, y, i, A[5], B[2,3], C[2,3,4], D[N]
ΠΡΑΓΜΑΤΙΚΕΣ: r, R1[5]
ΧΑΡΑΚΤΗΡΕΣ: s
ΛΟΓΙΚΕΣ: f"""


def run(body, after="", inputs=()):
    source = (f"ΠΡΟΓΡΑΜΜΑ T\nΣΤΑΘΕΡΕΣ\nN = 3\nPI = 3.14\nΜΕΤΑΒΛΗΤΕΣ\n{DECLARATIONS}\nΑΡΧΗ\n{body}\n"
              f"ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ\n{after}")
    return run_glossa(source, list(inputs))


def select(case, value="5"):
    return f"x <- {value}\nΕΠΙΛΕΞΕ x\n{case}\nΓΡΑΨΕ 'ναι'\nΠΕΡΙΠΤΩΣΗ ΑΛΛΙΩΣ\nΓΡΑΨΕ 'όχι'\nΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ"


def subprogram(header, declarations, body):
    end = "ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ" if header.startswith("ΣΥΝΑΡΤΗΣΗ") else "ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ"
    return f"{header}\nΜΕΤΑΒΛΗΤΕΣ\n{declarations}\nΑΡΧΗ\n{body}\n{end}\n"


@pytest.mark.parametrize("body, expected", [
    # ΕΠΙΛΕΞΕ
    (select("ΠΕΡΙΠΤΩΣΗ 5"), "ναι"),
    (select("ΠΕΡΙΠΤΩΣΗ 5:"), "ναι"),
    (select("ΠΕΡΙΠΤΩΣΗ 1, 3..9"), "ναι"),
    (select("ΠΕΡΙΠΤΩΣΗ 1, 3..4"), "όχι"),
    (select("ΠΕΡΙΠΤΩΣΗ < 10"), "ναι"),
    (select("ΠΕΡΙΠΤΩΣΗ < 0, > 5"), "όχι"),
    (select("ΠΕΡΙΠΤΩΣΗ < 0, >= 5"), "ναι"),
    (select("ΠΕΡΙΠΤΩΣΗ N", value="3"), "ναι"),
    (select("ΠΕΡΙΠΤΩΣΗ -5..-1", value="-3"), "ναι"),
    (select("ΠΕΡΙΠΤΩΣΗ 'α'..'ω'").replace("x <- 5", "s <- 'β'").replace("ΕΠΙΛΕΞΕ x", "ΕΠΙΛΕΞΕ s"), "ναι"),
    # Συνέχεια γραμμής, συνένωση, κενή γραμμή
    ("x <- 1 +\n  & 2 +\n! σχόλιο\n& 3\nΓΡΑΨΕ x", "6"),
    ("ΓΡΑΨΕ 'α' & 'β'", "αβ"),
    # Πίνακες
    ("D[N] <- 7\nΓΡΑΨΕ D[3]", "7"),
    ("B[2,3] <- 1\nC[2,3,4] <- 2\nC[1,3,4] <- 3\nΓΡΑΨΕ B[2,3], C[2,3,4], C[1,3,4]", "1 2 3"),
    # Τελεστές
    ("ΓΡΑΨΕ ΨΕΥΔΗΣ Ή ΑΛΗΘΗΣ", "ΑΛΗΘΗΣ"),
    ("ΓΡΑΨΕ 1 ≤ 1, 1 ≥ 2, 1 ≠ 2", "ΑΛΗΘΗΣ ΨΕΥΔΗΣ ΑΛΗΘΗΣ"),
    ("ΓΡΑΨΕ -2^2", "-4"),
    ("ΓΡΑΨΕ (-2)^2, 2^-1, 2*-3, 2^3^2", "4 0.5 -6 512"),
    # Συναρτήσεις
    ("ΓΡΑΨΕ Α_Τ(-3.7), Α_Τ(-3), Α_Μ(-3.7)", "3.7 3 -3"),
    ("ΓΡΑΨΕ ΗΜ(30), ΗΜ(180), ΣΥΝ(90), ΣΥΝ(60), ΕΦ(45)", "0.5 0 0 0.5 1"),
    # Τύποι
    ("r <- 2\nr <- r / 4\nΓΡΑΨΕ r", "0.5"),
    ("x <- 2^3\nΓΡΑΨΕ x", "8"),
    ("f <- 3 > 2 ΚΑΙ ΟΧΙ ΨΕΥΔΗΣ\nΓΡΑΨΕ f", "ΑΛΗΘΗΣ"),
])
def test_accepted(body, expected):
    result = run(body)
    assert result["success"], result["error"]
    assert result["output"].strip() == expected


def test_write_without_values_prints_an_empty_line():
    assert run("ΓΡΑΨΕ 1\nΓΡΑΨΕ\nΓΡΑΨΕ 2")["output"] == "1\n\n2\n"


@pytest.mark.parametrize("call", ["ΚΑΛΕΣΕ P", "ΚΑΛΕΣΕ P()"])
@pytest.mark.parametrize("header", ["ΔΙΑΔΙΚΑΣΙΑ P", "ΔΙΑΔΙΚΑΣΙΑ P()"])
def test_procedure_without_parameters(call, header):
    result = run(call, f"{header}\nΑΡΧΗ\nΓΡΑΨΕ 1\nΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ")
    assert result["output"] == "1\n", result["error"]


@pytest.mark.parametrize("body, message, line", [
    ("x <- 1\nq <- 1",                       "Μη δηλωμένη μεταβλητή: 'q'", 12),
    ("ΓΡΑΨΕ q",                              "Μη δηλωμένη μεταβλητή: 'q'", 11),
    ("ΔΙΑΒΑΣΕ q",                            "Μη δηλωμένη μεταβλητή: 'q'", 11),
    ("ΓΙΑ q ΑΠΟ 1 ΜΕΧΡΙ 2\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ", "Μη δηλωμένη μεταβλητή: 'q'", 11),
    ("N <- 1",                               "σταθερά 'N' δεν μπορεί", 11),
    ("ΔΙΑΒΑΣΕ N",                            "σταθερά 'N' δεν μπορεί", 11),
    ("x <- 3.5",                             "δεν δέχεται τιμή τύπου ΠΡΑΓΜΑΤΙΚΗ", 11),
    ("x <- 6 / 2",                           "Χρησιμοποίησε DIV", 11),
    ("x <- 'α'",                             "δεν δέχεται τιμή τύπου ΧΑΡΑΚΤΗΡΑΣ", 11),
    ("s <- 1",                               "δεν δέχεται τιμή τύπου ΑΚΕΡΑΙΑ", 11),
    ("A[1] <- 1.5",                          "'A' είναι ΑΚΕΡΑΙΑ", 11),
    ("x <- 2^(0-1)",                         "'x' είναι ΑΚΕΡΑΙΑ", 11),
    ("ΑΝ ΨΕΥΔΗΣ ΤΟΤΕ\nx <- 'α'\nΤΕΛΟΣ_ΑΝ",   "δεν δέχεται", 12),
    ("ΑΝ 1 ΤΟΤΕ\nΤΕΛΟΣ_ΑΝ",                  "συνθήκη πρέπει να είναι λογική", 11),
    ("ΓΡΑΨΕ 1 = 'α'",                        "Δεν συγκρίνεται", 11),
    ("ΓΡΑΨΕ ΑΛΗΘΗΣ < ΨΕΥΔΗΣ",                "μόνο με = και <>", 11),
    ("ΓΡΑΨΕ 1 ΚΑΙ ΑΛΗΘΗΣ",                   "μόνο λογικές τιμές", 11),
    ("ΓΡΑΨΕ 'α' * 2",                        "δέχεται αριθμούς", 11),
    ("ΓΡΑΨΕ A",                              "χρειάζεται δείκτες", 11),
    ("ΓΡΑΨΕ x[1]",                           "δεν είναι πίνακας", 11),
    ("ΓΡΑΨΕ B[1]",                           "2 διαστάσεις", 11),
    ("ΓΡΑΨΕ A[1.5]",                         "πρέπει να είναι ακέραιοι", 11),
    ("ΓΡΑΨΕ x",                              "'x' χρησιμοποιείται πριν πάρει τιμή", 11),
    ("ΓΡΑΨΕ B[1,2]",                         "B[1,2] χρησιμοποιείται πριν πάρει τιμή", 11),
    ("C[1,3,5] <- 1",                        "Εκτός ορίων πίνακα 'C': C[1,3,5]", 11),
    ("A[0] <- 1",                            "Εκτός ορίων", 11),
    ("ΓΡΑΨΕ ΕΦ(90)",                         "δεν ορίζεται", 11),
    ("ΓΡΑΨΕ Τ_Ρ('α')",                       "δέχεται", 11),
    ("ΓΡΑΨΕ Τ_Ρ(1, 2)",                      "χρειάζονται 1, δόθηκαν 2", 11),
    ("ΓΡΑΨΕ Lathos(1)",                      "Άγνωστη συνάρτηση", 11),
    ("ΚΑΛΕΣΕ Lathos",                        "Άγνωστη διαδικασία", 11),
    ("ΕΠΙΣΤΡΕΦΕ 1",                          "μόνο μέσα σε υποπρόγραμμα", 11),
    ("x <- 1 +",                             "δεν είναι ολοκληρωμένη", 11),
    (select("ΠΕΡΙΠΤΩΣΗ 'α'"),                "ΠΕΡΙΠΤΩΣΗ είναι τύπου", 13),
])
def test_rejected_with_message_and_line(body, message, line):
    result = run(body)
    assert not result["success"]
    assert message in result["error"]
    assert result["error_line"] == line


@pytest.mark.parametrize("declaration, message", [
    ("ΑΚΕΡΑΙΕΣ: a, A",         "δύο φορές"),
    ("ΑΚΕΡΑΙΕΣ: A[0]",         "θετικός ακέραιος"),
    ("ΑΚΕΡΑΙΕΣ: A[M]",         "θετικός ακέραιος"),
    ("ΑΚΕΡΑΙΕΣ: A[PI]",        "θετικός ακέραιος"),
])
def test_rejected_declarations(declaration, message):
    result = run_glossa(f"ΠΡΟΓΡΑΜΜΑ T\nΣΤΑΘΕΡΕΣ\nPI = 3.14\nΜΕΤΑΒΛΗΤΕΣ\n{declaration}\nΑΡΧΗ\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ")
    assert message in result["error"]


@pytest.mark.parametrize("body, after, message", [
    ("x <- 1\nΚΑΛΕΣΕ P(x)", "ΔΙΑΔΙΚΑΣΙΑ P(n)\nΑΡΧΗ\nΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ", "παράμετρος 'n'"),
    ("x <- 1\nΚΑΛΕΣΕ P", "ΔΙΑΔΙΚΑΣΙΑ P\nΑΡΧΗ\nΓΡΑΨΕ x\nΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ", "Μη δηλωμένη μεταβλητή: 'x'"),
    ("ΚΑΛΕΣΕ P('α')", subprogram("ΔΙΑΔΙΚΑΣΙΑ P(n)", "ΑΚΕΡΑΙΕΣ: n", "n <- 1"), "περιμένει τιμή τύπου ΑΚΕΡΑΙΑ"),
    ("ΚΑΛΕΣΕ P(x)", subprogram("ΔΙΑΔΙΚΑΣΙΑ P(n)", "ΠΡΑΓΜΑΤΙΚΕΣ: n", "n <- 1.5"), "περιμένει τιμή τύπου ΠΡΑΓΜΑΤΙΚΗ"),
    ("ΚΑΛΕΣΕ P(x)", subprogram("ΔΙΑΔΙΚΑΣΙΑ P(n)", "ΑΚΕΡΑΙΕΣ: n[5]", "n[1] <- 1"), "περιμένει πίνακα"),
    ("ΚΑΛΕΣΕ P(R1)", subprogram("ΔΙΑΔΙΚΑΣΙΑ P(n)", "ΑΚΕΡΑΙΕΣ: n[5]", "n[1] <- 1"), "περιμένει πίνακα"),
    ("ΓΡΑΨΕ F(1)", subprogram("ΣΥΝΑΡΤΗΣΗ F(n): ΑΚΕΡΑΙΑ", "ΑΚΕΡΑΙΕΣ: n", "n <- 1"), "χωρίς να πάρει τιμή"),
    ("ΓΡΑΨΕ F(1)", subprogram("ΣΥΝΑΡΤΗΣΗ F(n): ΑΚΕΡΑΙΑ", "ΑΚΕΡΑΙΕΣ: n", "F <- 'α'"), "δεν δέχεται"),
    ("ΚΑΛΕΣΕ F(1)", subprogram("ΣΥΝΑΡΤΗΣΗ F(n): ΑΚΕΡΑΙΑ", "ΑΚΕΡΑΙΕΣ: n", "F <- 1"), "μέσα σε έκφραση"),
    ("x <- P(1)", subprogram("ΔΙΑΔΙΚΑΣΙΑ P(n)", "ΑΚΕΡΑΙΕΣ: n", "n <- 1"), "καλείται με ΚΑΛΕΣΕ"),
    ("x <- 1", subprogram("ΣΥΝΑΡΤΗΣΗ ΗΜ(n): ΑΚΕΡΑΙΑ", "ΑΚΕΡΑΙΕΣ: n", "ΗΜ <- 1"), "ενσωματωμένης"),
])
def test_rejected_subprogram_use(body, after, message):
    assert message in run(body, after)["error"]


def test_procedure_gives_value_to_unset_variables():
    read = subprogram("ΔΙΑΔΙΚΑΣΙΑ Eisodos(a, P)", "ΑΚΕΡΑΙΕΣ: a, P[5]", "ΔΙΑΒΑΣΕ a, P[2]")
    result = run("ΚΑΛΕΣΕ Eisodos(x, A)\nΓΡΑΨΕ x, A[2]", read, ["4", "5"])
    assert result["output"] == "4 5\n", result["error"]


def test_integer_argument_fits_real_function_parameter():
    half = subprogram("ΣΥΝΑΡΤΗΣΗ Miso(n): ΠΡΑΓΜΑΤΙΚΗ", "ΠΡΑΓΜΑΤΙΚΕΣ: n", "Miso <- n / 2")
    assert run("x <- 3\nΓΡΑΨΕ Miso(x)", half)["output"] == "1.5\n"


@pytest.mark.parametrize("target, typed, expected", [
    ("s", "007", "007"),
    ("s", "ΑΛΗΘΗΣ", "ΑΛΗΘΗΣ"),
    ("x", " 7 ", "7"),
    ("r", "2,5", "2.5"),
    ("r", "3", "3"),
])
def test_input_follows_the_declared_type(target, typed, expected):
    assert run(f"ΔΙΑΒΑΣΕ {target}\nΓΡΑΨΕ {target}", inputs=[typed])["output"].strip() == expected


@pytest.mark.parametrize("target, typed", [("x", "2.5"), ("x", "α"), ("x", ""), ("r", "nan"), ("r", "inf")])
def test_input_of_wrong_type_is_reported(target, typed):
    result = run(f"ΔΙΑΒΑΣΕ {target}", inputs=[typed])
    assert "δεν ταιριάζει" in result["error"] and result["error_line"] == 11


def test_checker_knows_every_callable_builtin():
    assert set(BUILTIN_SIGNATURES) == set(BUILTINS) - set(KEYWORDS)


@pytest.mark.parametrize("example", main.EXAMPLES, ids=lambda e: e["id"])
def test_bundled_examples_run(example):
    result = run_glossa(example["code"], example["inputs"])
    assert result["success"], result["error"]


@pytest.mark.parametrize("header, expected", [
    ("ΑΠΟ 1 ΜΕΧΡΙ 3", "4"),
    ("ΑΠΟ 5 ΜΕΧΡΙ 1", "5"),
    ("ΑΠΟ 1 ΜΕΧΡΙ 6 ΜΕ_ΒΗΜΑ 2", "7"),
    ("ΑΠΟ 3 ΜΕΧΡΙ 1 ΜΕ_ΒΗΜΑ -1", "0"),
    ("ΑΠΟ 1 ΜΕΧΡΙ 1", "2"),
])
def test_for_counter_keeps_the_value_that_ended_the_loop(header, expected):
    assert run(f"ΓΙΑ i {header}\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ\nΓΡΑΨΕ i")["output"].strip() == expected
