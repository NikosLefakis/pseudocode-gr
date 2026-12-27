# -*- coding: utf-8 -*-
"""
Tree-walk interpreter for ΓΛΩΣΣΑ.

Execution model:
  • Every node visitor returns a Python value (int | float | str | bool | None).
  • Variable environments are plain dicts; scoping follows ΑΕΠΠ semantics
    (programs have a global env; functions/procedures have their own env).
  • ΔΙΑΒΑΣΕ consumes from a pre-supplied input queue.
  • ΓΡΑΨΕ appends to an output list.
  • Execution is aborted after MAX_STEPS to prevent infinite loops.
"""

from __future__ import annotations
import math
import random
import sys
import time
from typing import Any, Dict, List, Optional, Tuple

from .ast_nodes import *
from .checker import TYPE_NAMES, VALUE_NAMES
from .lexer import LexerError
from .parser import ParseError
from .words import alphabetical_key, function_key, plain_upper


# ─── Exceptions used for control flow ────────────────────────────────────────
class ReturnSignal(Exception):
    def __init__(self, value):
        self.value = value

class RuntimeError_(Exception):
    """Greek-message runtime error."""
    def __init__(self, message: str, line: int = 0, col: int = 0):
        super().__init__(message)
        self.greek_message = message
        self.line = line
        self.col  = col

class InputExhausted(Exception):
    line = 0

class StepLimitExceeded(Exception):
    line = 0   # η εντολή όπου σταμάτησε η εκτέλεση


MAX_STEPS     = 200_000   # guard against infinite loops
MAX_CPU_SECONDS = 5       # χρόνος επεξεργαστή, χωρίς την αναμονή σε ΔΙΑΒΑΣΕ ή παύση
STEPS_PER_CLOCK = 256     # κάθε πόσα βήματα κοιτά το ρολόι
MAX_OUTPUT    = 5_000     # characters; truncate beyond this
TOO_MANY_STEPS  = "Το πρόγραμμα έκανε πάρα πολλά βήματα και σταμάτησε. Μήπως μια επανάληψη δεν τελειώνει ποτέ;"
TOO_MUCH_OUTPUT = "Το πρόγραμμα έγραψε πάρα πολλά και σταμάτησε. Μήπως μια επανάληψη δεν τελειώνει ποτέ;"

# Το MAX_STEPS μετρά πράξεις, όχι το κόστος τους: μία μόνο πράξη (9^9^9) ή λίγοι
# διπλασιασμοί (s ← s & s) θα πάγωναν τον server, γι' αυτό περιορίζεται και το μέγεθος.
MAX_INT_BITS    = 10_000    # ≈3.000 ψηφία
MAX_STRING      = 10_000    # χαρακτήρες
MAX_ARRAY_CELLS = 100_000
MAX_DIMENSIONS  = 4         # κάθε διάσταση πολλαπλασιάζει τις εσωτερικές λίστες
MAX_SHOWN_INPUT = 40        # χαρακτήρες της εισόδου μέσα σε μήνυμα λάθους
MAX_SHOWN_VALUE = 200       # χαρακτήρες μιας τιμής στον πίνακα μεταβλητών
MAX_SHOWN_CELLS = 30        # στοιχεία ανά διάσταση στον πίνακα μεταβλητών
CELLS_PER_STEP  = 100       # κόστος δημιουργίας πινάκων και κειμένων σε βήματα
MAX_CALL_DEPTH  = 1_000     # φωλιασμένες κλήσεις υποπρογραμμάτων

# Κάθε κλήση υποπρογράμματος στη ΓΛΩΣΣΑ θέλει περίπου 10 κλήσεις της Python
sys.setrecursionlimit(max(sys.getrecursionlimit(), 20 * MAX_CALL_DEPTH))

TRIG_DECIMALS  = 12
SHOWN_DIGITS   = 15        # όσα ψηφία κρατά σωστά ένας πραγματικός: 0.1 + 0.2 → 0.3
ARITHMETIC_OPS = {'+', '-', '*', '/', 'DIV', 'MOD', '^'}


# ─── Built-in functions ───────────────────────────────────────────────────────
def _coerce_num(args, n_expected, fname, idx=0):
    if len(args) < n_expected:
        raise RuntimeError_(f"Η συνάρτηση {fname} χρειάζεται {n_expected} τιμές στην παρένθεση")
    v = args[idx]
    if not isinstance(v, (int, float)):
        raise RuntimeError_(f"Η συνάρτηση {fname} θέλει αριθμό, όχι '{v}'")
    return v

def _safe_sqrt(args):
    x = _coerce_num(args, 1, "ΑΡΣ")
    if x < 0:
        raise RuntimeError_(f"Δεν υπάρχει τετραγωνική ρίζα αρνητικού αριθμού ({x})")
    return math.sqrt(x)

def _safe_log(args):
    x = _coerce_num(args, 1, "ΛΟΓ")
    if x <= 0:
        raise RuntimeError_(f"Ο λογάριθμος υπάρχει μόνο για θετικούς αριθμούς, όχι για {x}")
    return math.log(x)

def _trig(function, degrees):
    """Οι γωνίες στη ΓΛΩΣΣΑ δίνονται σε μοίρες. Η στρογγυλοποίηση κρύβει το σφάλμα
    του π, ώστε ΗΜ(30) = 0.5 και ΣΥΝ(90) = 0."""
    return round(function(math.radians(degrees)), TRIG_DECIMALS)

def _safe_tan(args):
    x = _coerce_num(args, 1, "ΕΦ")
    if _trig(math.cos, x) == 0:
        raise RuntimeError_(f"Η εφαπτομένη δεν υπάρχει για γωνία {x} μοιρών")
    return _trig(math.tan, x)

BUILTINS: Dict[str, callable] = {
    # Α_Τ(x) → absolute value
    "Α_Τ":       lambda args: abs(_coerce_num(args, 1, "Α_Τ")),
    # Τ_Α(x) → convert to real
    "Τ_Α":       lambda args: float(_coerce_num(args, 1, "Τ_Α")),
    # ΑΠΟ_Τ(x, n) → round x to n decimals
    "ΑΠΟ_Τ":     lambda args: round(float(_coerce_num(args, 2, "ΑΠΟ_Τ", idx=0)),
                                    int(_coerce_num(args, 2, "ΑΠΟ_Τ", idx=1))),
    # ΤΥΧΑΙΟΣ(n) → random int in [0, n-1]
    "ΤΥΧΑΙΟΣ":   lambda args: random.randint(0, int(_coerce_num(args, 1, "ΤΥΧΑΙΟΣ")) - 1),
    # Trig (with domain checks)
    "ΗΜ":        lambda args: _trig(math.sin, _coerce_num(args, 1, "ΗΜ")),
    "ΣΥΝ":       lambda args: _trig(math.cos, _coerce_num(args, 1, "ΣΥΝ")),
    "ΕΦ":        _safe_tan,
    # Square root (with domain check) — both names used in textbooks
    "ΑΡΣ":       _safe_sqrt,
    "Τ_Ρ":       _safe_sqrt,
    # Natural logarithm (with domain check)
    "ΛΟΓ":       _safe_log,
    "Ε":         lambda args: math.exp(_coerce_num(args, 1, "Ε")),
    # Integer part (truncate toward zero, like ΑΕΠΠ Α_Μ)
    "Α_Μ":       lambda args: int(_coerce_num(args, 1, "Α_Μ")),
    # String utilities
    "ΜΗΚΟΣ":     lambda args: len(str(args[0])) if args else 0,
    "ΚΕΦΑΛΑΙΑ":  lambda args: str(args[0]).upper() if args else "",
    "ΠΕΖΑ":      lambda args: str(args[0]).lower() if args else "",
    # Type conversions
    "ΑΚΕΡΑΙΟΣ":  lambda args: int(args[0]) if args else 0,
    "ΠΡΑΓΜΑΤΙΚΟΣ": lambda args: float(args[0]) if args else 0.0,
    "ΧΑΡΑΚΤΗΡΑΣ": lambda args: str(args[0]) if args else "",
}


# ─── Environment ──────────────────────────────────────────────────────────────
class _Unset:
    """Marks a declared variable that has not been given a value yet."""

UNSET = _Unset()


class Environment:
    """Variables of the main program or of one subprogram call. ΓΛΩΣΣΑ has no
    global variables, so environments are not linked to each other."""

    def __init__(self, scope: str = ''):
        self.scope = scope                   # όνομα υποπρογράμματος, κενό στο κύριο πρόγραμμα
        self._store: Dict[str, Any] = {}
        self._types: Dict[str, str] = {}
        self._constants: set[str] = set()
        self._names: Dict[str, str] = {}     # όπως τα έγραψε ο μαθητής

    def declare(self, name: str, var_type: str, value: Any = UNSET):
        self._store[name.upper()] = value
        self._types[name.upper()] = var_type
        self._names[name.upper()] = name

    def set_constant(self, name: str, value: Any):
        self._store[name.upper()] = value
        self._constants.add(name.upper())
        self._names[name.upper()] = name

    def is_constant(self, name: str) -> bool:
        return name.upper() in self._constants

    def type_of(self, name: str) -> str:
        return self._types[name.upper()]

    def names(self) -> List[str]:
        return list(self._names.values())

    def raw(self, name: str) -> Any:
        """The stored value, or UNSET."""
        return self._store[name.upper()]

    def get(self, name: str, line: int = 0) -> Any:
        value = self.raw(name)
        if value is UNSET:
            raise RuntimeError_(f"Η '{name}' δεν έχει πάρει ακόμα τιμή. Δώσε της μία πριν τη χρησιμοποιήσεις", line)
        return value

    def set(self, name: str, value: Any):
        self._store[name.upper()] = value


# ─── Interpreter ─────────────────────────────────────────────────────────────
class Interpreter:
    def __init__(self, inputs: List[str] = None, input_fn=None, output_fn=None, trace_fn=None):
        self._inputs   = list(inputs or [])  # fallback pre-supplied list
        self._in_idx   = 0
        self._input_fn = input_fn            # callable(line_num) -> str, blocking
        self._output_fn= output_fn           # callable(text) -> None, streaming
        self._trace_fn = trace_fn            # callable(line, check, counter) -> None, πριν από κάθε εντολή
        self._env      = Environment()       # εκεί όπου βρίσκεται τώρα η εκτέλεση
        self._output   : List[str] = []
        self._out_chars = 0
        self._steps    = 0
        self._next_clock = 0
        self._deadline = math.inf
        self._depth    = 0
        self._functions: Dict[str, FunctionDef]  = {}
        self._procedures: Dict[str, ProcedureDef] = {}

    # ── Public interface ──────────────────────────────────────────────────
    def execute(self, program: Program) -> str:
        """Run a parsed Program and return all output as a single string."""
        self._deadline = time.thread_time() + MAX_CPU_SECONDS
        # Register subprograms
        for f in program.functions:
            self._functions[f.name.upper()] = f
        for p in program.procedures:
            self._procedures[p.name.upper()] = p

        env = self._env = Environment()

        # Constants
        for c in program.constants:
            env.set_constant(c.name, c.value)

        # Declare variables (without a value until the program gives one)
        for vd in program.variables:
            for name in vd.names:
                env.declare(name, vd.var_type)

        # Declare arrays
        for ad in program.arrays:
            env.declare(ad.name, ad.var_type, self._make_array(ad.dims))

        # Execute body
        try:
            self._run_block(program.body, env)
        except RecursionError:
            raise RuntimeError_("Ένα υποπρόγραμμα καλεί τον εαυτό του πάρα πολλές φορές, ή μια πράξη είναι πάρα πολύ μεγάλη")

        self._env = env
        return ''.join(self._output)

    def variables(self, env: Optional[Environment] = None) -> List[dict]:
        """Names, types and values, ready to be shown. Without `env`, where the execution is now."""
        env = env or self._env
        return [self._describe(name, env) for name in env.names()]

    @property
    def env(self) -> Environment:
        return self._env

    def scope(self) -> str:
        return self._env.scope

    def _describe(self, name: str, env: Environment) -> dict:
        value = env.raw(name)
        shown = {"name": name, "type": None if env.is_constant(name) else env.type_of(name)}
        if not isinstance(value, list):
            return {**shown, "value": self._shown_value(value)}
        dims, row = [], value
        while isinstance(row, list):
            dims.append(len(row))
            row = row[0]
        return {**shown, "dims": dims, "cells": self._shown_cells(value) if len(dims) <= 2 else None}

    def _shown_cells(self, value: Any) -> Any:
        if isinstance(value, list):
            return [self._shown_cells(item) for item in value[:MAX_SHOWN_CELLS]]
        return self._shown_value(value)

    def _shown_value(self, value: Any) -> Optional[str]:
        if value is UNSET:
            return None
        text = self._to_str(value)
        return text if len(text) <= MAX_SHOWN_VALUE else text[:MAX_SHOWN_VALUE] + '…'

    # ── Block execution ───────────────────────────────────────────────────
    def _run_block(self, stmts: List[Node], env: Environment):
        for stmt in stmts:
            try:
                self._run_stmt(stmt, env)
            except (InputExhausted, StepLimitExceeded) as e:
                e.line = e.line or stmt.line
                raise

    def _trace(self, line: int, env: Environment, check: Optional[str] = None, counter: Optional[str] = None):
        self._env = env
        if self._trace_fn:
            self._trace_fn(line, check, counter)

    def _run_stmt(self, node: Node, env: Environment):
        self._tick()
        # Οι ΓΙΑ και ΟΣΟ σταματούν σε κάθε έλεγχο της συνθήκης τους, όχι μόνο στην είσοδο
        if not isinstance(node, (ForStmt, WhileStmt)):
            self._trace(node.line, env)

        if isinstance(node, AssignStmt):
            val = self._eval(node.value, env)
            self._assign(node.target, val, env)

        elif isinstance(node, ReadStmt):
            for target in node.targets:
                raw = self._next_input(node.line)
                val = self._parse_input(raw, target, env.type_of(target.name))
                self._assign(target, val, env)

        elif isinstance(node, WriteStmt):
            parts = []
            for expr in node.values:
                v = self._eval(expr, env)
                parts.append(self._to_str(v))
            line_out = ' '.join(parts) + '\n'
            self._env = env   # μια συνάρτηση μέσα στο ΓΡΑΨΕ άφησε εδώ τις δικές της μεταβλητές
            self._emit(line_out)

        elif isinstance(node, WriteNlStmt):
            parts = []
            for expr in node.values:
                v = self._eval(expr, env)
                parts.append(self._to_str(v))
            line_out = ' '.join(parts)   # no trailing newline
            self._env = env
            self._emit(line_out)

        elif isinstance(node, SelectStmt):
            val = self._eval(node.expr, env)
            chosen = next((c.body for c in node.cases if self._case_matches(c, val, env)),
                          node.else_body)
            self._run_block(chosen, env)

        elif isinstance(node, IfStmt):
            cond = self._eval(node.condition, env)
            if self._to_bool(cond, node.line):
                self._run_block(node.then_body, env)
            else:
                self._run_block(node.else_body, env)

        elif isinstance(node, ForStmt):
            start = self._eval(node.start, env)
            end   = self._eval(node.end,   env)
            step  = self._eval(node.step,  env) if node.step else 1
            if not isinstance(step, (int, float)):
                raise RuntimeError_("Το ΜΕ_ΒΗΜΑ θέλει αριθμό", node.line)
            if step == 0:
                raise RuntimeError_("Το ΜΕ_ΒΗΜΑ δεν μπορεί να είναι 0, γιατί η επανάληψη δεν θα τελείωνε ποτέ", node.line)
            counter = VarRef(name=node.var, line=node.line, col=node.col)
            self._assign(counter, start, env)
            # Ο μετρητής κρατά και την τιμή που τερμάτισε τον βρόχο (1..3 → 4)
            while self._for_continues(node, end, step, env):
                self._tick()
                self._run_block(node.body, env)
                self._assign(counter, env.get(node.var) + step, env)

        elif isinstance(node, WhileStmt):
            while True:
                self._trace(node.line, env)
                if not self._to_bool(self._eval(node.condition, env), node.line):
                    break
                self._tick()
                self._run_block(node.body, env)

        elif isinstance(node, RepeatStmt):
            while True:
                self._tick()
                self._run_block(node.body, env)
                self._trace(node.condition.line, env)
                if self._to_bool(self._eval(node.condition, env), node.line):
                    break

        elif isinstance(node, CallStmt):
            self._call_procedure(node.name, node.args, env, node.line)

        elif isinstance(node, ReturnStmt):
            val = self._eval(node.value, env) if node.value else None
            raise ReturnSignal(val)

        else:
            pass   # unknown node — skip silently

    def _for_continues(self, node: ForStmt, end: Any, step: Any, env: Environment) -> bool:
        value = env.get(node.var)
        op = '<=' if step > 0 else '>='
        self._trace(node.line, env, f"{self._to_str(value)} {op} {self._to_str(end)}", counter=node.var)
        return value <= end if step > 0 else value >= end

    def _case_matches(self, case: CaseClause, value: Any, env: Environment) -> bool:
        return (any(value == self._eval(v, env) for v in case.values)
                or any(self._compare('<=', self._eval(low, env), value, case.line)
                       and self._compare('<=', value, self._eval(high, env), case.line)
                       for low, high in case.ranges)
                or any(self._compare(op, value, self._eval(v, env), case.line) for op, v in case.comparisons))

    # ── Expression evaluation ─────────────────────────────────────────────
    def _eval(self, node: Node, env: Environment) -> Any:
        self._tick()

        if isinstance(node, IntLiteral):    return node.value
        if isinstance(node, RealLiteral):   return node.value
        if isinstance(node, StringLiteral): return node.value
        if isinstance(node, BoolLiteral):   return node.value

        if isinstance(node, VarRef):
            return env.get(node.name, node.line)

        if isinstance(node, ArrayRef):
            row, position = self._array_cell(node, env)
            if row[position] is UNSET:
                shown = ','.join(str(self._eval(i, env)) for i in node.indices)
                raise RuntimeError_(f"Το στοιχείο {node.name}[{shown}] δεν έχει πάρει ακόμα τιμή", node.line)
            return row[position]

        if isinstance(node, UnaryOp):
            v = self._eval(node.operand, env)
            if node.op == '-':
                if not isinstance(v, (int, float)):
                    raise RuntimeError_(f"Το - θέλει αριθμό, όχι '{v}'", node.line)
                return -v
            if node.op == 'ΟΧΙ':
                return not self._to_bool(v, node.line)

        if isinstance(node, BinOp):
            return self._eval_binop(node, env)

        if isinstance(node, FuncCall):
            return self._call_function(node.name, node.args, env, node.line)

        raise RuntimeError_(f"Άγνωστος κόμβος AST: {type(node).__name__}", getattr(node, 'line', 0))

    def _eval_binop(self, node: BinOp, env: Environment) -> Any:
        op = node.op

        # Short-circuit logical
        if op == 'ΚΑΙ':
            l = self._to_bool(self._eval(node.left, env), node.line)
            if not l:
                return False
            return self._to_bool(self._eval(node.right, env), node.line)
        if op == 'Η':
            l = self._to_bool(self._eval(node.left, env), node.line)
            if l:
                return True
            return self._to_bool(self._eval(node.right, env), node.line)

        left  = self._eval(node.left,  env)
        right = self._eval(node.right, env)

        # String concatenation
        if op == '&':
            return self._concat(left, right, node.line)

        if op == '+' and (isinstance(left, str) or isinstance(right, str)):
            return self._concat(left, right, node.line)
        if op in ARITHMETIC_OPS:
            return self._arithmetic(op, self._num(left, node.line), self._num(right, node.line), node.line)

        return self._compare(op, left, right, node.line)

    def _compare(self, op: str, left: Any, right: Any, line: int) -> bool:
        if op == '=':
            return left == right
        if op == '<>':
            return left != right
        if op in ('<', '>', '<=', '>='):
            if isinstance(left, str) and isinstance(right, str):
                self._tick((len(left) + len(right)) // CELLS_PER_STEP)
                left, right = alphabetical_key(left), alphabetical_key(right)
            try:
                if op == '<':  return left < right
                if op == '>':  return left > right
                if op == '<=': return left <= right
                if op == '>=': return left >= right
            except TypeError:
                raise RuntimeError_(f"Δεν γίνεται να συγκρίνεις το '{left}' με το '{right}'", line)

        raise RuntimeError_(f"Άγνωστος τελεστής: '{op}'", line)

    def _arithmetic(self, op: str, left, right, line: int):
        if op in ('/', 'DIV', 'MOD') and right == 0:
            raise RuntimeError_(f"Διαίρεση με το μηδέν: δεξιά από το {op} βγήκε 0", line)
        if op in ('DIV', 'MOD'):
            if left != int(left) or right != int(right):
                raise RuntimeError_(f"Το {op} θέλει μόνο ακέραιους αριθμούς", line)
            left, right = int(left), int(right)
        if op == '^':
            self._check_power(left, right, line)

        try:
            if   op == '+':   result = left + right
            elif op == '-':   result = left - right
            elif op == '*':   result = left * right
            elif op == '/':   result = left / right
            elif op == 'DIV': result = left // right
            elif op == 'MOD': result = left % right
            else:             result = left ** right
        except OverflowError:
            raise self._too_large(line)

        too_large = (result.bit_length() > MAX_INT_BITS if isinstance(result, int)
                     else not math.isfinite(result))
        if too_large:
            raise self._too_large(line)
        return result

    def _check_power(self, base, exponent, line: int):
        """Reject powers that are undefined, or too large to even compute."""
        if base == 0 and exponent < 0:
            raise RuntimeError_("Το 0 δεν μπορεί να υψωθεί σε αρνητική δύναμη", line)
        if base < 0 and exponent != int(exponent):
            raise RuntimeError_("Ένας αρνητικός αριθμός υψώνεται μόνο σε ακέραια δύναμη", line)
        if (isinstance(base, int) and isinstance(exponent, int) and abs(base) > 1
                and abs(exponent) * (base.bit_length() - 1) > MAX_INT_BITS):
            raise self._too_large(line)

    @staticmethod
    def _too_large(line: int) -> RuntimeError_:
        return RuntimeError_("Το αποτέλεσμα είναι πολύ μεγάλος αριθμός", line)

    def _concat(self, left, right, line: int) -> str:
        result = self._to_str(left) + self._to_str(right)
        if len(result) > MAX_STRING:
            raise RuntimeError_(f"Το κείμενο έγινε πολύ μεγάλο (το όριο είναι {MAX_STRING} χαρακτήρες)", line)
        self._tick(len(result) // CELLS_PER_STEP)
        return result

    # ── Subprogram calls ──────────────────────────────────────────────────
    def _call_function(self, name: str, arg_nodes: List[Node], env: Environment, line: int) -> Any:
        upper = function_key(name, self._functions, BUILTINS)

        # Built-in check
        if upper in BUILTINS:
            args = [self._eval(a, env) for a in arg_nodes]
            try:
                return BUILTINS[upper](args)
            except RuntimeError_ as e:
                raise RuntimeError_(e.greek_message, line)
            except OverflowError:
                raise self._too_large(line)
            except (TypeError, ValueError):
                raise RuntimeError_(f"Η συνάρτηση {name} δεν δουλεύει με αυτή την τιμή", line)

        # User-defined function
        if upper not in self._functions:
            raise RuntimeError_(f"Δεν υπάρχει συνάρτηση '{name}'", line)
        func = self._functions[upper]
        # Οι συναρτήσεις δεν αλλάζουν τα ορίσματά τους, άρα δουλεύουν σε αντίγραφα των πινάκων
        args = [self._copy(self._argument(a, env)) for a in arg_nodes]
        child_env = self._make_subprogram_env(func, args)
        child_env.declare(func.name, func.ret_type)   # εδώ γράφεται το αποτέλεσμα

        try:
            self._run_subprogram(func, child_env, line)
        except ReturnSignal as rs:
            if rs.value is not None:
                return rs.value

        if child_env.raw(func.name) is UNSET:
            raise RuntimeError_(f"Η συνάρτηση '{func.name}' τελείωσε χωρίς αποτέλεσμα. "
                                f"Γράψε μέσα της {func.name} <- ...", line)
        return child_env.get(func.name)

    def _call_procedure(self, name: str, arg_nodes: List[Node], env: Environment, line: int):
        upper = name.upper()

        # Check built-ins that behave like procedures (none standard, but allows extension)
        if upper not in self._procedures:
            raise RuntimeError_(f"Δεν υπάρχει διαδικασία '{name}'", line)
        proc = self._procedures[upper]
        targets = [self._resolve_reference(a, env) for a in arg_nodes]
        args = [self._argument(a, env, may_be_unset=True) for a in targets]
        child_env = self._make_subprogram_env(proc, args)

        try:
            self._run_subprogram(proc, child_env, line)
        except ReturnSignal:
            pass

        for param, target in zip(proc.params, targets):
            if param.by_ref and self._is_assignable(target, env):
                self._assign(target, child_env.raw(param.name), env)

    def _run_subprogram(self, sub: Node, env: Environment, line: int):
        if self._depth >= MAX_CALL_DEPTH:
            raise RuntimeError_(
                f"Το '{sub.name}' καλεί τον εαυτό του πάνω από {MAX_CALL_DEPTH} φορές. "
                "Έλεγξε πότε πρέπει να σταματά", line)
        self._depth += 1
        try:
            self._run_block(sub.body, env)
        finally:
            self._depth -= 1

    def _argument(self, node: Node, env: Environment, may_be_unset: bool = False) -> Any:
        """Value of an argument. A procedure may receive a variable without a
        value, because giving it one is often the procedure's job."""
        if may_be_unset and isinstance(node, VarRef):
            return env.raw(node.name)
        if may_be_unset and isinstance(node, ArrayRef):
            row, position = self._array_cell(node, env)
            return row[position]
        return self._eval(node, env)

    def _make_subprogram_env(self, sub: Node, args: List[Any]) -> Environment:
        """Local environment of a FunctionDef/ProcedureDef with its arguments bound."""
        child_env = Environment(scope=sub.name)
        for c in sub.constants:
            child_env.set_constant(c.name, c.value)
        bound = {param.name.upper(): value for param, value in zip(sub.params, args)}
        for vd in sub.variables:
            for n in vd.names:
                child_env.declare(n, vd.var_type, bound.get(n.upper(), UNSET))
        for ad in sub.arrays:
            # Οι παράμετροι δηλώνονται και εδώ: το όρισμα δεν αντικαθίσταται από νέο πίνακα
            value = bound[ad.name.upper()] if ad.name.upper() in bound else self._make_array(ad.dims)
            child_env.declare(ad.name, ad.var_type, value)
        return child_env

    def _resolve_reference(self, node: Node, env: Environment) -> Node:
        """Freeze array indices at call time, so A[i] keeps naming the same
        element even if the procedure changes i."""
        if not isinstance(node, ArrayRef):
            return node
        indices = [IntLiteral(value=self._eval(i, env), line=node.line, col=node.col)
                   for i in node.indices]
        return ArrayRef(name=node.name, indices=indices, line=node.line, col=node.col)

    @staticmethod
    def _is_assignable(node: Node, env: Environment) -> bool:
        if isinstance(node, ArrayRef):
            return True
        return isinstance(node, VarRef) and not env.is_constant(node.name)

    # ── Assignment ────────────────────────────────────────────────────────
    def _assign(self, target: Node, value: Any, env: Environment):
        # Οι τύποι ελέγχονται πριν την εκτέλεση, εκτός από το ακέραιος ^ αρνητικός
        if isinstance(value, float) and env.type_of(target.name) == 'INT':
            raise RuntimeError_(f"Η '{target.name}' είναι ΑΚΕΡΑΙΑ, "
                                f"αλλά της δίνεις τον πραγματικό αριθμό {self._to_str(value)}", target.line)
        if isinstance(target, ArrayRef):
            row, position = self._array_cell(target, env)
            row[position] = value
        else:
            env.set(target.name, value)

    # ── Arrays ────────────────────────────────────────────────────────────
    def _make_array(self, dims: List[int]) -> list:
        if len(dims) > MAX_DIMENSIONS:
            raise RuntimeError_(f"Ένας πίνακας μπορεί να έχει ως {MAX_DIMENSIONS} διαστάσεις")
        cells = math.prod(dims)
        if cells > MAX_ARRAY_CELLS:
            raise RuntimeError_(f"Ο πίνακας είναι πολύ μεγάλος (το όριο είναι {MAX_ARRAY_CELLS} στοιχεία)")
        self._tick(cells * len(dims) // CELLS_PER_STEP)

        def build(sizes: List[int]) -> list:
            if len(sizes) == 1:
                return [UNSET] * sizes[0]
            return [build(sizes[1:]) for _ in range(sizes[0])]

        return build(dims)

    def _copy(self, value: Any) -> Any:
        if not isinstance(value, list):
            return value
        self._tick(len(value) // CELLS_PER_STEP)
        return [self._copy(item) for item in value]

    def _array_cell(self, node: ArrayRef, env: Environment) -> Tuple[list, int]:
        """The row that holds the element and its 0-based position there."""
        indices = [self._eval(i, env) for i in node.indices]
        row = env.get(node.name, node.line)
        for depth, index in enumerate(indices):
            if not 1 <= index <= len(row):
                shown = ','.join(map(str, indices))
                which = "Ο αριθμός" if len(indices) == 1 else f"Ο {depth + 1}ος αριθμός"
                raise RuntimeError_(f"Το στοιχείο {node.name}[{shown}] δεν υπάρχει. "
                                    f"{which} στις αγκύλες πρέπει να είναι από 1 ως {len(row)}", node.line)
            if depth < len(indices) - 1:
                row = row[index - 1]
        return row, indices[-1] - 1

    # ── I/O ──────────────────────────────────────────────────────────────
    def _next_input(self, line: int) -> str:
        if self._input_fn:
            return self._input_fn(line)
        if self._in_idx >= len(self._inputs):
            raise InputExhausted(
                "Το ΔΙΑΒΑΣΕ ζητά κι άλλη τιμή, αλλά δεν υπάρχει άλλη. "
                "Μήπως το πρόγραμμα διαβάζει περισσότερες φορές από όσες πρέπει;")
        val = self._inputs[self._in_idx].strip()
        self._in_idx += 1
        return val

    @staticmethod
    def _parse_input(raw: str, target: Node, var_type: str) -> Any:
        """Convert what the user typed to the declared type of the target."""
        if var_type == 'CHAR':
            return raw
        text = raw.strip()
        if var_type == 'BOOL' and plain_upper(text) in ('ΑΛΗΘΗΣ', 'ΨΕΥΔΗΣ'):
            return plain_upper(text) == 'ΑΛΗΘΗΣ'
        # Η Python δέχεται και το 1_000 και ψηφία άλλων αλφαβήτων
        numeric = var_type in ('INT', 'REAL') and text.isascii() and '_' not in text
        if numeric:
            try:
                return int(text)
            except ValueError:
                pass
        if numeric and var_type == 'REAL':
            try:
                number = float(text.replace(',', '.'))
                if math.isfinite(number):   # τα «nan» και «inf» δεν είναι αριθμοί
                    return number
            except ValueError:
                pass
        raise RuntimeError_(f"Έδωσες '{raw[:MAX_SHOWN_INPUT]}', αλλά η '{target.name}' είναι "
                            f"{TYPE_NAMES[var_type]} και θέλει {VALUE_NAMES[var_type]}", target.line)

    # ── Output helper ─────────────────────────────────────────────────────
    def _emit(self, text: str):
        if self._output_fn:
            self._output_fn(text)
        else:
            self._output.append(text)
            self._out_chars += len(text)
            if self._out_chars > MAX_OUTPUT:
                self._output.append('\n[Η έξοδος περικόπηκε]\n')
                raise StepLimitExceeded(TOO_MUCH_OUTPUT)

    # ── Helpers ───────────────────────────────────────────────────────────
    def _tick(self, cost: int = 1):
        self._steps += cost
        if self._steps > MAX_STEPS:
            raise StepLimitExceeded(TOO_MANY_STEPS)
        if self._steps >= self._next_clock:
            self._next_clock = self._steps + STEPS_PER_CLOCK
            if time.thread_time() > self._deadline:
                raise StepLimitExceeded(TOO_MANY_STEPS)

    @staticmethod
    def _num(v: Any, line: int) -> float:
        if isinstance(v, (int, float)):
            return v
        if isinstance(v, str):
            try:
                return float(v)
            except ValueError:
                pass
        raise RuntimeError_(f"Εδώ χρειάζεται αριθμός, όχι '{v}'", line)

    @staticmethod
    def _to_bool(v: Any, line: int) -> bool:
        if isinstance(v, bool):
            return v
        if isinstance(v, int):
            return v != 0
        raise RuntimeError_(f"Εδώ χρειάζεται συνθήκη, όχι '{v}'", line)

    @staticmethod
    def _to_str(v: Any) -> str:
        if isinstance(v, bool):
            return 'ΑΛΗΘΗΣ' if v else 'ΨΕΥΔΗΣ'
        if isinstance(v, float):
            if v == int(v) and abs(v) < 1e15:
                return str(int(v))
            return str(float(f'{v:.{SHOWN_DIGITS}g}'))
        return str(v)
