"""Οι λέξεις-κλειδιά γράφονται με πεζά ή κεφαλαία, με ή χωρίς τόνους."""
import pytest

from interpreter import run_glossa
from interpreter.lexer import KEYWORDS, Lexer
from interpreter.words import plain_upper

ACCENTED = """πρόγραμμα Δοκιμή
σταθερές
  Κ = 2
μεταβλητές
  ακέραιες: i, x, Π[3]
  λογικές: ok
  χαρακτήρες: s
αρχή
  διάβασε x, ok
  για i από 1 μέχρι 3 με_βήμα 2
    Π[i] <- i mod Κ
  τέλος_επανάληψης
  όσο x > 3 επανάλαβε
    x <- x - 1
  τέλος_επανάληψης
  αρχή_επανάληψης
    x <- x + 1
  μέχρις_ότου x >= 6
  αν x = 6 και όχι (ok = ψευδής) τότε
    γράψε 'Έξι', Τριπλό(x)
  αλλιώς_αν x = 7 ή x = 8 τότε
    γράψε 'άλλο'
  αλλιώς
    γράψε 'τίποτα'
  τέλος_αν
  επίλεξε x
    περίπτωση 6
      κάλεσε Δείξε(x)
  τέλος_επιλογών
  γράψε μήκος('αβγ')
τέλος_προγράμματος

συνάρτηση Τριπλό(ν): ακέραια
μεταβλητές
  ακέραιες: ν
αρχή
  Τριπλό <- 3 * ν
τέλος_συνάρτησης

διαδικασία Δείξε(ν)
μεταβλητές
  ακέραιες: ν
αρχή
  γράψε ν
τέλος_διαδικασίας
"""


def output(code, inputs=()):
    result = run_glossa(code, list(inputs))
    assert result["error"] is None
    return result["output"].split()


def program(declarations, body, name="Τ"):
    return f"ΠΡΟΓΡΑΜΜΑ {name}\n{declarations}\nΑΡΧΗ\n{body}\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ"


@pytest.mark.parametrize("keyword", KEYWORDS)
@pytest.mark.parametrize("write", [str.lower, str.upper, str.capitalize])
def test_every_keyword_in_any_case(keyword, write):
    assert Lexer(write(keyword)).tokenize()[0].type == KEYWORDS[keyword]


@pytest.mark.parametrize("write", [str, plain_upper, lambda code: plain_upper(code).lower()],
                         ids=["accented", "upper", "lower"])
def test_whole_program_in_any_case(write):
    printed = output(write(ACCENTED), ["5", "αληθής"])
    assert [plain_upper(word) for word in printed] == ["ΕΞΙ", "18", "6", "3"]


@pytest.mark.parametrize("code", [
    program("ΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: αρχή, βήμα[2]", "αρχή <- 4\nβήμα[1] <- Αρχή + 1\nΓΡΑΨΕ βήμα[1]"),
    program("ΣΤΑΘΕΡΕΣ\nβήμα = 5", "ΓΡΑΨΕ βήμα"),
    program("", "γράψε 5", name="Αρχή"),
    program("", "ΓΡΑΨΕ Μήκος(4)") + "\nΣΥΝΑΡΤΗΣΗ Μήκος(χ): ΑΚΕΡΑΙΑ\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: χ\nΑΡΧΗ\nΜήκος <- χ + 1\nΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ",
])
def test_accented_names_the_program_declares_stay_names(code):
    assert output(code) == ["5"]


def test_missing_underscore_is_explained_in_lower_case():
    result = run_glossa(program("", "αν 1 > 0 τότε\nγράψε 1\nτέλος αν"), [])
    assert "ΤΕΛΟΣ_ΑΝ γράφεται με κάτω παύλα" in result["error"]
