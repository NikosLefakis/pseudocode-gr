# -*- coding: utf-8 -*-
"""
Ο πίνακας τιμών μιας εκτέλεσης, όπως τον γράφει ο μαθητής στο χαρτί: μία γραμμή για κάθε
εντολή που άλλαξε μια μεταβλητή ή έγραψε στην οθόνη.

Η `step()` καλείται πριν από κάθε εντολή, άρα ό,τι άλλαξε από την προηγούμενη φορά το έκανε
η προηγούμενη εντολή του ίδιου υποπρογράμματος.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

MAX_ROWS   = 200
MAX_WORK   = 100_000   # τιμές που συγκρίνονται συνολικά, ώστε ένας μεγάλος βρόχος να μην αργεί
MAX_OUTPUT = 200       # χαρακτήρες εξόδου ανά γραμμή του πίνακα

Values = Dict[str, Optional[str]]


@dataclass
class _Frame:
    """Το κύριο πρόγραμμα ή μία κλήση υποπρογράμματος που δεν έχει τελειώσει."""
    env: Any
    line: int
    values: Values
    output: List[str] = field(default_factory=list)


class ValueTable:
    def __init__(self, describe: Callable[[Any], List[dict]]):
        self._describe = describe
        self._frames: List[_Frame] = []
        self._new_rows: List[dict] = []
        self._count = 0
        self._work  = 0
        self.full   = False     # έφτασε το όριο: οι επόμενες εντολές δεν γράφονται

    def step(self, line: int, env: Any, counter: Optional[str] = None):
        """`counter`: ο μετρητής μιας ΓΙΑ, που πήρε τιμή μόλις πριν από αυτή την κλήση."""
        if self.full:
            return
        frame = self._return_to(env)
        if frame is None:
            frame = self._enter(line, env, counter)
        counted = self._write_changes(frame, counter)
        frame.line = line
        if counted:
            self._add(line, env.scope, counted)

    def output(self, text: str, env: Any):
        frame = None if self.full else self._return_to(env)
        if frame:
            frame.output.append(text)

    def finish(self):
        while self._frames and not self.full:
            self._write_changes(self._frames.pop())

    def take(self) -> List[dict]:
        """Οι γραμμές που προστέθηκαν από την προηγούμενη κλήση."""
        rows, self._new_rows = self._new_rows, []
        return rows

    def _return_to(self, env: Any) -> Optional[_Frame]:
        """Κλείνει όσα υποπρογράμματα τελείωσαν από πάνω του. None αν μόλις ξεκινά."""
        if not any(frame.env is env for frame in self._frames):
            return None
        while self._frames[-1].env is not env:
            self._write_changes(self._frames.pop())
        return self._frames[-1]

    def _enter(self, line: int, env: Any, counter: Optional[str]) -> _Frame:
        values = self._values(env)
        for name in values:
            if _same(name, counter):
                values[name] = None
        if self._frames:
            caller = self._frames[-1]
            self._write_changes(caller)
            arguments = {name: value for name, value in values.items() if value is not None and '[' not in name}
            if arguments:
                self._add(caller.line, env.scope, arguments)
        self._frames.append(_Frame(env, line, values))
        return self._frames[-1]

    def _write_changes(self, frame: _Frame, counter: Optional[str] = None) -> Values:
        """Γράφει τις αλλαγές στη γραμμή της προηγούμενης εντολής. Επιστρέφει όσες έκανε ο μετρητής."""
        now = self._values(frame.env)
        changed = {name: value for name, value in now.items() if value != frame.values.get(name)}
        counted = {name: changed.pop(name) for name in list(changed) if _same(name, counter)}
        output, frame.output, frame.values = ''.join(frame.output), [], now
        if changed or output:
            self._add(frame.line, frame.env.scope, changed, output)
        return counted

    def _values(self, env: Any) -> Values:
        values: Values = {}
        for variable in self._describe(env):
            name = variable["name"]
            if variable["type"] is None:       # σταθερά
                continue
            if "dims" not in variable:
                values[name] = variable["value"]
            for i, row in enumerate(variable.get("cells") or [], 1):
                if isinstance(row, list):
                    values.update({f"{name}[{i},{j}]": cell for j, cell in enumerate(row, 1)})
                else:
                    values[f"{name}[{i}]"] = row
        self._work += len(values)
        self.full = self.full or self._work > MAX_WORK
        return values

    def _add(self, line: int, scope: str, values: Values, output: str = ''):
        if self.full or self._count >= MAX_ROWS:
            self.full = True
            return
        self._count += 1
        shown = output if len(output) <= MAX_OUTPUT else output[:MAX_OUTPUT] + '…'
        self._new_rows.append({"line": line, "scope": scope, "values": values, "output": shown})


def _same(name: str, counter: Optional[str]) -> bool:
    return counter is not None and name.upper() == counter.upper()
