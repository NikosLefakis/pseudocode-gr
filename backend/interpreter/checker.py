# -*- coding: utf-8 -*-
"""
Static checks for ΓΛΩΣΣΑ: declarations, types and subprogram calls.

Runs between parsing and execution, so a mistake is reported even when it sits
in a branch that this particular run would never reach.
"""

from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List, Optional

from .ast_nodes import *
from .parser import ParseError
from .words import function_key, same_look, twin_hint

TYPE_NAMES = {'INT': 'ΑΚΕΡΑΙΑ', 'REAL': 'ΠΡΑΓΜΑΤΙΚΗ', 'CHAR': 'ΧΑΡΑΚΤΗΡΑΣ', 'BOOL': 'ΛΟΓΙΚΗ'}
# Για τα μηνύματα: «της δίνεις κείμενο» λέει περισσότερα από «τύπος ΧΑΡΑΚΤΗΡΑΣ»
VALUE_NAMES = {'INT': 'ακέραιο αριθμό', 'REAL': 'πραγματικό αριθμό', 'CHAR': 'κείμενο', 'BOOL': 'λογική τιμή (ΑΛΗΘΗΣ ή ΨΕΥΔΗΣ)'}
ELEMENT_NAMES = {'INT': 'ακέραιους', 'REAL': 'πραγματικούς αριθμούς', 'CHAR': 'κείμενα', 'BOOL': 'λογικές τιμές'}
COMPARISONS = ('=', '<>', '<', '>', '<=', '>=')
NUMERIC    = ('INT', 'REAL')
ANY        = tuple(TYPE_NAMES)

# όνομα → (επιτρεπτοί τύποι ανά όρισμα, τύπος αποτελέσματος· None = ίδιος με το όρισμα)
BUILTIN_SIGNATURES = {
    "Α_Τ":      ([NUMERIC], None),
    "Α_Μ":      ([NUMERIC], 'INT'),
    "Τ_Ρ":      ([NUMERIC], 'REAL'),
    "ΑΡΣ":      ([NUMERIC], 'REAL'),
    "ΗΜ":       ([NUMERIC], 'REAL'),
    "ΣΥΝ":      ([NUMERIC], 'REAL'),
    "ΕΦ":       ([NUMERIC], 'REAL'),
    "Ε":        ([NUMERIC], 'REAL'),
    "ΛΟΓ":      ([NUMERIC], 'REAL'),
    "Τ_Α":      ([NUMERIC], 'REAL'),
    "ΑΠΟ_Τ":    ([NUMERIC, ('INT',)], 'REAL'),
    "ΤΥΧΑΙΟΣ":  ([('INT',)], 'INT'),
    "ΜΗΚΟΣ":    ([ANY], 'INT'),
    "ΚΕΦΑΛΑΙΑ": ([ANY], 'CHAR'),
    "ΠΕΖΑ":     ([ANY], 'CHAR'),
}


ONLY_EQUALITY = "Το ΑΛΗΘΗΣ και το ΨΕΥΔΗΣ συγκρίνονται μόνο με = ή <>"


class SemanticError(ParseError):
    """Well-formed code that breaks a rule of the language."""


@dataclass
class Symbol:
    type: str
    dims: int = 0            # 0 = απλή μεταβλητή
    constant: bool = False
    name: str = ''           # όπως το έγραψε ο μαθητής


Scope = Dict[str, Symbol]


def _error(message: str, node: Node) -> SemanticError:
    return SemanticError(message, node.line, node.col)


def _count(number: int, one: str, many: str) -> str:
    return f"{number} {one if number == 1 else many}"


def _type_of_value(value) -> str:
    if isinstance(value, bool):
        return 'BOOL'
    return {int: 'INT', float: 'REAL', str: 'CHAR'}[type(value)]


def _fits(source: str, target: str) -> bool:
    return source == target or (source == 'INT' and target == 'REAL')


def _comparable(a: str, b: str) -> bool:
    return a == b or (a in NUMERIC and b in NUMERIC)


def check(program: Program):
    """Raise SemanticError for the first mistake found."""
    try:
        Checker(program).run()
    except RecursionError:
        raise _error("Μια πράξη είναι πάρα πολύ μεγάλη. Σπάσε τη σε μικρότερες", program)


class Checker:
    def __init__(self, program: Program):
        self._program    = program
        self._functions  = {f.name.upper(): f for f in program.functions}
        self._procedures = {p.name.upper(): p for p in program.procedures}
        self._scopes: Dict[str, Scope] = {}
        self._scope: Scope = {}
        self._return_type: Optional[str] = None   # μόνο μέσα σε συνάρτηση
        self._in_subprogram = False
        self._counters: Dict[str, int] = {}       # μετρητής κάθε ανοιχτής ΓΙΑ → γραμμή της

    def run(self):
        main_scope = self._declare(self._program)
        subprograms = [*self._program.functions, *self._program.procedures]
        for sub in subprograms:
            self._scopes[sub.name.upper()] = self._declare_subprogram(sub)

        self._scope = main_scope
        self._block(self._program.body)

        self._in_subprogram = True
        for sub in subprograms:
            self._scope = self._scopes[sub.name.upper()]
            self._return_type = getattr(sub, 'ret_type', None)
            self._block(sub.body)

    # ── Declarations ──────────────────────────────────────────────────────
    def _declare(self, unit: Node) -> Scope:
        scope: Scope = {}

        def add(name: str, symbol: Symbol, node: Node):
            if name.upper() in scope:
                raise _error(f"Το όνομα '{name}' έχει δηλωθεί ήδη. Σβήσε τη μία δήλωση ή άλλαξε όνομα", node)
            symbol.name = name
            scope[name.upper()] = symbol

        for c in unit.constants:
            add(c.name, Symbol(_type_of_value(c.value), constant=True), c)
        for decl in unit.variables:
            for name in decl.names:
                add(name, Symbol(decl.var_type), decl)
        for a in unit.arrays:
            add(a.name, Symbol(a.var_type, dims=len(a.dims)), a)
        return scope

    def _declare_subprogram(self, sub: Node) -> Scope:
        if sub.name.upper() in BUILTIN_SIGNATURES:
            raise _error(f"Η ΓΛΩΣΣΑ έχει ήδη συνάρτηση '{sub.name}'. Διάλεξε άλλο όνομα", sub)
        scope = self._declare(sub)
        for param in sub.params:
            symbol = scope.get(param.name.upper())
            if symbol is None:
                raise _error(f"Η παράμετρος '{param.name}' του '{sub.name}' "
                             "δεν έχει δηλωθεί. Γράψε τη στις ΜΕΤΑΒΛΗΤΕΣ του υποπρογράμματος", param)
            if symbol.constant:
                raise _error(f"Η παράμετρος '{param.name}' είναι γραμμένη στις ΣΤΑΘΕΡΕΣ. Γράψε τη στις ΜΕΤΑΒΛΗΤΕΣ", param)
        if isinstance(sub, FunctionDef):
            if sub.name.upper() in scope:
                raise _error(f"Το '{sub.name}' είναι το όνομα της συνάρτησης. Σβήσε το από τις ΜΕΤΑΒΛΗΤΕΣ της", sub)
            scope[sub.name.upper()] = Symbol(sub.ret_type, name=sub.name)
        return scope

    # ── Statements ────────────────────────────────────────────────────────
    def _block(self, stmts: List[Node]):
        for stmt in stmts:
            self._statement(stmt)

    def _statement(self, node: Node):
        if isinstance(node, AssignStmt):
            self._require_assignable(node.target)
            self._require_fits(self._type(node.value), self._type(node.target), node.target)

        elif isinstance(node, ReadStmt):
            for target in node.targets:
                self._require_assignable(target)
                self._type(target)

        elif isinstance(node, (WriteStmt, WriteNlStmt)):
            for value in node.values:
                self._type(value)

        elif isinstance(node, IfStmt):
            # Οι κλάδοι ΑΛΛΙΩΣ_ΑΝ φωλιάζουν στο else_body: βρόχος αντί για αναδρομή
            while True:
                self._condition(node.condition)
                self._block(node.then_body)
                if len(node.else_body) == 1 and isinstance(node.else_body[0], IfStmt):
                    node = node.else_body[0]
                else:
                    break
            self._block(node.else_body)

        elif isinstance(node, SelectStmt):
            self._select(node)

        elif isinstance(node, ForStmt):
            self._for(node)

        elif isinstance(node, (WhileStmt, RepeatStmt)):
            self._condition(node.condition)
            self._block(node.body)

        elif isinstance(node, CallStmt):
            self._call(node)

        elif isinstance(node, ReturnStmt):
            self._return(node)

    def _select(self, node: SelectStmt):
        subject = self._type(node.expr)
        for case in node.cases:
            bounds = [b for pair in case.ranges for b in pair]
            for value in [*case.values, *bounds, *(v for _, v in case.comparisons)]:
                if not _comparable(subject, self._type(value)):
                    raise _error(f"Το ΕΠΙΛΕΞΕ ελέγχει {VALUE_NAMES[subject]}, "
                                 f"αλλά η ΠΕΡΙΠΤΩΣΗ έχει {VALUE_NAMES[self._type(value)]}", case)
            ordered = bounds or any(op not in ('=', '<>') for op, _ in case.comparisons)
            if subject == 'BOOL' and ordered:
                raise _error(ONLY_EQUALITY, case)
            self._block(case.body)
        self._block(node.else_body)

    def _for(self, node: ForStmt):
        counter = VarRef(name=node.var, line=node.line, col=node.col)
        self._require_assignable(counter)
        target = self._type(counter)
        for bound in (node.start, node.end, node.step):
            if bound is None:
                continue
            found = self._type(bound)
            if found not in NUMERIC:
                raise _error(f"Στην εντολή ΓΙΑ χρειάζονται αριθμοί, όχι {VALUE_NAMES[found]}", node)
            if bound is not node.end:
                self._require_fits(found, target, counter)
        if target not in NUMERIC:
            raise _error(f"Η '{node.var}' μετρά στην εντολή ΓΙΑ, άρα πρέπει να είναι ΑΚΕΡΑΙΑ ή ΠΡΑΓΜΑΤΙΚΗ", node)
        upper = node.var.upper()
        if upper in self._counters:
            raise _error(f"Η '{node.var}' μετρά ήδη στην εντολή ΓΙΑ της γραμμής {self._counters[upper]}. "
                         "Βάλε εδώ άλλη μεταβλητή", node)
        self._counters[upper] = node.line
        self._block(node.body)
        del self._counters[upper]

    def _return(self, node: ReturnStmt):
        if not self._in_subprogram:
            raise _error("Το ΕΠΙΣΤΡΕΦΕ γράφεται μόνο μέσα σε συνάρτηση ή διαδικασία", node)
        if node.value is None:
            return
        found = self._type(node.value)
        if self._return_type and not _fits(found, self._return_type):
            raise _error(f"Η συνάρτηση είναι {TYPE_NAMES[self._return_type]}, "
                         f"αλλά επιστρέφει {VALUE_NAMES[found]}", node)

    # ── Rules ─────────────────────────────────────────────────────────────
    def _symbol(self, node: Node) -> Symbol:
        symbol = self._scope.get(node.name.upper())
        if symbol is None:
            twin = next((s.name for s in self._scope.values() if same_look(s.name, node.name)), None)
            hint = twin_hint(node.name, twin) if twin else "Γράψε τη στις ΜΕΤΑΒΛΗΤΕΣ"
            raise _error(f"Η μεταβλητή '{node.name}' δεν έχει δηλωθεί. {hint}", node)
        return symbol

    def _require_assignable(self, target: Node):
        if self._symbol(target).constant:
            raise _error(f"Η '{target.name}' είναι σταθερά και δεν αλλάζει τιμή", target)

    @staticmethod
    def _require_fits(found: str, wanted: str, target: Node):
        if _fits(found, wanted):
            return
        hint = ". Δήλωσέ τη ΠΡΑΓΜΑΤΙΚΗ, ή χρησιμοποίησε DIV ή Α_Μ" if (found, wanted) == ('REAL', 'INT') else ""
        raise _error(f"Η '{target.name}' είναι {TYPE_NAMES[wanted]}, αλλά της δίνεις {VALUE_NAMES[found]}{hint}", target)

    def _condition(self, node: Node):
        found = self._type(node)
        if found != 'BOOL':
            raise _error(f"Εδώ χρειάζεται συνθήκη, π.χ. χ > 0, όχι {VALUE_NAMES[found]}", node)

    # ── Expressions ───────────────────────────────────────────────────────
    def _type(self, node: Node) -> str:
        if isinstance(node, (IntLiteral, RealLiteral, StringLiteral, BoolLiteral)):
            return _type_of_value(node.value)

        if isinstance(node, VarRef):
            symbol = self._symbol(node)
            if symbol.dims:
                example = f"{node.name}[{','.join('1' * symbol.dims)}]"
                raise _error(f"Ο '{node.name}' είναι πίνακας. Γράψε ποιο στοιχείο θέλεις, π.χ. {example}", node)
            return symbol.type

        if isinstance(node, ArrayRef):
            return self._array_element(node)

        if isinstance(node, UnaryOp):
            found = self._type(node.operand)
            if node.op == 'ΟΧΙ' and found != 'BOOL':
                raise _error(f"Μετά το ΟΧΙ χρειάζεται συνθήκη, όχι {VALUE_NAMES[found]}", node)
            if node.op == '-' and found not in NUMERIC:
                raise _error(f"Το - θέλει αριθμό, όχι {VALUE_NAMES[found]}", node)
            return found

        if isinstance(node, BinOp):
            return self._operator(node.op, self._type(node.left), self._type(node.right), node)

        return self._function(node)

    def _array_element(self, node: ArrayRef) -> str:
        symbol = self._symbol(node)
        if not symbol.dims:
            raise _error(f"Η '{node.name}' δεν είναι πίνακας, άρα δεν παίρνει [ ]", node)
        if len(node.indices) != symbol.dims:
            raise _error(f"Ο πίνακας '{node.name}' θέλει {_count(symbol.dims, 'αριθμό', 'αριθμούς')} στις αγκύλες, "
                         f"αλλά έχει {len(node.indices)}", node)
        for index in node.indices:
            if self._type(index) != 'INT':
                raise _error(f"Μέσα στις αγκύλες του πίνακα '{node.name}' χρειάζεται ακέραιος αριθμός", node)
        return symbol.type

    @staticmethod
    def _operator(op: str, left: str, right: str, node: Node) -> str:
        if op in ('ΚΑΙ', 'Η'):
            shown = 'Ή' if op == 'Η' else op
            if left != 'BOOL' or right != 'BOOL':
                raise _error(f"Το {shown} ενώνει δύο συνθήκες, π.χ. χ > 0 {shown} χ < 10", node)
            return 'BOOL'
        if op in COMPARISONS:
            if not _comparable(left, right):
                if isinstance(node.left, BinOp) and node.left.op in COMPARISONS:   # 1 < χ < 10
                    raise _error("Οι δύο συγκρίσεις γράφονται χωριστά, π.χ. χ > 1 ΚΑΙ χ < 10", node)
                raise _error(f"Δεν γίνεται να συγκρίνεις {VALUE_NAMES[left]} με {VALUE_NAMES[right]}", node)
            if left == 'BOOL' and op not in ('=', '<>'):
                raise _error(ONLY_EQUALITY, node)
            return 'BOOL'
        if op == '&' or (op == '+' and 'CHAR' in (left, right)):
            return 'CHAR'
        if left not in NUMERIC or right not in NUMERIC:
            wrong = left if left not in NUMERIC else right
            raise _error(f"Το {op} θέλει αριθμούς, όχι {VALUE_NAMES[wrong]}", node)
        if op in ('DIV', 'MOD'):
            if 'REAL' in (left, right):
                raise _error(f"Το {op} θέλει μόνο ακέραιους αριθμούς", node)
            return 'INT'
        # Το ^ με αρνητικό εκθέτη δίνει πραγματικό· αυτό φαίνεται μόνο στην εκτέλεση
        return 'REAL' if op == '/' or 'REAL' in (left, right) else 'INT'

    def _function(self, node: FuncCall) -> str:
        upper = function_key(node.name, self._functions, BUILTIN_SIGNATURES)
        if upper in BUILTIN_SIGNATURES:
            accepted, result = BUILTIN_SIGNATURES[upper]
            self._require_count(node, len(accepted))
            found = [self._type(a) for a in node.args]
            for allowed, actual in zip(accepted, found):
                if actual not in allowed:
                    wanted = 'αριθμό' if allowed == NUMERIC else VALUE_NAMES[allowed[0]]
                    raise _error(f"Η συνάρτηση {node.name} θέλει {wanted}, όχι {VALUE_NAMES[actual]}", node)
            return result or found[0]
        if upper not in self._functions:
            if upper in self._procedures:
                raise _error(f"Η '{node.name}' είναι διαδικασία. Γράψε ΚΑΛΕΣΕ {node.name}(...) σε δική της γραμμή", node)
            raise _error(f"Δεν υπάρχει συνάρτηση '{node.name}'. Έλεγξε αν γράφτηκε σωστά το όνομα", node)
        func = self._functions[upper]
        self._arguments(node, func)
        return func.ret_type

    def _call(self, node: CallStmt):
        proc = self._procedures.get(node.name.upper())
        if proc is None:
            if node.name.upper() in self._functions:
                raise _error(f"Η '{node.name}' είναι συνάρτηση και δεν θέλει ΚΑΛΕΣΕ. Γράψε π.χ. χ <- {node.name}(...)", node)
            raise _error(f"Δεν υπάρχει διαδικασία '{node.name}'. Έλεγξε αν γράφτηκε σωστά το όνομα", node)
        self._arguments(node, proc)

    @staticmethod
    def _require_count(node: Node, wanted: int):
        if len(node.args) != wanted:
            raise _error(f"Το '{node.name}' θέλει {_count(wanted, 'τιμή', 'τιμές')} στην παρένθεση, "
                         f"αλλά έχει {len(node.args)}", node)

    def _arguments(self, node: Node, sub: Node):
        self._require_count(node, len(sub.params))
        scope = self._scopes[sub.name.upper()]
        for arg, param in zip(node.args, sub.params):
            wanted = scope[param.name.upper()]
            symbol = self._symbol(arg) if isinstance(arg, VarRef) else None

            if wanted.dims or (symbol and symbol.dims):
                if symbol is None or (symbol.type, symbol.dims) != (wanted.type, wanted.dims):
                    raise self._argument_error(param, sub, wanted, node)
                continue

            found = self._type(arg)
            # Η διαδικασία γράφει πίσω στη μεταβλητή, άρα ο τύπος πρέπει να είναι ίδιος
            written_back = param.by_ref and (isinstance(arg, ArrayRef) or (symbol and not symbol.constant))
            if found != wanted.type if written_back else not _fits(found, wanted.type):
                raise self._argument_error(param, sub, wanted, node)

    @staticmethod
    def _argument_error(param: Param, sub: Node, wanted: Symbol, node: Node) -> SemanticError:
        kind = (f"πίνακα {_count(wanted.dims, 'διάστασης', 'διαστάσεων')} με {ELEMENT_NAMES[wanted.type]}"
                if wanted.dims else VALUE_NAMES[wanted.type])
        return _error(f"Η παράμετρος '{param.name}' του '{sub.name}' θέλει {kind}", node)
