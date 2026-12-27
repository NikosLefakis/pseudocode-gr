"""Every bundled exercise can be solved with a correct program."""
import pytest

from exercises import EXERCISES
from interpreter import run_glossa
from new_solutions import NEW_REPLACEMENTS, NEW_SOLUTIONS

END = "ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ"

REVERSE = """ΟΣΟ n > 0 ΕΠΑΝΑΛΑΒΕ
  rev <- rev * 10 + n MOD 10
  n <- n DIV 10
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
"""

# Τι συμπληρώνει ο μαθητής: πριν από το τέλος του προγράμματος, ή στη θέση του σχολίου
SOLUTIONS = {
    **NEW_SOLUTIONS,
    "ex_hello": "ΓΡΑΨΕ 'Γεια σου, Κοσμε!'",
    "ex_sum2": "ΓΡΑΨΕ a + b",
    "ex_avg3": "mo <- (a + b + c) / 3\nΓΡΑΨΕ mo",
    "ex_grade": """ΑΝ v >= 18 ΤΟΤΕ
  ΓΡΑΨΕ 'ΑΡΙΣΤΑ'
ΑΛΛΙΩΣ_ΑΝ v >= 15 ΤΟΤΕ
  ΓΡΑΨΕ 'ΠΟΛΥ ΚΑΛΑ'
ΑΛΛΙΩΣ_ΑΝ v >= 12 ΤΟΤΕ
  ΓΡΑΨΕ 'ΚΑΛΑ'
ΑΛΛΙΩΣ_ΑΝ v >= 10 ΤΟΤΕ
  ΓΡΑΨΕ 'ΜΕΤΡΙΑ'
ΑΛΛΙΩΣ
  ΓΡΑΨΕ 'ΑΠΟΤΥΧΙΑ'
ΤΕΛΟΣ_ΑΝ""",
    "ex_sum_n": "ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n\n  s <- s + i\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ\nΓΡΑΨΕ s",
    "ex_factorial": "ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n\n  fact <- fact * i\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ\nΓΡΑΨΕ fact",
    "ex_prime": """ΓΙΑ i ΑΠΟ 2 ΜΕΧΡΙ n - 1
  ΑΝ n MOD i = 0 ΤΟΤΕ
    protos <- ΨΕΥΔΗΣ
  ΤΕΛΟΣ_ΑΝ
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΑΝ protos ΤΟΤΕ
  ΓΡΑΨΕ 'ΠΡΩΤΟΣ'
ΑΛΛΙΩΣ
  ΓΡΑΨΕ 'ΣΥΝΘΕΤΟΣ'
ΤΕΛΟΣ_ΑΝ""",
    "ex_digits": "ΟΣΟ n > 0 ΕΠΑΝΑΛΑΒΕ\n  s <- s + n MOD 10\n  n <- n DIV 10\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ\nΓΡΑΨΕ s",
    "ex_reverse": REVERSE + "ΓΡΑΨΕ rev",
    "ex_max_array": """ΓΙΑ i ΑΠΟ 2 ΜΕΧΡΙ n
  ΑΝ A[i] > maks ΤΟΤΕ
    maks <- A[i]
  ΤΕΛΟΣ_ΑΝ
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΓΡΑΨΕ maks""",
    "ex_fib_nth": """a <- 1
b <- 1
ΓΙΑ i ΑΠΟ 3 ΜΕΧΡΙ n
  temp <- a + b
  a <- b
  b <- temp
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΓΡΑΨΕ b""",
    "ex_palindrome": REVERSE + "ΑΝ rev = orig ΤΟΤΕ\n  ΓΡΑΨΕ 'ΝΑΙ'\nΑΛΛΙΩΣ\n  ΓΡΑΨΕ 'ΟΧΙ'\nΤΕΛΟΣ_ΑΝ",
    "ex_primes_count": """ΓΙΑ i ΑΠΟ 2 ΜΕΧΡΙ n
  einai_protos <- ΑΛΗΘΗΣ
  ΓΙΑ j ΑΠΟ 2 ΜΕΧΡΙ i - 1
    ΑΝ i MOD j = 0 ΤΟΤΕ
      einai_protos <- ΨΕΥΔΗΣ
    ΤΕΛΟΣ_ΑΝ
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΑΝ einai_protos ΤΟΤΕ
    plithos <- plithos + 1
  ΤΕΛΟΣ_ΑΝ
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΓΡΑΨΕ plithos""",
    "ex_bubble_sort": """ΓΙΑ i ΑΠΟ 2 ΜΕΧΡΙ n
  ΓΙΑ j ΑΠΟ n ΜΕΧΡΙ i ΜΕ_ΒΗΜΑ -1
    ΑΝ A[j - 1] > A[j] ΤΟΤΕ
      temp <- A[j]
      A[j] <- A[j - 1]
      A[j - 1] <- temp
    ΤΕΛΟΣ_ΑΝ
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n
  ΓΡΑΨΕ A[i]
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ""",
}
REPLACEMENTS = {
    **NEW_REPLACEMENTS,
    "ex_positive": ("! Συμπλήρωσε τις υπόλοιπες περιπτώσεις",
                    "ΑΛΛΙΩΣ_ΑΝ x < 0 ΤΟΤΕ\n  ΓΡΑΨΕ 'ΑΡΝΗΤΙΚΟΣ'\nΑΛΛΙΩΣ\n  ΓΡΑΨΕ 'ΜΗΔΕΝ'"),
    "ex_count_pos": ("! Μέτρησε θετικούς και αρνητικούς",
                     "ΑΝ x > 0 ΤΟΤΕ\n  pos <- pos + 1\nΑΛΛΙΩΣ_ΑΝ x < 0 ΤΟΤΕ\n  neg <- neg + 1\nΤΕΛΟΣ_ΑΝ"),
}


def solve(exercise):
    blank, answer = REPLACEMENTS.get(exercise["id"]) or (END, f"{SOLUTIONS[exercise['id']]}\n{END}")
    assert blank in exercise["starter_code"]
    return exercise["starter_code"].replace(blank, answer)


@pytest.mark.parametrize("exercise", EXERCISES, ids=lambda e: e["id"])
def test_a_correct_solution_passes_every_test_case(exercise):
    for case in exercise["test_cases"]:
        result = run_glossa(solve(exercise), case["inputs"])
        assert result["success"], result["error"]
        assert result["output"].rstrip("\n") == case["expected"].rstrip("\n")


def test_ids_are_unique():
    assert len({e["id"] for e in EXERCISES}) == len(EXERCISES)


@pytest.mark.parametrize("exercise", EXERCISES, ids=lambda e: e["id"])
def test_the_starter_code_alone_does_not_pass(exercise):
    assert not all(run_glossa(exercise["starter_code"], case["inputs"])["output"].rstrip("\n") == case["expected"]
                   for case in exercise["test_cases"])
