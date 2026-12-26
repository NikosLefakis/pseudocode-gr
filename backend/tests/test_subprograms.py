import pytest
from interpreter import run_glossa

DOUBLE_PROC = """ΔΙΑΔΙΚΑΣΙΑ Diplo(n)
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: n
ΑΡΧΗ
  n <- n * 2
ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ"""

DOUBLE_FUNC = """ΣΥΝΑΡΤΗΣΗ Diplasio(n): ΑΚΕΡΑΙΑ
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: n
ΑΡΧΗ
  Diplasio <- n * 2
ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ"""


def program(body, before="", after="", decl="ΑΚΕΡΑΙΕΣ: x, y, i, A[5]", constants=""):
    return "\n".join(["ΠΡΟΓΡΑΜΜΑ T", constants, "ΜΕΤΑΒΛΗΤΕΣ", decl, before,
                      "ΑΡΧΗ", body, "ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ", after])


def output(source):
    result = run_glossa(source)
    assert result["success"], result["error"]
    return result["output"].split()


@pytest.mark.parametrize("position", ["before", "after"])
def test_procedure_returns_value_through_parameter(position):
    assert output(program("x <- 5\nΚΑΛΕΣΕ Diplo(x)\nΓΡΑΨΕ x", **{position: DOUBLE_PROC})) == ["10"]


@pytest.mark.parametrize("position", ["before", "after"])
def test_function_keeps_argument_declared_in_variables(position):
    assert output(program("ΓΡΑΨΕ Diplasio(5)", **{position: DOUBLE_FUNC})) == ["10"]


def test_function_does_not_change_its_argument():
    func = DOUBLE_FUNC.replace("Diplasio <- n * 2", "n <- n * 2\nDiplasio <- n")
    assert output(program("x <- 5\ny <- Diplasio(x)\nΓΡΑΨΕ x, y", after=func)) == ["5", "10"]


def test_swap_two_variables():
    swap = """ΔΙΑΔΙΚΑΣΙΑ Swap(a, b)
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: a, b, t
ΑΡΧΗ
  t <- a
  a <- b
  b <- t
ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ"""
    assert output(program("x <- 1\ny <- 2\nΚΑΛΕΣΕ Swap(x, y)\nΓΡΑΨΕ x, y", after=swap)) == ["2", "1"]


def test_array_element_argument_is_written_back():
    assert output(program("A[2] <- 5\nΚΑΛΕΣΕ Diplo(A[2])\nΓΡΑΨΕ A[2]", after=DOUBLE_PROC)) == ["10"]


def test_array_element_index_is_fixed_at_call_time():
    proc = """ΔΙΑΔΙΚΑΣΙΑ Allagi(k, v)
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: k, v
ΑΡΧΗ
  k <- k + 1
  v <- 9
ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ"""
    assert output(program("A[2] <- 0\ni <- 1\nΚΑΛΕΣΕ Allagi(i, A[i])\nΓΡΑΨΕ i, A[1], A[2]", after=proc)) == ["2", "9", "0"]


def test_whole_array_argument_declared_as_local_array():
    proc = """ΔΙΑΔΙΚΑΣΙΑ Gemisma(P)
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: k, P[5]
ΑΡΧΗ
  ΓΙΑ k ΑΠΟ 1 ΜΕΧΡΙ 5
    P[k] <- P[1] + k
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ"""
    assert output(program("A[1] <- 10\nΚΑΛΕΣΕ Gemisma(A)\nΓΡΑΨΕ A[1], A[5]", after=proc)) == ["11", "16"]


def test_expression_and_constant_arguments_are_left_alone():
    body = "x <- 1\nΚΑΛΕΣΕ Diplo(x + 1)\nΚΑΛΕΣΕ Diplo(K)\nΓΡΑΨΕ x, K"
    assert output(program(body, after=DOUBLE_PROC, constants="ΣΤΑΘΕΡΕΣ\nK = 7")) == ["1", "7"]


def test_recursive_function_with_declared_parameter():
    fact = """ΣΥΝΑΡΤΗΣΗ F(n): ΑΚΕΡΑΙΑ
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: n
ΑΡΧΗ
  ΑΝ n <= 1 ΤΟΤΕ
    F <- 1
  ΑΛΛΙΩΣ
    F <- n * F(n - 1)
  ΤΕΛΟΣ_ΑΝ
ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ"""
    assert output(program("ΓΡΑΨΕ F(5)", after=fact)) == ["120"]


def test_program_name_may_follow_the_end_keyword():
    source = program("ΓΡΑΨΕ Diplasio(2)", after=DOUBLE_FUNC)
    assert output(source.replace("ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ", "ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ T")) == ["4"]


def test_unknown_text_after_program_is_reported():
    result = run_glossa(program("ΓΡΑΨΕ 1", after="ΔΙΑΔΙΚΑΣΑ Lathos(n)"))
    assert not result["success"] and "ΔΙΑΔΙΚΑΣΑ" in result["error"]


CHANGE_ARRAY = """{kind} Allagi(P){result}
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: P[2,2]
ΑΡΧΗ
  P[1,2] <- 9
  {body}
{end}"""
FILL_AND_PRINT = "A[1,2] <- 1\n  {call}\n  ΓΡΑΨΕ A[1,2]"


def test_function_cannot_change_the_array_of_its_caller():
    function = CHANGE_ARRAY.format(kind="ΣΥΝΑΡΤΗΣΗ", result=": ΑΚΕΡΑΙΑ", body="Allagi <- P[1,2]", end="ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ")
    body = FILL_AND_PRINT.format(call="ΓΡΑΨΕ Allagi(A)")
    assert output(program(body, after=function, decl="ΑΚΕΡΑΙΕΣ: A[2,2]")) == ["9", "1"]


def test_procedure_changes_the_array_of_its_caller():
    procedure = CHANGE_ARRAY.format(kind="ΔΙΑΔΙΚΑΣΙΑ", result="", body="", end="ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ")
    body = FILL_AND_PRINT.format(call="ΚΑΛΕΣΕ Allagi(A)")
    assert output(program(body, after=procedure, decl="ΑΚΕΡΑΙΕΣ: A[2,2]")) == ["9"]
