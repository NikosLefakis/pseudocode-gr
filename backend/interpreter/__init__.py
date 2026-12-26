# -*- coding: utf-8 -*-
"""
ΓΛΩΣΣΑ interpreter package.

Usage:
    from interpreter import run_glossa

    result = run_glossa(source_code, inputs=["5", "10"])
    print(result["output"])
"""

import logging

from .lexer import Lexer, LexerError
from .parser import Parser, ParseError
from .checker import check
from .interpreter import TOO_MUCH_OUTPUT, Interpreter, RuntimeError_, StepLimitExceeded, InputExhausted
from .ast_nodes import Program
from typing import List

logger = logging.getLogger("glossa")

INTERNAL_ERROR = "Κάτι χάλασε στην εφαρμογή, όχι στο πρόγραμμά σου. Δοκίμασε ξανά ή στείλε μας τον κώδικα"


def compile_glossa(source: str) -> Program:
    """Tokenise, parse and check. Raises LexerError or ParseError."""
    program = Parser(Lexer(source).tokenize()).parse()
    check(program)
    return program


def run_glossa(source: str, inputs: List[str] | None = None) -> dict:
    """
    Compile and run a ΓΛΩΣΣΑ program.

    Returns a dict:
        {
            "success": bool,
            "output": str,          # program output
            "error": str | None,    # Greek error message if not success
            "error_line": int,      # 0 if unknown
        }
    """
    inputs = inputs or []

    # ── Compile ───────────────────────────────────────────────────────────
    try:
        program = compile_glossa(source)
    except LexerError as e:
        return {
            "success": False,
            "output": "",
            "error": e.greek_message,
            "error_line": e.line,
        }
    except ParseError as e:
        return {
            "success": False,
            "output": "",
            "error": e.greek_message,
            "error_line": e.line,
        }

    # ── Execute ───────────────────────────────────────────────────────────
    try:
        interp = Interpreter(inputs)
        output = interp.execute(program)
        return {
            "success": True,
            "output": output,
            "error": None,
            "error_line": 0,
        }
    except InputExhausted as e:
        return {
            "success": False,
            "output": "",
            "error": str(e),
            "error_line": e.line,
        }
    except StepLimitExceeded as e:
        return {
            "success": False,
            "output": "",
            "error": str(e),
            "error_line": e.line,
        }
    except RuntimeError_ as e:
        return {
            "success": False,
            "output": "",
            "error": e.greek_message,
            "error_line": e.line,
        }
    except Exception:
        logger.exception("interpreter bug")
        return {
            "success": False,
            "output": "",
            "error": INTERNAL_ERROR,
            "error_line": 0,
        }
