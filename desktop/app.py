"""Το παράθυρο της εφαρμογής."""
import os
import sys
from pathlib import Path

import webview

NAME = "Pseudocode"
BACKGROUND = "#0f172a"   # το σκούρο φόντο του IDE, ώστε να μην αναβοσβήνει λευκό στο άνοιγμα
BUNDLE = Path(getattr(sys, "_MEIPASS", Path(__file__).parent))   # μέσα στο πακέτο, ή ο φάκελος desktop/

if not hasattr(sys, "_MEIPASS"):
    sys.path.insert(0, str(BUNDLE.parent / "backend"))

GREEK = {
    "global.quitConfirmation": "Να κλείσει η εφαρμογή;", "global.ok": "Εντάξει", "global.quit": "Έξοδος",
    "global.cancel": "Άκυρο", "global.saveFile": "Αποθήκευση",
    "cocoa.menu.about": "Σχετικά με το", "cocoa.menu.services": "Υπηρεσίες", "cocoa.menu.view": "Προβολή",
    "cocoa.menu.edit": "Επεξεργασία", "cocoa.menu.hide": "Απόκρυψη του", "cocoa.menu.hideOthers": "Απόκρυψη των άλλων",
    "cocoa.menu.showAll": "Εμφάνιση όλων", "cocoa.menu.quit": "Τερματισμός του", "cocoa.menu.fullscreen": "Πλήρης οθόνη",
    "cocoa.menu.cut": "Αποκοπή", "cocoa.menu.copy": "Αντιγραφή", "cocoa.menu.paste": "Επικόλληση",
    "cocoa.menu.selectAll": "Επιλογή όλων",
}
ALREADY_OPEN = """<body style="font:17px system-ui;background:#0f172a;color:#dbeafe;padding:32px">
<h1 style="font-size:22px">Η εφαρμογή είναι ήδη ανοιχτή</h1>
<p>Αν δεν βλέπεις άλλο παράθυρό της, κάνε επανεκκίνηση του υπολογιστή και άνοιξέ την ξανά.</p>"""


def storage_folder() -> str | None:
    """Πού μένουν τα προφίλ και ο κώδικας. Στο macOS το ορίζει το σύστημα."""
    if sys.platform == "darwin":
        return None
    base = os.environ.get("APPDATA") if sys.platform == "win32" else os.environ.get("XDG_DATA_HOME")
    return str(Path(base or Path.home() / ".local" / "share") / NAME)


def open_window():
    from server import ORIGIN, reserve_port, serve
    try:
        listener = reserve_port()
    except OSError:
        return webview.create_window(NAME, html=ALREADY_OPEN, width=520, height=260)
    serve(BUNDLE / "renderer", listener)
    return webview.create_window(NAME, ORIGIN, width=1360, height=860, min_size=(380, 520),
                                 background_color=BACKGROUND, text_select=True, zoomable=True)


def main():
    webview.settings["ALLOW_DOWNLOADS"] = True   # κατέβασμα προγραμμάτων και αντιγράφων προφίλ
    open_window()
    webview.start(gui="qt" if sys.platform == "linux" else None, private_mode=False, storage_path=storage_folder(),
                  localization=GREEK)
    # Ένα πρόγραμμα που τρέχει ακόμα έχει δικό του thread και θα κρατούσε την εφαρμογή ανοιχτή στο παρασκήνιο
    os._exit(0)


if __name__ == "__main__":
    main()
