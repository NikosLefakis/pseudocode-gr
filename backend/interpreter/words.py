# -*- coding: utf-8 -*-
"""Σύγκριση ελληνικών λέξεων: αλφαβητική σειρά και προτάσεις για λέξεις που γράφτηκαν λάθος."""

import difflib
import unicodedata
from typing import Container, Iterable, Optional, Tuple

# Λατινικά κεφαλαία που δεν ξεχωρίζουν με το μάτι από τα ελληνικά
_LOOKALIKES = str.maketrans("ABEZHIKMNOPTYX", "ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ")
_MIN_GUESS_LENGTH = 4      # σε πιο μικρές λέξεις σχεδόν όλα μοιάζουν μεταξύ τους
_MIN_SIMILARITY   = 0.75


def without_accents(text: str) -> str:
    if text.isascii():
        return text
    return ''.join(ch for ch in unicodedata.normalize('NFD', text) if not unicodedata.combining(ch))


def plain_upper(text: str) -> str:
    """Κεφαλαία χωρίς τόνους: το «γράψε», το «γραψε» και το «ΓΡΑΨΕ» είναι η ίδια εντολή."""
    return without_accents(text).upper()


def function_key(name: str, own: Container[str], builtins: Container[str]) -> str:
    """Το «μήκος(κ)» είναι η έτοιμη ΜΗΚΟΣ, εκτός αν ο μαθητής έγραψε δική του συνάρτηση «Μήκος»."""
    upper, plain = name.upper(), plain_upper(name)
    return plain if upper not in own and plain in builtins else upper


def alphabetical_key(text: str) -> Tuple[str, str]:
    """Το 'Έ' έχει στη Unicode μικρότερο κωδικό από το 'Α', άρα το «Έλλη» θα έβγαινε
    πριν από το «Άννα» και το «Βάσω». Ο τόνος μετρά μόνο όταν όλα τα άλλα είναι ίδια."""
    return without_accents(text), text


def same_look(a: str, b: str) -> bool:
    """Ίδιες λέξεις αν αγνοηθούν οι τόνοι και τα αγγλικά γράμματα που μοιάζουν με ελληνικά."""
    return _look(a) == _look(b)


def closest_keyword(word: str, keywords: Iterable[str]) -> Optional[str]:
    keywords = list(keywords)
    if _look(word) in keywords:
        return _look(word)
    if len(word) < _MIN_GUESS_LENGTH:
        return None
    found = difflib.get_close_matches(_look(word), keywords, n=1, cutoff=_MIN_SIMILARITY)
    return found[0] if found else None


def did_you_mean(word: str, keyword: str) -> str:
    # Με αγγλικό A ή O οι δύο λέξεις φαίνονται ίδιες, άρα το «μήπως εννοείς» δεν θα βοηθούσε
    if without_accents(word).upper() != keyword and _look(word) == keyword:
        return f"Η λέξη '{word}' έχει αγγλικά γράμματα. Γράψε την με ελληνικά: {keyword}"
    return f"Δεν υπάρχει εντολή '{word}'. Μήπως εννοείς {keyword};"


def twin_hint(name: str, twin: str) -> str:
    accent_only = without_accents(name).upper() == without_accents(twin).upper()
    difference = "έχει άλλον τόνο" if accent_only else "το ένα έχει αγγλικά γράμματα και το άλλο ελληνικά"
    return f"Υπάρχει μία που μοιάζει, η '{twin}', αλλά {difference}"


def _look(word: str) -> str:
    return without_accents(word).upper().translate(_LOOKALIKES)
