# -*- coding: utf-8 -*-
"""
Recursive-descent parser for ΓΛΩΣΣΑ.
Converts a flat token list into an AST (see ast_nodes.py).
"""

from __future__ import annotations
from dataclasses import dataclass
from typing import List, Optional, Tuple

from .lexer import KEYWORDS, Token, TokenType
from .ast_nodes import *
from .words import closest_keyword, did_you_mean, plain_upper


class ParseError(Exception):
    def __init__(self, message: str, line: int, col: int):
        super().__init__(message)
        self.line = line
        self.col  = col
        self.greek_message = message


@dataclass
class Block:
    """Εντολή που περιμένει το τέλος της, π.χ. ένα ΑΝ μέχρι το ΤΕΛΟΣ_ΑΝ."""
    opener: Token
    closer: str
    ends: Tuple[TokenType, ...]   # όσα τελειώνουν το τμήμα εντολών που διαβάζεται τώρα


# Λέξεις που δεν αρχίζουν εντολή: κλείνουν ή συνεχίζουν μία που άνοιξε πιο πάνω
_CONTINUATIONS = (
    TokenType.KW_ELSE, TokenType.KW_ELSEIF, TokenType.KW_END_IF, TokenType.KW_CASE, TokenType.KW_END_SELECT,
    TokenType.KW_END_LOOP, TokenType.KW_UNTIL,
    TokenType.KW_END_PROGRAM, TokenType.KW_END_FUNCTION, TokenType.KW_END_PROCEDURE,
)
_SYMBOL_NAMES = {
    TokenType.LPAREN: "η παρένθεση (", TokenType.RPAREN: "η παρένθεση )",
    TokenType.LBRACKET: "η αγκύλη [", TokenType.RBRACKET: "η αγκύλη ]",
    TokenType.COLON: "η άνω και κάτω τελεία :",
}
_NEW_UNITS = (TokenType.KW_PROGRAM, TokenType.KW_FUNCTION, TokenType.KW_PROCEDURE)


class Parser:
    def __init__(self, tokens: List[Token]):
        # Filter out NEWLINE tokens — we use them only to separate statements
        # but handle them explicitly in statement parsing.
        self._tokens  = tokens
        self._pos     = 0
        self._blocks: List[Block] = []

    # ── Internal helpers ──────────────────────────────────────────────────────
    def _peek(self, offset: int = 0) -> Token:
        idx = self._pos + offset
        if idx < len(self._tokens):
            return self._tokens[idx]
        return self._tokens[-1]   # EOF

    def _advance(self) -> Token:
        tok = self._tokens[self._pos]
        if self._pos < len(self._tokens) - 1:
            self._pos += 1
        return tok

    def _check(self, *types: TokenType) -> bool:
        return self._peek().type in types

    def _match(self, *types: TokenType) -> Optional[Token]:
        if self._check(*types):
            return self._advance()
        return None

    def _expect(self, ttype: TokenType, hint: str = "") -> Token:
        tok = self._peek()
        if tok.type != ttype:
            raise ParseError(self._missing(ttype, hint, tok), tok.line, tok.col)
        return self._advance()

    def _missing(self, ttype: TokenType, hint: str, tok: Token) -> str:
        at_end = tok.type in (TokenType.NEWLINE, TokenType.EOF)
        if ttype == TokenType.IDENT:
            if at_end:
                return f"Η γραμμή δεν είναι ολοκληρωμένη. Χρειάζεται {hint}"
            if tok.value in KEYWORDS:
                return f"Εδώ χρειάζεται {hint}. Το {tok.value} είναι λέξη της ΓΛΩΣΣΑΣ και δεν γίνεται όνομα"
            return f"Εδώ χρειάζεται {hint}, όχι {self._shown(tok)}"
        if tok.type == TokenType.IDENT:
            meant = closest_keyword(tok.value, KEYWORDS)
            if meant and KEYWORDS[meant] == ttype:
                return did_you_mean(tok.value, meant)
        what = _SYMBOL_NAMES.get(ttype, f"το {hint}")
        return f"Λείπει {what}" if at_end else f"Λείπει {what} πριν από το {self._shown(tok)}"

    @staticmethod
    def _shown(tok: Token) -> str:
        if tok.type == TokenType.EOF:
            return "τέλος του κώδικα"
        if tok.type == TokenType.NEWLINE:
            return "τέλος της γραμμής"
        if tok.type in (TokenType.BOOL_TRUE, TokenType.BOOL_FALSE):
            return "'ΑΛΗΘΗΣ'" if tok.value else "'ΨΕΥΔΗΣ'"
        return f"'{tok.value}'"

    def _skip_newlines(self):
        while self._check(TokenType.NEWLINE):
            self._advance()

    def _error(self, msg: str) -> ParseError:
        tok = self._peek()
        return ParseError(msg, tok.line, tok.col)

    # ── Entry point ───────────────────────────────────────────────────────────
    def parse(self) -> Program:
        try:
            return self._parse_program()
        except RecursionError:
            raise self._error("Υπάρχουν πάρα πολλές παρενθέσεις ή εντολές η μία μέσα στην άλλη")

    def _parse_program(self) -> Program:
        self._skip_newlines()
        if self._check(TokenType.EOF):
            raise self._error("Δεν έχεις γράψει πρόγραμμα ακόμα. Ξεκίνα με ΠΡΟΓΡΑΜΜΑ και ένα όνομα")
        tok = self._expect(TokenType.KW_PROGRAM, "ΠΡΟΓΡΑΜΜΑ")
        name_tok = self._expect(TokenType.IDENT, "όνομα προγράμματος")
        self._skip_newlines()

        constants, variables, arrays, functions, procedures = self._parse_decl_sections()

        self._expect(TokenType.KW_BEGIN, "ΑΡΧΗ")
        self._skip_newlines()
        body = self._parse_block(tok, "ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ", TokenType.KW_END_PROGRAM)
        self._advance()
        # optional program name after ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ (skip any non-newline token)
        if not self._check(TokenType.NEWLINE, TokenType.EOF):
            self._advance()

        # Στο σχολικό βιβλίο τα υποπρογράμματα γράφονται μετά το κύριο πρόγραμμα
        later_functions, later_procedures = self._parse_trailing_subprograms()
        functions.extend(later_functions)
        procedures.extend(later_procedures)
        self._reject_duplicate_names([*functions, *procedures])

        return Program(
            name=name_tok.value,
            constants=constants,
            variables=variables,
            arrays=arrays,
            functions=functions,
            procedures=procedures,
            body=body,
            line=tok.line, col=tok.col,
        )

    @staticmethod
    def _reject_duplicate_names(subprograms: List[Node]):
        seen = set()
        for sub in subprograms:
            if sub.name.upper() in seen:
                raise ParseError(f"Υπάρχουν δύο υποπρογράμματα με το όνομα '{sub.name}'. Άλλαξε το ένα",
                                 sub.line, sub.col)
            seen.add(sub.name.upper())

    def _parse_trailing_subprograms(self) -> Tuple[List[FunctionDef], List[ProcedureDef]]:
        functions:  List[FunctionDef]  = []
        procedures: List[ProcedureDef] = []
        self._skip_newlines()
        while not self._check(TokenType.EOF):
            if self._check(TokenType.KW_FUNCTION):
                functions.append(self._parse_function())
            elif self._check(TokenType.KW_PROCEDURE):
                procedures.append(self._parse_procedure())
            else:
                tok = self._peek()
                raise self._error(
                    f"Μετά το ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ γράφονται μόνο συναρτήσεις και διαδικασίες, όχι {self._shown(tok)}")
            self._skip_newlines()
        return functions, procedures

    # ── Declaration sections ───────────────────────────────────────────────────
    def _parse_decl_sections(self):
        constants:  List[ConstDecl]   = []
        variables:  List[VarDecl]     = []
        arrays:     List[ArrayDecl]   = []
        functions:  List[FunctionDef] = []
        procedures: List[ProcedureDef]= []

        while True:
            self._skip_newlines()
            if self._check(TokenType.KW_CONSTANTS):
                self._advance()
                self._skip_newlines()
                constants.extend(self._parse_constants())
            elif self._check(TokenType.KW_VARIABLES):
                self._advance()
                self._skip_newlines()
                v, a = self._parse_variables(constants)
                variables.extend(v); arrays.extend(a)
            elif self._check(TokenType.KW_ARRAYS):
                self._advance()
                self._skip_newlines()
                arrays.extend(self._parse_arrays(constants))
            elif self._check(TokenType.KW_FUNCTION):
                functions.append(self._parse_function())
                self._skip_newlines()
            elif self._check(TokenType.KW_PROCEDURE):
                procedures.append(self._parse_procedure())
                self._skip_newlines()
            else:
                break

        return constants, variables, arrays, functions, procedures

    def _parse_constants(self) -> List[ConstDecl]:
        decls = []
        while self._check(TokenType.IDENT):
            tok  = self._advance()
            name = tok.value
            self._expect(TokenType.EQ, "=")
            val_tok = self._peek()
            if self._match(TokenType.INTEGER):
                val = val_tok.value
            elif self._match(TokenType.REAL):
                val = val_tok.value
            elif self._match(TokenType.STRING):
                val = val_tok.value
            elif self._match(TokenType.BOOL_TRUE):
                val = True
            elif self._match(TokenType.BOOL_FALSE):
                val = False
            else:
                # handle negative numbers
                if self._match(TokenType.MINUS):
                    n = self._peek()
                    if self._match(TokenType.INTEGER):
                        val = -n.value
                    elif self._match(TokenType.REAL):
                        val = -n.value
                    else:
                        raise self._error("Μετά το - χρειάζεται αριθμός")
                else:
                    raise self._error(f"Η σταθερά '{name}' χρειάζεται μία τιμή, π.χ. {name} = 10")
            decls.append(ConstDecl(name=name, value=val, line=tok.line, col=tok.col))
            self._skip_newlines()
        return decls

    def _parse_variables(self, constants: List[ConstDecl]) -> Tuple[List[VarDecl], List[ArrayDecl]]:
        """Returns (var_decls, inline_array_decls).
        Handles inline arrays: ΑΚΕΡΑΙΕΣ: i, arr[100], j
        """
        var_decls: List[VarDecl] = []
        arr_decls: List[ArrayDecl] = []
        TYPE_MAP = {
            TokenType.KW_TYPE_INT:  'INT',
            TokenType.KW_TYPE_REAL: 'REAL',
            TokenType.KW_TYPE_CHAR: 'CHAR',
            TokenType.KW_TYPE_BOOL: 'BOOL',
        }
        while self._check(*TYPE_MAP.keys()):
            type_tok = self._advance()
            var_type = TYPE_MAP[type_tok.type]
            self._expect(TokenType.COLON, ":")
            # Parse comma-separated list of names, possibly with [dims] for inline arrays
            names = []   # plain variable names for this type line
            while True:
                name_tok = self._expect(TokenType.IDENT, "όνομα μεταβλητής")
                if self._check(TokenType.LBRACKET):
                    # Inline array declaration: name[d1, d2, ...]
                    self._advance()
                    dims = self._parse_dimensions(constants)
                    arr_decls.append(ArrayDecl(name=name_tok.value, dims=dims,
                                               var_type=var_type,
                                               line=name_tok.line, col=name_tok.col))
                else:
                    names.append(name_tok.value)
                if not self._match(TokenType.COMMA):
                    break
            if names:
                var_decls.append(VarDecl(names=names, var_type=var_type,
                                         line=type_tok.line, col=type_tok.col))
            self._skip_newlines()
        if self._check(TokenType.IDENT):
            name = self._peek().value
            meant = closest_keyword(name, KEYWORDS)
            raise self._error(did_you_mean(name, meant) if meant else
                              f"Γράψε πρώτα τον τύπο για το '{name}', π.χ. ΑΚΕΡΑΙΕΣ: {name}")
        return var_decls, arr_decls

    def _parse_dimensions(self, constants: List[ConstDecl]) -> List[int]:
        """Array sizes up to the closing bracket: numbers or integer constants."""
        sizes = {c.name.upper(): c.value for c in constants}
        dims = []
        while True:
            tok = self._peek()
            if self._match(TokenType.INTEGER):
                size = tok.value
            else:
                self._expect(TokenType.IDENT, "το μέγεθος του πίνακα")
                size = sizes.get(tok.value.upper())
            if type(size) is not int or size < 1:
                raise ParseError(f"Το μέγεθος του πίνακα δεν μπορεί να είναι '{tok.value}'. Γράψε έναν ακέραιο "
                                 "από το 1 και πάνω, ή μια σταθερά από τις ΣΤΑΘΕΡΕΣ", tok.line, tok.col)
            dims.append(size)
            if not self._match(TokenType.COMMA):
                break
        self._expect(TokenType.RBRACKET, "]")
        return dims

    def _parse_arrays(self, constants: List[ConstDecl]) -> List[ArrayDecl]:
        decls = []
        TYPE_MAP = {
            TokenType.KW_TYPE_INT:  'INT',
            TokenType.KW_TYPE_REAL: 'REAL',
            TokenType.KW_TYPE_CHAR: 'CHAR',
            TokenType.KW_TYPE_BOOL: 'BOOL',
        }
        while self._check(TokenType.IDENT):
            tok  = self._advance()
            name = tok.value
            self._expect(TokenType.LBRACKET, "[")
            dims = self._parse_dimensions(constants)
            self._expect(TokenType.COLON, ":")
            if not self._check(*TYPE_MAP.keys()):
                raise self._error("Μετά την : χρειάζεται ο τύπος του πίνακα, π.χ. ΑΚΕΡΑΙΕΣ")
            type_tok = self._advance()
            var_type = TYPE_MAP[type_tok.type]
            decls.append(ArrayDecl(name=name, dims=dims, var_type=var_type, line=tok.line, col=tok.col))
            self._skip_newlines()
        return decls

    # ── Function / Procedure definitions ──────────────────────────────────────
    def _parse_params(self) -> List[Param]:
        params = []
        self._expect(TokenType.LPAREN, "(")
        if not self._check(TokenType.RPAREN):
            params.append(self._parse_single_param())
            while self._match(TokenType.SEMICOLON if False else TokenType.COMMA):
                if self._check(TokenType.RPAREN):
                    break
                params.append(self._parse_single_param())
        self._expect(TokenType.RPAREN, ")")
        return params

    def _parse_single_param(self) -> Param:
        # Optional VAR keyword for pass-by-reference (extended syntax)
        by_ref = False
        tok = self._peek()
        name = self._expect(TokenType.IDENT, "όνομα παραμέτρου").value
        return Param(name=name, var_type='ANY', by_ref=by_ref, line=tok.line, col=tok.col)

    def _parse_subprogram_body(self) -> Tuple:
        """Parse optional local ΣΤΑΘΕΡΕΣ, ΜΕΤΑΒΛΗΤΕΣ, ΠΙΝΑΚΕΣ then ΑΡΧΗ."""
        constants: List[ConstDecl] = []
        variables: List[VarDecl]   = []
        arrays:    List[ArrayDecl]  = []
        self._skip_newlines()
        while True:
            if self._check(TokenType.KW_CONSTANTS):
                self._advance(); self._skip_newlines()
                constants.extend(self._parse_constants())
            elif self._check(TokenType.KW_VARIABLES):
                self._advance(); self._skip_newlines()
                v, a = self._parse_variables(constants)
                variables.extend(v); arrays.extend(a)
            elif self._check(TokenType.KW_ARRAYS):
                self._advance(); self._skip_newlines()
                arrays.extend(self._parse_arrays(constants))
            else:
                break
        return constants, variables, arrays

    def _parse_function(self) -> FunctionDef:
        tok = self._expect(TokenType.KW_FUNCTION, "ΣΥΝΑΡΤΗΣΗ")
        name = self._expect(TokenType.IDENT, "όνομα συνάρτησης").value
        params = self._parse_params()
        self._expect(TokenType.COLON, ":")
        TYPE_MAP = {
            TokenType.KW_TYPE_INT:  'INT',
            TokenType.KW_TYPE_REAL: 'REAL',
            TokenType.KW_TYPE_CHAR: 'CHAR',
            TokenType.KW_TYPE_BOOL: 'BOOL',
        }
        if not self._check(*TYPE_MAP.keys()):
            raise self._error("Μετά την : χρειάζεται ο τύπος της συνάρτησης, π.χ. ΑΚΕΡΑΙΑ")
        ret_type = TYPE_MAP[self._advance().type]
        self._skip_newlines()
        constants, variables, arrays = self._parse_subprogram_body()
        self._expect(TokenType.KW_BEGIN, "ΑΡΧΗ")
        self._skip_newlines()
        body = self._parse_block(tok, "ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ", TokenType.KW_END_FUNCTION)
        self._advance()
        self._skip_newlines()
        return FunctionDef(name=name, params=params, ret_type=ret_type,
                           constants=constants, variables=variables, arrays=arrays,
                           body=body, line=tok.line, col=tok.col)

    def _parse_procedure(self) -> ProcedureDef:
        tok = self._expect(TokenType.KW_PROCEDURE, "ΔΙΑΔΙΚΑΣΙΑ")
        name = self._expect(TokenType.IDENT, "όνομα διαδικασίας").value
        params = self._parse_params() if self._check(TokenType.LPAREN) else []
        # Στη ΓΛΩΣΣΑ οι διαδικασίες επιστρέφουν τιμές μέσω των παραμέτρων τους
        for param in params:
            param.by_ref = True
        self._skip_newlines()
        constants, variables, arrays = self._parse_subprogram_body()
        self._expect(TokenType.KW_BEGIN, "ΑΡΧΗ")
        self._skip_newlines()
        body = self._parse_block(tok, "ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ", TokenType.KW_END_PROCEDURE)
        self._advance()
        self._skip_newlines()
        return ProcedureDef(name=name, params=params,
                            constants=constants, variables=variables, arrays=arrays,
                            body=body, line=tok.line, col=tok.col)

    # ── Statement list ────────────────────────────────────────────────────────
    def _parse_block(self, opener: Token, closer: str, *ends: TokenType) -> List[Node]:
        """Οι εντολές μέχρι ένα από τα ends, που μένει για να το διαβάσει όποιος κάλεσε."""
        self._blocks.append(Block(opener, closer, ends))
        body = self._parse_statement_list(*ends)
        if self._check(TokenType.EOF):
            raise self._unclosed()
        self._blocks.pop()
        return body

    def _unclosed(self) -> ParseError:
        block = self._blocks[-1]
        return ParseError(f"Λείπει το {block.closer}. Αυτό το «{block.opener.value}» δεν κλείνει πουθενά",
                          block.opener.line, block.opener.col)

    def _parse_statement_list(self, *terminators: TokenType) -> List[Node]:
        stmts = []
        while not self._check(*terminators) and not self._check(TokenType.EOF):
            self._skip_newlines()
            if self._check(*terminators) or self._check(TokenType.EOF):
                break
            stmt = self._parse_statement()
            if stmt is not None:
                stmts.append(stmt)
            self._skip_newlines()
        return stmts

    # ── Single statement ──────────────────────────────────────────────────────
    def _parse_statement(self) -> Optional[Node]:
        tok = self._peek()

        if self._check(TokenType.NEWLINE):
            self._advance()
            return None

        # ΔΙΑΒΑΣΕ
        if self._check(TokenType.KW_READ):
            return self._parse_read()

        # ΓΡΑΨΕ
        if self._check(TokenType.KW_WRITE):
            return self._parse_write()

        # ΓΡΑΨΕ_ (no newline)
        if self._check(TokenType.KW_WRITE_NOLINE):
            return self._parse_write_noline()

        # ΑΝ
        if self._check(TokenType.KW_IF):
            return self._parse_if()

        # ΕΠΙΛΕΞΕ
        if self._check(TokenType.KW_SELECT):
            return self._parse_select()

        # ΓΙΑ
        if self._check(TokenType.KW_FOR):
            return self._parse_for()

        # ΟΣΟ
        if self._check(TokenType.KW_WHILE):
            return self._parse_while()

        # ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ
        if self._check(TokenType.KW_REPEAT):
            return self._parse_repeat()

        # ΚΑΛΕΣΕ
        if self._check(TokenType.KW_CALL):
            return self._parse_call()

        # ΕΠΙΣΤΡΕΦΕ
        if self._check(TokenType.KW_RETURN):
            tok2 = self._advance()
            if self._check(TokenType.NEWLINE) or self._check(TokenType.EOF):
                return ReturnStmt(value=None, line=tok2.line, col=tok2.col)
            value = self._parse_expr()
            return ReturnStmt(value=value, line=tok2.line, col=tok2.col)

        # Assignment: IDENT ← expr  or  IDENT[indices] ← expr
        if self._check(TokenType.IDENT):
            return self._parse_assign_or_call()

        raise self._not_a_statement(tok)

    def _not_a_statement(self, tok: Token) -> ParseError:
        if tok.type in _CONTINUATIONS or tok.type in _NEW_UNITS:
            # Αν ανήκει σε εξωτερική εντολή, αυτό που λείπει είναι το τέλος της εσωτερικής
            if tok.type in _NEW_UNITS or any(tok.type in block.ends for block in self._blocks):
                return self._unclosed()
            return self._error(f"Το {tok.value} περισσεύει. Δεν υπάρχει πιο πάνω εντολή που να ταιριάζει μαζί του")
        if tok.type == TokenType.COMMA:
            return self._error("Το κόμμα εδώ περισσεύει. Οι δεκαδικοί γράφονται με τελεία, π.χ. 1.5")
        return self._error(f"Μια εντολή δεν αρχίζει με {self._shown(tok)}. Έλεγξε και το τέλος της προηγούμενης εντολής")

    def _not_an_assignment(self, name: str) -> ParseError:
        """Όνομα στην αρχή εντολής, χωρίς ← μετά: συνήθως = αντί για ←, ή λέξη με λάθος γράμμα."""
        after = self._peek()
        if after.type in (TokenType.EQ, TokenType.COLON):
            return self._error(f"Η τιμή δίνεται με <- και όχι με =, π.χ. {name} <- 5")
        joined = plain_upper(f"{name}_{after.value}")
        if joined in KEYWORDS:
            return self._error(f"Το {joined} γράφεται με κάτω παύλα, χωρίς κενό")
        meant = closest_keyword(name, KEYWORDS)
        if meant:
            return self._error(did_you_mean(name, meant))
        return self._error(f"Η γραμμή δεν είναι ολοκληρωμένη. Τι να γίνει με το '{name}'; Για να του δώσεις τιμή γράψε {name} <- ...")

    def _parse_read(self) -> ReadStmt:
        tok = self._advance()   # consume ΔΙΑΒΑΣΕ
        targets = [self._parse_lvalue()]
        while self._match(TokenType.COMMA):
            targets.append(self._parse_lvalue())
        return ReadStmt(targets=targets, line=tok.line, col=tok.col)

    def _parse_write(self) -> WriteStmt:
        tok = self._advance()   # consume ΓΡΑΨΕ
        if self._check(TokenType.NEWLINE, TokenType.EOF):
            return WriteStmt(values=[], line=tok.line, col=tok.col)   # κενή γραμμή
        values = [self._parse_expr()]
        while self._match(TokenType.COMMA):
            values.append(self._parse_expr())
        return WriteStmt(values=values, line=tok.line, col=tok.col)

    def _parse_write_noline(self) -> WriteNlStmt:
        tok = self._advance()   # consume ΓΡΑΨΕ_
        values = [self._parse_expr()]
        while self._match(TokenType.COMMA):
            values.append(self._parse_expr())
        return WriteNlStmt(values=values, line=tok.line, col=tok.col)

    def _parse_if(self) -> IfStmt:
        tok = self._advance()   # ΑΝ
        cond = self._parse_expr()
        self._expect(TokenType.KW_THEN, "ΤΟΤΕ")
        self._skip_newlines()
        then_body = self._parse_block(
            tok, "ΤΕΛΟΣ_ΑΝ", TokenType.KW_ELSE, TokenType.KW_ELSEIF, TokenType.KW_END_IF)

        # Collect ΑΛΛΙΩΣ_ΑΝ branches
        elseif_branches = []
        while self._check(TokenType.KW_ELSEIF):
            elif_tok = self._advance()
            elif_cond = self._parse_expr()
            self._expect(TokenType.KW_THEN, "ΤΟΤΕ")
            self._skip_newlines()
            elif_body = self._parse_block(
                tok, "ΤΕΛΟΣ_ΑΝ", TokenType.KW_ELSE, TokenType.KW_ELSEIF, TokenType.KW_END_IF)
            elseif_branches.append((elif_tok, elif_cond, elif_body))

        else_body: List[Node] = []
        if self._match(TokenType.KW_ELSE):
            self._skip_newlines()
            else_body = self._parse_block(tok, "ΤΕΛΟΣ_ΑΝ", TokenType.KW_END_IF)
        self._advance()   # ΤΕΛΟΣ_ΑΝ

        # Build nested IfStmt from innermost out
        result_else = else_body
        for elif_tok, elif_cond, elif_body in reversed(elseif_branches):
            result_else = [IfStmt(condition=elif_cond, then_body=elif_body,
                                  else_body=result_else,
                                  line=elif_tok.line, col=elif_tok.col)]

        return IfStmt(condition=cond, then_body=then_body, else_body=result_else,
                      line=tok.line, col=tok.col)

    def _parse_select(self) -> SelectStmt:
        tok = self._advance()   # ΕΠΙΛΕΞΕ
        expr = self._parse_expr()
        self._skip_newlines()
        cases: List[CaseClause] = []
        else_body: List[Node] = []
        while self._check(TokenType.KW_CASE):
            case_tok = self._advance()   # ΠΕΡΙΠΤΩΣΗ
            if self._check(TokenType.KW_ELSE):
                # ΠΕΡΙΠΤΩΣΗ ΑΛΛΙΩΣ
                self._advance()
                self._match(TokenType.COLON)   # προαιρετική· στο σχολικό βιβλίο δεν υπάρχει
                self._skip_newlines()
                else_body = self._parse_block(tok, "ΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ", TokenType.KW_CASE, TokenType.KW_END_SELECT)
            else:
                values, ranges, comparisons = self._parse_case_values()
                self._match(TokenType.COLON)
                self._skip_newlines()
                body = self._parse_block(tok, "ΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ", TokenType.KW_CASE, TokenType.KW_END_SELECT)
                cases.append(CaseClause(values=values, ranges=ranges, comparisons=comparisons, body=body,
                                        line=case_tok.line, col=case_tok.col))
        self._expect(TokenType.KW_END_SELECT, "ΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ")
        return SelectStmt(expr=expr, cases=cases, else_body=else_body,
                          line=tok.line, col=tok.col)

    def _parse_case_values(self) -> Tuple[list, list, list]:
        """Comma-separated values (5), ranges (1..9) and comparisons (< 10)."""
        values, ranges, comparisons = [], [], []
        while True:
            if self._check(*self._CMP_OPS):
                op = self._CMP_OPS[self._advance().type]
                comparisons.append((op, self._parse_add()))
            else:
                value = self._parse_add()
                if self._match(TokenType.DOTDOT):
                    ranges.append((value, self._parse_add()))
                else:
                    values.append(value)
            if not self._match(TokenType.COMMA):
                return values, ranges, comparisons

    def _parse_for(self) -> ForStmt:
        tok = self._advance()   # ΓΙΑ
        var_tok = self._expect(TokenType.IDENT, "μία μεταβλητή για μετρητής")
        self._expect(TokenType.KW_FROM, "ΑΠΟ")
        start = self._parse_expr()
        self._expect(TokenType.KW_TO, "ΜΕΧΡΙ")
        end   = self._parse_expr()
        step  = None
        if self._match(TokenType.KW_STEP):
            # ΜΕ_ΒΗΜΑ (single token)
            step = self._parse_expr()
        elif self._check(TokenType.KW_ME):
            # ΜΕ ΒΗΜΑ (two separate tokens)
            self._advance()   # consume ΜΕ
            # next should be ΒΗΜΑ keyword or identifier with value ΒΗΜΑ
            if self._check(TokenType.KW_STEP_WORD):
                self._advance()
            elif self._check(TokenType.IDENT) and self._peek().value.upper() == 'ΒΗΜΑ':
                self._advance()
            else:
                raise self._error("Μετά το ΜΕ χρειάζεται ΒΗΜΑ, π.χ. ΜΕ_ΒΗΜΑ 2")
            step = self._parse_expr()
        self._skip_newlines()
        body = self._parse_block(tok, "ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ", TokenType.KW_END_LOOP)
        self._advance()
        return ForStmt(var=var_tok.value, start=start, end=end, step=step, body=body,
                       line=tok.line, col=tok.col)

    def _parse_while(self) -> WhileStmt:
        tok = self._advance()   # ΟΣΟ
        cond = self._parse_expr()
        self._expect(TokenType.KW_DO, "ΕΠΑΝΑΛΑΒΕ")
        self._skip_newlines()
        body = self._parse_block(tok, "ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ", TokenType.KW_END_LOOP)
        self._advance()
        return WhileStmt(condition=cond, body=body, line=tok.line, col=tok.col)

    def _parse_repeat(self) -> RepeatStmt:
        tok = self._advance()   # ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ
        self._skip_newlines()
        body = self._parse_block(tok, "ΜΕΧΡΙΣ_ΟΤΟΥ", TokenType.KW_UNTIL)
        self._advance()
        cond = self._parse_expr()
        return RepeatStmt(body=body, condition=cond, line=tok.line, col=tok.col)

    def _parse_call(self) -> CallStmt:
        tok = self._advance()   # ΚΑΛΕΣΕ
        name_tok = self._expect(TokenType.IDENT, "όνομα διαδικασίας")
        args = self._parse_arg_list() if self._check(TokenType.LPAREN) else []
        return CallStmt(name=name_tok.value, args=args, line=tok.line, col=tok.col)

    def _parse_assign_or_call(self) -> Node:
        """IDENT may be start of assignment or a procedure call without ΚΑΛΕΣΕ."""
        tok  = self._advance()   # IDENT
        name = tok.value

        # Array element: name[...] ← expr
        if self._check(TokenType.LBRACKET):
            self._advance()
            indices = [self._parse_expr()]
            while self._match(TokenType.COMMA):
                indices.append(self._parse_expr())
            self._expect(TokenType.RBRACKET, "]")
            if not self._match(TokenType.ASSIGN):
                raise self._not_an_assignment(name)
            value = self._parse_expr()
            return AssignStmt(
                target=ArrayRef(name=name, indices=indices, line=tok.line, col=tok.col),
                value=value, line=tok.line, col=tok.col)

        # Variable assignment: name ← expr
        if self._check(TokenType.ASSIGN):
            self._advance()
            value = self._parse_expr()
            return AssignStmt(
                target=VarRef(name=name, line=tok.line, col=tok.col),
                value=value, line=tok.line, col=tok.col)

        # Implicit procedure call (without ΚΑΛΕΣΕ): name(args)
        if self._check(TokenType.LPAREN):
            args = self._parse_arg_list()
            return CallStmt(name=name, args=args, line=tok.line, col=tok.col)

        raise self._not_an_assignment(name)

    def _parse_lvalue(self) -> Node:
        tok = self._expect(TokenType.IDENT, "μία μεταβλητή")
        if self._check(TokenType.LBRACKET):
            self._advance()
            indices = [self._parse_expr()]
            while self._match(TokenType.COMMA):
                indices.append(self._parse_expr())
            self._expect(TokenType.RBRACKET, "]")
            return ArrayRef(name=tok.value, indices=indices, line=tok.line, col=tok.col)
        return VarRef(name=tok.value, line=tok.line, col=tok.col)

    def _parse_arg_list(self) -> List[Node]:
        args = []
        self._expect(TokenType.LPAREN, "(")
        if not self._check(TokenType.RPAREN):
            args.append(self._parse_expr())
            while self._match(TokenType.COMMA):
                if self._check(TokenType.RPAREN):
                    break
                args.append(self._parse_expr())
        self._expect(TokenType.RPAREN, ")")
        return args

    # ── Expression parsing (Pratt / recursive descent) ────────────────────────
    def _parse_expr(self) -> Node:
        return self._parse_or()

    def _parse_or(self) -> Node:
        left = self._parse_and()
        while self._check(TokenType.KW_OR):
            tok = self._advance()
            right = self._parse_and()
            left = BinOp(op='Η', left=left, right=right, line=tok.line, col=tok.col)
        return left

    def _parse_and(self) -> Node:
        left = self._parse_not()
        while self._check(TokenType.KW_AND):
            tok = self._advance()
            right = self._parse_not()
            left = BinOp(op='ΚΑΙ', left=left, right=right, line=tok.line, col=tok.col)
        return left

    def _parse_not(self) -> Node:
        if self._check(TokenType.KW_NOT):
            tok = self._advance()
            operand = self._parse_not()
            return UnaryOp(op='ΟΧΙ', operand=operand, line=tok.line, col=tok.col)
        return self._parse_comparison()

    _CMP_OPS = {
        TokenType.EQ:  '=',
        TokenType.NEQ: '<>',
        TokenType.LT:  '<',
        TokenType.GT:  '>',
        TokenType.LTE: '<=',
        TokenType.GTE: '>=',
    }

    def _parse_comparison(self) -> Node:
        left = self._parse_concat()
        while self._check(*self._CMP_OPS.keys()):
            tok = self._advance()
            op  = self._CMP_OPS[tok.type]
            if self._check(*self._CMP_OPS):   # ==, =<, =>
                raise self._error("Η σύγκριση δεν είναι γραμμένη σωστά. "
                                  "Διάλεξε ένα από τα: =  <>  <  >  <=  >=")
            right = self._parse_concat()
            left = BinOp(op=op, left=left, right=right, line=tok.line, col=tok.col)
        return left

    def _parse_concat(self) -> Node:
        left = self._parse_add()
        while self._check(TokenType.AMPERSAND):
            tok = self._advance()
            right = self._parse_add()
            left = BinOp(op='&', left=left, right=right, line=tok.line, col=tok.col)
        return left

    def _parse_add(self) -> Node:
        left = self._parse_mul()
        while self._check(TokenType.PLUS, TokenType.MINUS):
            tok = self._advance()
            op  = '+' if tok.type == TokenType.PLUS else '-'
            right = self._parse_mul()
            left = BinOp(op=op, left=left, right=right, line=tok.line, col=tok.col)
        return left

    def _parse_mul(self) -> Node:
        left = self._parse_unary()
        while self._check(TokenType.MULTIPLY, TokenType.DIVIDE, TokenType.KW_DIV, TokenType.KW_MOD):
            tok = self._advance()
            op_map = {
                TokenType.MULTIPLY: '*',
                TokenType.DIVIDE:   '/',
                TokenType.KW_DIV:   'DIV',
                TokenType.KW_MOD:   'MOD',
            }
            right = self._parse_unary()
            left = BinOp(op=op_map[tok.type], left=left, right=right, line=tok.line, col=tok.col)
        return left

    def _parse_unary(self) -> Node:
        if self._check(TokenType.MINUS):
            tok = self._advance()
            operand = self._parse_unary()
            return UnaryOp(op='-', operand=operand, line=tok.line, col=tok.col)
        if self._check(TokenType.PLUS):
            self._advance()
            return self._parse_unary()
        return self._parse_power()

    def _parse_power(self) -> Node:
        """Binds tighter than the unary minus: -2^2 is -(2^2)."""
        base = self._parse_primary()
        if self._check(TokenType.POWER):
            tok = self._advance()
            exp = self._parse_unary()
            return BinOp(op='^', left=base, right=exp, line=tok.line, col=tok.col)
        return base

    def _parse_primary(self) -> Node:
        tok = self._peek()

        if self._match(TokenType.INTEGER):
            return IntLiteral(value=tok.value, line=tok.line, col=tok.col)
        if self._match(TokenType.REAL):
            return RealLiteral(value=tok.value, line=tok.line, col=tok.col)
        if self._match(TokenType.STRING):
            return StringLiteral(value=tok.value, line=tok.line, col=tok.col)
        if self._match(TokenType.BOOL_TRUE):
            return BoolLiteral(value=True, line=tok.line, col=tok.col)
        if self._match(TokenType.BOOL_FALSE):
            return BoolLiteral(value=False, line=tok.line, col=tok.col)

        if self._match(TokenType.LPAREN):
            inner = self._parse_expr()
            self._expect(TokenType.RPAREN, ")")
            return inner

        if self._check(TokenType.IDENT):
            name_tok = self._advance()
            name     = name_tok.value
            if self._check(TokenType.LBRACKET):
                self._advance()
                indices = [self._parse_expr()]
                while self._match(TokenType.COMMA):
                    indices.append(self._parse_expr())
                self._expect(TokenType.RBRACKET, "]")
                return ArrayRef(name=name, indices=indices, line=name_tok.line, col=name_tok.col)
            if self._check(TokenType.LPAREN):
                args = self._parse_arg_list()
                return FuncCall(name=name, args=args, line=name_tok.line, col=name_tok.col)
            return VarRef(name=name, line=name_tok.line, col=name_tok.col)

        if tok.type in (TokenType.NEWLINE, TokenType.EOF):
            raise self._error("Η γραμμή δεν είναι ολοκληρωμένη. Κάτι λείπει στο τέλος της")
        raise self._error(f"Το {self._shown(tok)} δεν ταιριάζει εδώ. Χρειάζεται αριθμός, κείμενο ή μεταβλητή")
