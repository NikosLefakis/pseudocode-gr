# -*- coding: utf-8 -*-
"""
One interactive ΓΛΩΣΣΑ run, independent of the transport.

`run()` executes in a worker thread and reports through `emit`; the other
methods may be called from any thread. The program pauses before a line with a
breakpoint, or before every statement while stepping, until `resume()` is called.
"""

from __future__ import annotations
import logging
import queue
import threading
from typing import Callable, Iterable, Optional

from interpreter import (INTERNAL_ERROR, TOO_MUCH_OUTPUT, Interpreter, LexerError, ParseError,
                         RuntimeError_, StepLimitExceeded, compile_glossa)
from value_table import ValueTable

logger = logging.getLogger("glossa")

INPUT_TIMEOUT = 300      # δευτερόλεπτα αναμονής για κάθε ΔΙΑΒΑΣΕ ή παύση
MAX_OUTPUT    = 50_000   # χαρακτήρες εξόδου ανά εκτέλεση
MAX_WAITING   = 1_000    # τιμές ή εντολές που στάλθηκαν πριν τις ζητήσει το πρόγραμμα· οι υπόλοιπες χάνονται


class SessionCancelled(Exception):
    """The client is gone, so the program must stop."""


def done_event(error: Optional[str] = None, line: int = 0) -> dict:
    if error is None:
        return {"type": "done", "success": True}
    return {"type": "done", "success": False, "error": error, "error_line": line}


class InteractiveSession:
    def __init__(self, code: str, emit: Callable[[dict], None],
                 breakpoints: Iterable[int] = (), stepping: bool = False):
        self._code      = code
        self._emit      = emit
        self._inputs: queue.Queue[Optional[str]] = queue.Queue()
        self._cancelled = threading.Event()
        self._out_chars = 0
        self._breakpoints = frozenset(breakpoints)
        self._stepping    = stepping
        # Κάθε εντολή συνέχειας: (βήμα, σημεία διακοπής), ή None όταν ακυρώνεται
        self._commands: queue.Queue[Optional[tuple[bool, frozenset[int]]]] = queue.Queue()
        self._interpreter = Interpreter(input_fn=self._read, output_fn=self._write, trace_fn=self._trace)
        self._table = ValueTable(self._interpreter.variables)

    def provide_input(self, value: str):
        if self._inputs.qsize() < MAX_WAITING:
            self._inputs.put(value)

    def resume(self, stepping: bool, breakpoints: Iterable[int]):
        if self._commands.qsize() < MAX_WAITING:
            self._commands.put((stepping, frozenset(breakpoints)))

    def cancel(self):
        self._cancelled.set()
        self._inputs.put(None)   # ξυπνά το thread αν περιμένει σε ΔΙΑΒΑΣΕ
        self._commands.put(None) # ή σε παύση

    def run(self):
        """Execute the program; the last event is always "done" unless cancelled."""
        try:
            program = compile_glossa(self._code)
            self._interpreter.execute(program)
            event = done_event()
        except SessionCancelled:
            return
        except LexerError as e:
            event = done_event(e.greek_message, e.line)
        except (ParseError, RuntimeError_) as e:
            event = done_event(e.greek_message, e.line)
        except StepLimitExceeded as e:
            event = done_event(str(e), e.line)
        except Exception:
            logger.exception("interpreter bug")
            event = done_event(INTERNAL_ERROR)
        self._table.finish()
        self._emit({**event, **self._state()})

    def _state(self) -> dict:
        return {"scope": self._interpreter.scope(), "variables": self._interpreter.variables(), **self._new_rows()}

    def _new_rows(self) -> dict:
        return {"table": self._table.take(), "table_full": self._table.full}

    def _read(self, line: int) -> str:
        self._emit({"type": "input_request", "line": line, **self._new_rows()})
        try:
            value = self._inputs.get(timeout=INPUT_TIMEOUT)
        except queue.Empty:
            raise RuntimeError_("Το πρόγραμμα περίμενε πολλή ώρα μια τιμή και σταμάτησε. Πάτα ξανά Εκτέλεση", line)
        if value is None:
            raise SessionCancelled
        return value

    def _trace(self, line: int, check: Optional[str], counter: Optional[str]):
        if self._cancelled.is_set():
            raise SessionCancelled
        self._table.step(line, self._interpreter.env, counter)
        if not (self._stepping or line in self._breakpoints):
            return
        self._emit({"type": "paused", "line": line, "check": check, **self._state()})
        try:
            command = self._commands.get(timeout=INPUT_TIMEOUT)
        except queue.Empty:
            raise RuntimeError_("Το πρόγραμμα έμεινε πολλή ώρα σε παύση και σταμάτησε. Πάτα ξανά Εκτέλεση", line)
        if command is None:
            raise SessionCancelled
        self._stepping, self._breakpoints = command

    def _write(self, text: str):
        if self._cancelled.is_set():
            raise SessionCancelled
        self._out_chars += len(text)
        if self._out_chars > MAX_OUTPUT:
            raise StepLimitExceeded(TOO_MUCH_OUTPUT)
        self._table.output(text, self._interpreter.env)
        self._emit({"type": "output", "text": text})
