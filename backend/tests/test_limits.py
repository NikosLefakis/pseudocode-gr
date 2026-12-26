"""Programs that must end quickly with a clear Greek message."""
import time

import pytest
from fastapi.testclient import TestClient

import main
from interpreter import run_glossa

MAX_SECONDS = 5


def program(body, after="", decl="ΑΚΕΡΑΙΕΣ: x, i"):
    return f"ΠΡΟΓΡΑΜΜΑ T\nΜΕΤΑΒΛΗΤΕΣ\n{decl}\nΑΡΧΗ\n{body}\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ\n{after}"


def loop(statement):
    return f"ΟΣΟ 1 = 1 ΕΠΑΝΑΛΑΒΕ\n{statement}\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ"


def procedure(params="n"):
    return f"ΔΙΑΔΙΚΑΣΙΑ P({params})\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: n\nΑΡΧΗ\nn <- 1\nΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ\n"


def depth_function(base_case="ΑΝ n = 0 ΤΟΤΕ\nF <- 0\nΑΛΛΙΩΣ\nF <- 1 + F(n - 1)\nΤΕΛΟΣ_ΑΝ"):
    return f"ΣΥΝΑΡΤΗΣΗ F(n): ΑΚΕΡΑΙΑ\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: n\nΑΡΧΗ\n{base_case}\nΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ"


@pytest.mark.parametrize("source, message", [
    (program("x <- 9^9^9"),                                    "πολύ μεγάλος"),
    (program("x <- 10^5000"),                                  "πολύ μεγάλος"),
    (program("x <- 9^(0-9^9)"),                                "πολύ μεγάλος"),
    (program("x <- 3\n" + loop("x <- x * x")),                 "πολύ μεγάλος"),
    (program("x <- 1.5\n" + loop("x <- x * x"), decl="ΠΡΑΓΜΑΤΙΚΕΣ: x"), "πολύ μεγάλος"),
    (program("ΓΡΑΨΕ 10^400 / 3"),                             "πολύ μεγάλος"),
    (program("ΓΡΑΨΕ 10.5^400"),                               "πολύ μεγάλος"),
    (program("ΓΡΑΨΕ " + "9" * 5000),                           "ψηφία"),
    (program("s <- 'α'\n" + loop("s <- s & s"), decl="ΧΑΡΑΚΤΗΡΕΣ: s"), "χαρακτήρες"),
    (program("s <- 'α'\n" + loop("s <- s + s"), decl="ΧΑΡΑΚΤΗΡΕΣ: s"), "χαρακτήρες"),
    (program("x <- 1", decl="ΑΚΕΡΑΙΕΣ: x, A[100000,100000]"),  "στοιχεία"),
    (program("x <- 1", decl="ΑΚΕΡΑΙΕΣ: x, A[100000" + ",1" * 5000 + "]"), "διαστάσεις"),
    (program(loop("ΓΡΑΨΕ 'αααααααααα'")),                      "έγραψε πάρα πολλά"),
    (program("ΓΡΑΨΕ (0-8)^0.5"),                               "μόνο σε ακέραια δύναμη"),
    (program("ΓΡΑΨΕ 0^(0-1)"),                                 "αρνητική δύναμη"),
    (program("ΓΡΑΨΕ 7 DIV 0.5"),                               "μόνο ακέραιους"),
    (program("ΓΡΑΨΕ 7 MOD 2.5"),                               "μόνο ακέραιους"),
    (program("ΓΡΑΨΕ 7 DIV 0"),                                 "Διαίρεση με το μηδέν"),
    (program("ΚΑΛΕΣΕ P()", procedure()),                       "θέλει 1 τιμή στην παρένθεση, αλλά έχει 0"),
    (program("ΚΑΛΕΣΕ P(1, 2)", procedure()),                   "θέλει 1 τιμή στην παρένθεση, αλλά έχει 2"),
    (program("ΓΡΑΨΕ F(1, 2)", depth_function()),               "θέλει 1 τιμή στην παρένθεση, αλλά έχει 2"),
    (program("x <- 1", procedure() + procedure().replace("P(", "p(")), "δύο υποπρογράμματα"),
    (program("ΓΡΑΨΕ F(1)", depth_function("F <- F(n + 1)")),   "καλεί τον εαυτό του"),
    (program("ΓΡΑΨΕ " + "(" * 5000 + "1" + ")" * 5000),        "πάρα πολλές παρενθέσεις"),
    (program("ΓΡΑΨΕ " + "-" * 40000 + "1"),                    "πάρα πολλές παρενθέσεις"),
    (program("ΓΡΑΨΕ 1" + "+1" * 20000),                        "πάρα πολύ μεγάλη"),
])
def test_rejected_quickly_with_clear_message(source, message):
    started = time.perf_counter()
    result = run_glossa(source)
    assert time.perf_counter() - started < MAX_SECONDS
    assert not result["success"]
    assert message in result["error"]
    assert "Κάτι χάλασε" not in result["error"]


@pytest.mark.parametrize("body, expected", [
    ("ΓΡΑΨΕ 2^100", str(2**100)),
    ("ΓΡΑΨΕ (0-2)^3", "-8"),
    ("ΓΡΑΨΕ (0-1)^1000001", "-1"),
    ("ΓΡΑΨΕ 4^0.5", "2"),
    ("ΓΡΑΨΕ 2^(0-1)", "0.5"),
    ("ΓΡΑΨΕ 6 DIV 2 DIV 2", "1"),
    ("ΓΡΑΨΕ F(500)", "500"),
    ("ΓΡΑΨΕ F(900)", "900"),
    ("ΓΡΑΨΕ " + "(" * 200 + "1" + ")" * 200, "1"),
])
def test_legitimate_programs_still_work(body, expected):
    result = run_glossa(program(body, depth_function()))
    assert result["success"], result["error"]
    assert result["output"].strip() == expected


@pytest.mark.parametrize("word", ["nan", "inf", "9" * 4500])
def test_non_finite_input_is_text(word):
    result = run_glossa(program("ΔΙΑΒΑΣΕ s\nΓΡΑΨΕ s", decl="ΧΑΡΑΚΤΗΡΕΣ: s"), [word])
    assert result["output"].strip() == word


def test_api_answers_deep_nesting_with_an_error():
    main._rate.clear()
    client = TestClient(main.app)
    code = program("ΓΡΑΨΕ " + "(" * 5000 + "1" + ")" * 5000)
    executed, validated = (client.post(path, json={"code": code}) for path in ("/api/execute", "/api/validate"))
    assert executed.status_code == validated.status_code == 200
    assert not executed.json()["success"] and not validated.json()["valid"]
