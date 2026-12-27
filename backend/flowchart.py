# -*- coding: utf-8 -*-
"""
Από το AST στα κουτιά ενός διαγράμματος ροής. Τη θέση τους στην οθόνη τη βρίσκει το frontend.

Ένα block είναι {"shape", "text"} και, όταν έχει διακλάδωση, "yes"/"no" ή "body".
Η ΓΙΑ και η ΕΠΙΛΕΞΕ δεν έχουν δικό τους σχήμα: γράφονται με όσα κάνουν στην πραγματικότητα.
"""

from __future__ import annotations
from functools import reduce
from typing import List

from interpreter.ast_nodes import (ArrayRef, AssignStmt, BinOp, BoolLiteral, CallStmt, CaseClause, ForStmt, FuncCall,
                                   IfStmt, IntLiteral, Node, Program, ReadStmt, RealLiteral, RepeatStmt, ReturnStmt,
                                   SelectStmt, StringLiteral, UnaryOp, VarRef, WhileStmt, WriteNlStmt, WriteStmt)

MAX_BLOCKS = 300
TOO_BIG = "Το πρόγραμμα είναι πολύ μεγάλο για διάγραμμα ροής"

_PRIORITY = {'Η': 1, 'ΚΑΙ': 2, 'ΟΧΙ': 3, '=': 4, '<>': 4, '<': 4, '>': 4, '<=': 4, '>=': 4, '&': 5,
             '+': 6, '-': 6, '*': 7, '/': 7, 'DIV': 7, 'MOD': 7, '^': 9}
_UNARY_MINUS = 8
_SHOWN = {'Η': 'Ή'}


class FlowchartTooBig(Exception):
    pass


def flowcharts(program: Program) -> List[dict]:
    """Ένα διάγραμμα για το κύριο πρόγραμμα και ένα για κάθε υποπρόγραμμα."""
    budget = _Budget()
    return [{"name": unit.name, "blocks": budget.blocks(unit.body)}
            for unit in (program, *program.procedures, *program.functions)]


class _Budget:
    """Μετρά τα κουτιά όσο φτιάχνονται, ώστε ένα τεράστιο πρόγραμμα να σταματά νωρίς."""

    def __init__(self):
        self._left = MAX_BLOCKS

    def _box(self, shape: str, text: str, **branches: List[dict]) -> dict:
        self._left -= 1
        if self._left < 0:
            raise FlowchartTooBig(TOO_BIG)
        return {"shape": shape, "text": text, **branches}

    def blocks(self, statements: List[Node]) -> List[dict]:
        return [block for statement in statements or [] for block in self._statement(statement)]

    def _statement(self, node: Node) -> List[dict]:
        if isinstance(node, AssignStmt):
            return [self._box("process", f"{text(node.target)} ← {text(node.value)}")]
        if isinstance(node, ReadStmt):
            return [self._box("io", f"ΔΙΑΒΑΣΕ {_joined(node.targets)}")]
        if isinstance(node, (WriteStmt, WriteNlStmt)):
            command = "ΓΡΑΨΕ" if isinstance(node, WriteStmt) else "ΓΡΑΨΕ_"
            return [self._box("io", f"{command} {_joined(node.values)}".rstrip())]
        if isinstance(node, CallStmt):
            return [self._box("call", f"ΚΑΛΕΣΕ {node.name}({_joined(node.args)})")]
        if isinstance(node, ReturnStmt):
            return [self._box("return", f"ΕΠΙΣΤΡΕΦΕ {text(node.value) if node.value else ''}".rstrip())]
        if isinstance(node, IfStmt):
            return [self._if(node.condition, node.then_body, self.blocks(node.else_body))]
        if isinstance(node, SelectStmt):
            return self._select(node)
        if isinstance(node, WhileStmt):
            return [self._box("while", text(node.condition), body=self.blocks(node.body))]
        if isinstance(node, RepeatStmt):
            return [self._box("repeat", text(node.condition), body=self.blocks(node.body))]
        if isinstance(node, ForStmt):
            return self._for(node)
        return []

    def _if(self, condition: Node, then_body: List[Node], no: List[dict]) -> dict:
        return self._box("if", text(condition), yes=self.blocks(then_body), no=no)

    def _select(self, node: SelectStmt) -> List[dict]:
        no = self.blocks(node.else_body)
        for case in reversed(node.cases):
            no = [self._if(_case_condition(node.expr, case), case.body, no)]
        return no

    def _for(self, node: ForStmt) -> List[dict]:
        counter = VarRef(node.var)
        step = node.step or IntLiteral(1)
        # Όταν το βήμα είναι μεταβλητή, η φορά της σύγκρισης είναι γνωστή μόνο στην εκτέλεση
        down = _is_negative(step)
        known = down or isinstance(step, (IntLiteral, RealLiteral))
        condition = text(BinOp('>=' if down else '<=', counter, node.end)) if known else f"{node.var} έως {text(node.end)}"
        change = BinOp('-', counter, step.operand) if isinstance(step, UnaryOp) and down else BinOp('+', counter, step)
        return [self._box("process", f"{node.var} ← {text(node.start)}"),
                self._box("while", condition,
                          body=[*self.blocks(node.body), self._box("process", f"{node.var} ← {text(change)}")])]


def _is_negative(step: Node) -> bool:
    return isinstance(step, UnaryOp) and step.op == '-' and isinstance(step.operand, (IntLiteral, RealLiteral))


def _case_condition(value: Node, case: CaseClause) -> Node:
    tests = [BinOp('=', value, v) for v in case.values]
    tests += [BinOp('ΚΑΙ', BinOp('>=', value, low), BinOp('<=', value, high)) for low, high in case.ranges]
    tests += [BinOp(op, value, v) for op, v in case.comparisons]
    return reduce(lambda left, right: BinOp('Η', left, right), tests)


def _joined(nodes: List[Node]) -> str:
    return ', '.join(text(node) for node in nodes)


def text(node: Node, needed: int = 0) -> str:
    """Μια έκφραση σε ΓΛΩΣΣΑ, με παρενθέσεις μόνο όπου αλλιώς θα άλλαζε το νόημα."""
    if isinstance(node, (IntLiteral, RealLiteral)):
        return str(node.value)
    if isinstance(node, StringLiteral):
        quote = '"' if "'" in node.value else "'"
        return f"{quote}{node.value}{quote}"
    if isinstance(node, BoolLiteral):
        return 'ΑΛΗΘΗΣ' if node.value else 'ΨΕΥΔΗΣ'
    if isinstance(node, VarRef):
        return node.name
    if isinstance(node, ArrayRef):
        return f"{node.name}[{_joined(node.indices)}]"
    if isinstance(node, FuncCall):
        return f"{node.name}({_joined(node.args)})"
    if isinstance(node, UnaryOp):
        own = _UNARY_MINUS if node.op == '-' else _PRIORITY[node.op]
        shown = f"-{text(node.operand, own)}" if node.op == '-' else f"{node.op} {text(node.operand, own)}"
    else:
        own = _PRIORITY[node.op]
        # Η δύναμη ομαδοποιείται από δεξιά: 2^3^2 = 2^(3^2), και δέχεται 2^-1
        left, right = (own + 1, _UNARY_MINUS) if node.op == '^' else (own, own + 1)
        shown = f"{text(node.left, left)} {_SHOWN.get(node.op, node.op)} {text(node.right, right)}"
    return f"({shown})" if own < needed else shown
