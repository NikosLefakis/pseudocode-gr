# -*- coding: utf-8 -*-
"""
Lexer for ΓΛΩΣΣΑ — the Greek pseudocode language used in Greek high-school
Panhellenic exams (ΑΕΠΠ textbook).
"""

import re
from enum import Enum, auto
from dataclasses import dataclass
from typing import List, Optional

from .words import plain_upper


class TokenType(Enum):
    # ── Literals ──────────────────────────────────────────────────────────
    INTEGER     = auto()
    REAL        = auto()
    STRING      = auto()
    BOOL_TRUE   = auto()   # ΑΛΗΘΗΣ
    BOOL_FALSE  = auto()   # ΨΕΥΔΗΣ

    # ── Identifiers ───────────────────────────────────────────────────────
    IDENT       = auto()

    # ── Program structure ─────────────────────────────────────────────────
    KW_PROGRAM      = auto()   # ΠΡΟΓΡΑΜΜΑ
    KW_BEGIN        = auto()   # ΑΡΧΗ
    KW_END_PROGRAM  = auto()   # ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ

    # ── Declaration sections ──────────────────────────────────────────────
    KW_VARIABLES    = auto()   # ΜΕΤΑΒΛΗΤΕΣ
    KW_CONSTANTS    = auto()   # ΣΤΑΘΕΡΕΣ
    KW_ARRAYS       = auto()   # ΠΙΝΑΚΕΣ

    # ── Types ─────────────────────────────────────────────────────────────
    KW_TYPE_INT     = auto()   # ΑΚΕΡΑΙΕΣ  (also ΑΚΕΡΑΙΑ, ΑΚΕΡΑΙΟΣ)
    KW_TYPE_REAL    = auto()   # ΠΡΑΓΜΑΤΙΚΕΣ (also ΠΡΑΓΜΑΤΙΚΗ, ΠΡΑΓΜΑΤΙΚΟΣ)
    KW_TYPE_CHAR    = auto()   # ΧΑΡΑΚΤΗΡΕΣ (also ΧΑΡΑΚΤΗΡΑΣ)
    KW_TYPE_BOOL    = auto()   # ΛΟΓΙΚΕΣ (also ΛΟΓΙΚΗ, ΛΟΓΙΚΟΣ)

    # ── I/O ───────────────────────────────────────────────────────────────
    KW_READ     = auto()   # ΔΙΑΒΑΣΕ
    KW_WRITE    = auto()   # ΓΡΑΨΕ

    # ── Assignment ────────────────────────────────────────────────────────
    ASSIGN      = auto()   # ←  or  <-

    # ── Arithmetic ────────────────────────────────────────────────────────
    PLUS        = auto()
    MINUS       = auto()
    MULTIPLY    = auto()
    DIVIDE      = auto()
    POWER       = auto()
    KW_DIV      = auto()   # DIV  (integer division)
    KW_MOD      = auto()   # MOD  (modulo)

    # ── Comparison ────────────────────────────────────────────────────────
    EQ          = auto()   # =
    NEQ         = auto()   # <>
    LT          = auto()   # <
    GT          = auto()   # >
    LTE         = auto()   # <=
    GTE         = auto()   # >=

    # ── Logical ───────────────────────────────────────────────────────────
    KW_AND      = auto()   # ΚΑΙ
    KW_OR       = auto()   # Η
    KW_NOT      = auto()   # ΟΧΙ

    # ── Conditional ───────────────────────────────────────────────────────
    KW_IF       = auto()   # ΑΝ
    KW_THEN     = auto()   # ΤΟΤΕ
    KW_ELSE     = auto()   # ΑΛΛΙΩΣ
    KW_END_IF   = auto()   # ΤΕΛΟΣ_ΑΝ

    # ── For loop ──────────────────────────────────────────────────────────
    KW_FOR      = auto()   # ΓΙΑ
    KW_FROM     = auto()   # ΑΠΟ
    KW_TO       = auto()   # ΜΕΧΡΙ
    KW_STEP     = auto()   # ΜΕ_ΒΗΜΑ
    KW_END_LOOP = auto()   # ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ

    # ── While loop ────────────────────────────────────────────────────────
    KW_WHILE    = auto()   # ΟΣΟ
    KW_DO       = auto()   # ΕΠΑΝΑΛΑΒΕ

    # ── Repeat-Until loop ─────────────────────────────────────────────────
    KW_REPEAT   = auto()   # ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ
    KW_UNTIL    = auto()   # ΜΕΧΡΙΣ_ΟΤΟΥ

    # ── Functions & Procedures ────────────────────────────────────────────
    KW_FUNCTION      = auto()   # ΣΥΝΑΡΤΗΣΗ
    KW_END_FUNCTION  = auto()   # ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ
    KW_PROCEDURE     = auto()   # ΔΙΑΔΙΚΑΣΙΑ
    KW_END_PROCEDURE = auto()   # ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ
    KW_CALL          = auto()   # ΚΑΛΕΣΕ
    KW_RETURN        = auto()   # ΕΠΙΣΤΡΕΦΕ

    # ── Select/Case ───────────────────────────────────────────────────────
    KW_ELSEIF       = auto()   # ΑΛΛΙΩΣ_ΑΝ
    KW_SELECT       = auto()   # ΕΠΙΛΕΞΕ
    KW_CASE         = auto()   # ΠΕΡΙΠΤΩΣΗ
    KW_END_SELECT   = auto()   # ΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ

    # ── Step (two-word form) ──────────────────────────────────────────────
    KW_ME           = auto()   # ΜΕ  (first word of ΜΕ ΒΗΜΑ)
    KW_STEP_WORD    = auto()   # ΒΗΜΑ (second word of ΜΕ ΒΗΜΑ)

    # ── Write without newline ─────────────────────────────────────────────
    KW_WRITE_NOLINE = auto()   # ΓΡΑΨΕ_

    # ── Punctuation ───────────────────────────────────────────────────────
    LPAREN      = auto()
    RPAREN      = auto()
    LBRACKET    = auto()
    RBRACKET    = auto()
    COMMA       = auto()
    COLON       = auto()
    AMPERSAND   = auto()   # & (string concat)
    DOTDOT      = auto()   # ..  (range in ΠΕΡΙΠΤΩΣΗ)

    # ── Special ───────────────────────────────────────────────────────────
    NEWLINE     = auto()
    EOF         = auto()


# Maps Greek (and Latin) keyword strings → TokenType
KEYWORDS: dict[str, TokenType] = {
    # Program structure
    "ΠΡΟΓΡΑΜΜΑ":            TokenType.KW_PROGRAM,
    "ΑΡΧΗ":                 TokenType.KW_BEGIN,
    "ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ":  TokenType.KW_END_PROGRAM,

    # Sections
    "ΜΕΤΑΒΛΗΤΕΣ":           TokenType.KW_VARIABLES,
    "ΣΤΑΘΕΡΕΣ":             TokenType.KW_CONSTANTS,
    "ΠΙΝΑΚΕΣ":              TokenType.KW_ARRAYS,

    # Types (multiple grammatical forms accepted)
    "ΑΚΕΡΑΙΕΣ":             TokenType.KW_TYPE_INT,
    "ΑΚΕΡΑΙΑ":              TokenType.KW_TYPE_INT,
    "ΑΚΕΡΑΙΟΣ":             TokenType.KW_TYPE_INT,
    "ΠΡΑΓΜΑΤΙΚΕΣ":          TokenType.KW_TYPE_REAL,
    "ΠΡΑΓΜΑΤΙΚΗ":           TokenType.KW_TYPE_REAL,
    "ΠΡΑΓΜΑΤΙΚΟΣ":          TokenType.KW_TYPE_REAL,
    "ΧΑΡΑΚΤΗΡΕΣ":           TokenType.KW_TYPE_CHAR,
    "ΧΑΡΑΚΤΗΡΑΣ":           TokenType.KW_TYPE_CHAR,
    "ΛΟΓΙΚΕΣ":              TokenType.KW_TYPE_BOOL,
    "ΛΟΓΙΚΗ":               TokenType.KW_TYPE_BOOL,
    "ΛΟΓΙΚΟΣ":              TokenType.KW_TYPE_BOOL,

    # Boolean literals
    "ΑΛΗΘΗΣ":               TokenType.BOOL_TRUE,
    "ΨΕΥΔΗΣ":               TokenType.BOOL_FALSE,

    # I/O
    "ΔΙΑΒΑΣΕ":              TokenType.KW_READ,
    "ΓΡΑΨΕ":                TokenType.KW_WRITE,
    "ΓΡΑΨΕ_":               TokenType.KW_WRITE_NOLINE,

    # Arithmetic operators (keywords)
    "DIV":                  TokenType.KW_DIV,
    "MOD":                  TokenType.KW_MOD,

    # Logical
    "ΚΑΙ":                  TokenType.KW_AND,
    "Η":                    TokenType.KW_OR,
    "Ή":                    TokenType.KW_OR,
    "ΟΧΙ":                  TokenType.KW_NOT,

    # Conditional
    "ΑΝ":                   TokenType.KW_IF,
    "ΤΟΤΕ":                 TokenType.KW_THEN,
    "ΑΛΛΙΩΣ":               TokenType.KW_ELSE,
    "ΑΛΛΙΩΣ_ΑΝ":            TokenType.KW_ELSEIF,
    "ΤΕΛΟΣ_ΑΝ":             TokenType.KW_END_IF,

    # Select/Case
    "ΕΠΙΛΕΞΕ":              TokenType.KW_SELECT,
    "ΠΕΡΙΠΤΩΣΗ":            TokenType.KW_CASE,
    "ΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ":      TokenType.KW_END_SELECT,

    # For loop
    "ΓΙΑ":                  TokenType.KW_FOR,
    "ΑΠΟ":                  TokenType.KW_FROM,
    "ΜΕΧΡΙ":                TokenType.KW_TO,
    "ΜΕ_ΒΗΜΑ":              TokenType.KW_STEP,
    "ΜΕ":                   TokenType.KW_ME,
    "ΒΗΜΑ":                 TokenType.KW_STEP_WORD,
    "ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ":    TokenType.KW_END_LOOP,

    # While
    "ΟΣΟ":                  TokenType.KW_WHILE,
    "ΕΠΑΝΑΛΑΒΕ":            TokenType.KW_DO,

    # Repeat-Until
    "ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ":     TokenType.KW_REPEAT,
    "ΜΕΧΡΙΣ_ΟΤΟΥ":          TokenType.KW_UNTIL,

    # Functions / Procedures
    "ΣΥΝΑΡΤΗΣΗ":            TokenType.KW_FUNCTION,
    "ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ":    TokenType.KW_END_FUNCTION,
    "ΔΙΑΔΙΚΑΣΙΑ":           TokenType.KW_PROCEDURE,
    "ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ":   TokenType.KW_END_PROCEDURE,
    "ΚΑΛΕΣΕ":               TokenType.KW_CALL,
    "ΕΠΙΣΤΡΕΦΕ":            TokenType.KW_RETURN,
}


_TYPES       = (TokenType.KW_TYPE_INT, TokenType.KW_TYPE_REAL, TokenType.KW_TYPE_CHAR, TokenType.KW_TYPE_BOOL)
_SUBPROGRAMS = (TokenType.KW_FUNCTION, TokenType.KW_PROCEDURE)

UNCLOSED_TEXT = "Το κείμενο δεν κλείνει. Βάλε απόστροφο ' και στο τέλος του"

_TEXT_HINT = "Τα κείμενα γράφονται με απόστροφο, π.χ. 'γεια'"
SYMBOL_HINTS = {
    **dict.fromkeys('²³', "Η δύναμη γράφεται με ^, π.χ. χ^2"),
    **dict.fromkeys('‘’“”«»`´', _TEXT_HINT),
    **dict.fromkeys('–—−', "Για αφαίρεση γράψε -"),
    **dict.fromkeys('×·', "Για πολλαπλασιασμό γράψε *"),
    **dict.fromkeys('{}', "Οι πίνακες γράφονται με [ ], π.χ. Π[1]"),
    '÷': "Για διαίρεση γράψε /",
    '%': "Για το υπόλοιπο της διαίρεσης γράψε MOD",
    ';': "Οι εντολές δεν τελειώνουν με ερωτηματικό",
}

MAX_NUMBER_DIGITS = 300   # χωρά σε πραγματικό αριθμό (έως ~1e308)


@dataclass
class Token:
    type: TokenType
    value: object          # raw Python value (int, float, str, bool, or the lexeme)
    line: int
    col: int

    def __repr__(self):
        return f"Token({self.type.name}, {self.value!r}, L{self.line}:C{self.col})"


class LexerError(Exception):
    def __init__(self, message: str, line: int, col: int):
        super().__init__(message)
        self.line = line
        self.col = col
        self.greek_message = message


class Lexer:
    """
    Tokenises ΓΛΩΣΣΑ source code.

    Supports:
    • Greek Unicode identifiers and keywords
    • ← (U+2190) or <- for assignment
    • String literals with single quotes  'hello'
    • Comments starting with !
    • Multi-word keywords: ΤΕΛΟΣ_ΑΝ, ΜΕ_ΒΗΜΑ, ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ, etc.
    """

    # Regex for Greek + Latin identifier characters
    # Includes accented lowercase Greek (ά-ώ = U+03AC–U+03CE) which α-ω misses
    _IDENT_START = re.compile(r'[A-Za-zΑ-Ωα-ωΆ-Ώά-ώ_]', re.UNICODE)
    _IDENT_CONT  = re.compile(r'[A-Za-zΑ-Ωα-ωΆ-Ώά-ώ0-9_]', re.UNICODE)

    def __init__(self, source: str):
        self.source  = source
        self.pos     = 0
        self.line    = 1
        self.col     = 1
        self.tokens: List[Token] = []
        self._accented: dict[int, str] = {}   # θέση token → λέξη-κλειδί όπως γράφτηκε, με τόνο

    # ── helpers ───────────────────────────────────────────────────────────
    def _peek(self, offset: int = 0) -> str:
        idx = self.pos + offset
        return self.source[idx] if idx < len(self.source) else '\0'

    def _advance(self) -> str:
        ch = self.source[self.pos]
        self.pos += 1
        if ch == '\n':
            self.line += 1
            self.col   = 1
        else:
            self.col += 1
        return ch

    def _add(self, ttype: TokenType, value=None, line=None, col=None):
        self.tokens.append(Token(ttype, value, line or self.line, col or self.col))

    def _error(self, msg: str) -> LexerError:
        return LexerError(msg, self.line, self.col)

    @staticmethod
    def _is_digit(ch: str) -> bool:
        return '0' <= ch <= '9'   # το isdigit() δέχεται και το ², που δεν γίνεται αριθμός

    def _is_foreign_not_equal(self) -> bool:
        """Ένα != μέσα σε συνθήκη. Το ! αρχίζει σχόλιο, άρα το υπόλοιπο θα χανόταν σιωπηλά."""
        if self._peek(1) != '=' or self._peek(2) == '=':
            return False
        for token in reversed(self.tokens):
            if token.type in (TokenType.NEWLINE, TokenType.KW_THEN, TokenType.KW_DO):
                return False
            if token.type in (TokenType.KW_IF, TokenType.KW_ELSEIF, TokenType.KW_WHILE):
                return True
        return False

    # ── main tokeniser ────────────────────────────────────────────────────
    def tokenize(self) -> List[Token]:
        while self.pos < len(self.source):
            start_line = self.line
            start_col  = self.col
            ch = self._peek()

            # Skip spaces and tabs
            if ch in (' ', '\t', '\r'):
                self._advance()
                continue

            # Newline — significant as statement separator
            if ch == '\n':
                self._advance()
                # Avoid consecutive newlines cluttering the token stream
                if not self.tokens or self.tokens[-1].type != TokenType.NEWLINE:
                    self._add(TokenType.NEWLINE, '\n', start_line, start_col)
                continue

            # Comments: ! until end of line
            if ch == '!':
                if self._is_foreign_not_equal():
                    raise self._error("Το «διάφορο» γράφεται <> και όχι !=")
                while self.pos < len(self.source) and self._peek() != '\n':
                    self._advance()
                continue

            # String literal: 'text'
            if ch == "'":
                self._advance()
                buf = []
                while self.pos < len(self.source) and self._peek() != "'":
                    if self._peek() == '\n':
                        raise self._error(UNCLOSED_TEXT)
                    buf.append(self._advance())
                if self.pos >= len(self.source):
                    raise self._error(UNCLOSED_TEXT)
                self._advance()  # consume closing '
                self._add(TokenType.STRING, ''.join(buf), start_line, start_col)
                continue

            # String literal: "text"
            if ch == '"':
                self._advance()
                buf = []
                while self.pos < len(self.source) and self._peek() != '"':
                    if self._peek() == '\n':
                        raise self._error(UNCLOSED_TEXT)
                    buf.append(self._advance())
                if self.pos >= len(self.source):
                    raise self._error(UNCLOSED_TEXT)
                self._advance()
                self._add(TokenType.STRING, ''.join(buf), start_line, start_col)
                continue

            # Numbers
            if self._is_digit(ch):
                self._read_number(start_line, start_col)
                continue

            # ← (U+2190) assignment
            if ch == '←':
                self._advance()
                self._add(TokenType.ASSIGN, '←', start_line, start_col)
                continue

            # < could be <, <=, <>, <-
            if ch == '<':
                self._advance()
                nxt = self._peek()
                if nxt == '=':
                    self._advance()
                    self._add(TokenType.LTE, '<=', start_line, start_col)
                elif nxt == '>':
                    self._advance()
                    self._add(TokenType.NEQ, '<>', start_line, start_col)
                elif nxt == '-':
                    self._advance()
                    self._add(TokenType.ASSIGN, '<-', start_line, start_col)
                else:
                    self._add(TokenType.LT, '<', start_line, start_col)
                continue

            # >  or  >=
            if ch == '>':
                self._advance()
                if self._peek() == '=':
                    self._advance()
                    self._add(TokenType.GTE, '>=', start_line, start_col)
                else:
                    self._add(TokenType.GT, '>', start_line, start_col)
                continue

            # .. range operator (used in ΠΕΡΙΠΤΩΣΗ)
            if ch == '.':
                self._advance()
                if self._peek() == '.':
                    self._advance()
                    self._add(TokenType.DOTDOT, '..', start_line, start_col)
                else:
                    raise self._error("Μια τελεία εδώ δεν ταιριάζει. Γράφεται μόνο μέσα σε δεκαδικό αριθμό, π.χ. 1.5")
                continue

            # Στη ΓΛΩΣΣΑ το & στην αρχή μιας γραμμής συνεχίζει την προηγούμενη εντολή
            if ch == '&' and self.tokens and self.tokens[-1].type == TokenType.NEWLINE:
                self._advance()
                self.tokens.pop()
                continue

            # Single-char symbols
            SIMPLE = {
                '≤': TokenType.LTE,
                '≥': TokenType.GTE,
                '≠': TokenType.NEQ,
                '=': TokenType.EQ,
                '+': TokenType.PLUS,
                '-': TokenType.MINUS,
                '*': TokenType.MULTIPLY,
                '/': TokenType.DIVIDE,
                '^': TokenType.POWER,
                '(': TokenType.LPAREN,
                ')': TokenType.RPAREN,
                '[': TokenType.LBRACKET,
                ']': TokenType.RBRACKET,
                ',': TokenType.COMMA,
                ':': TokenType.COLON,
                '&': TokenType.AMPERSAND,
            }
            if ch in SIMPLE:
                self._advance()
                self._add(SIMPLE[ch], ch, start_line, start_col)
                continue

            # Identifiers and keywords
            if self._IDENT_START.match(ch):
                self._read_ident(start_line, start_col)
                continue

            hint = f". {SYMBOL_HINTS[ch]}" if ch in SYMBOL_HINTS else ''
            raise self._error(f"Το σύμβολο {ch} δεν υπάρχει στη ΓΛΩΣΣΑ{hint}")

        self._add(TokenType.EOF, None)
        self._keep_declared_names()
        return self.tokens

    def _keep_declared_names(self):
        """Το «από» είναι εντολή, εκτός αν το πρόγραμμα το δηλώνει ως όνομα, π.χ. ΧΑΡΑΚΤΗΡΕΣ: από, προς."""
        if not self._accented:
            return
        declared = set()
        in_declaration = False
        for i, token in enumerate(self.tokens):
            before = self.tokens[i - 1].type if i else TokenType.NEWLINE
            if token.type == TokenType.NEWLINE:
                in_declaration = False
            elif token.type == TokenType.COLON and before in _TYPES:
                in_declaration = True
            elif i in self._accented:
                is_constant = before == TokenType.NEWLINE and self.tokens[i + 1].type == TokenType.EQ
                if in_declaration or is_constant or before in _SUBPROGRAMS:
                    declared.add(self._accented[i].upper())
                elif before == TokenType.KW_PROGRAM:
                    self._make_name(i)   # το όνομα του προγράμματος δεν ξαναγράφεται πουθενά
        for i, word in self._accented.items():
            if word.upper() in declared:
                self._make_name(i)

    def _make_name(self, index: int):
        self.tokens[index].type = TokenType.IDENT
        self.tokens[index].value = self._accented[index]

    def _read_number(self, start_line: int, start_col: int):
        buf = []
        too_long = LexerError(f"Ο αριθμός έχει πάρα πολλά ψηφία (το όριο είναι {MAX_NUMBER_DIGITS})", start_line, start_col)
        while self._is_digit(self._peek()):
            buf.append(self._advance())
        if self._peek() == '.' and self._is_digit(self._peek(1)):
            buf.append(self._advance())  # .
            while self._is_digit(self._peek()):
                buf.append(self._advance())
            if len(buf) > MAX_NUMBER_DIGITS:
                raise too_long
            self._add(TokenType.REAL, float(''.join(buf)), start_line, start_col)
        else:
            if len(buf) > MAX_NUMBER_DIGITS:
                raise too_long
            self._add(TokenType.INTEGER, int(''.join(buf)), start_line, start_col)

        self._reject_glued_name(''.join(buf), start_line, start_col)

    def _reject_glued_name(self, number: str, line: int, col: int):
        """3α: ούτε όνομα ούτε γινόμενο. Το 3DIV2 όμως διαβάζεται κανονικά."""
        end = self.pos
        while end < len(self.source) and self._IDENT_CONT.match(self.source[end]):
            end += 1
        word = self.source[self.pos:end]
        if word and plain_upper(word).rstrip('0123456789') not in KEYWORDS:
            raise LexerError(f"Το '{number}{word}' δεν είναι σωστό. Ένα όνομα δεν αρχίζει με αριθμό. "
                             f"Για πολλαπλασιασμό γράψε {number}*{word}", line, col)

    def _read_ident(self, start_line: int, start_col: int):
        buf = []
        while self.pos < len(self.source) and self._IDENT_CONT.match(self._peek()):
            buf.append(self._advance())
        word = ''.join(buf)
        keyword = plain_upper(word)

        # Οι λέξεις-κλειδιά γράφονται με πεζά ή κεφαλαία, με ή χωρίς τόνους
        if keyword in KEYWORDS:
            ttype = KEYWORDS[keyword]
            if word.upper() not in KEYWORDS:
                self._accented[len(self.tokens)] = word
            if ttype == TokenType.BOOL_TRUE:
                self._add(ttype, True, start_line, start_col)
            elif ttype == TokenType.BOOL_FALSE:
                self._add(ttype, False, start_line, start_col)
            else:
                self._add(ttype, keyword, start_line, start_col)
        else:
            self._add(TokenType.IDENT, word, start_line, start_col)
