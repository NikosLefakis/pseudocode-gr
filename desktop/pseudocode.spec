# Πακέτο PyInstaller για το σύστημα όπου τρέχει: uv run pyinstaller pseudocode.spec --noconfirm
import sys

NAME, VERSION = "Pseudocode", "1.0.1"
ICON = "assets/icon.png"   # το μετατρέπει το Pillow σε .icns ή .ico

analysis = Analysis(
    ["app.py"], pathex=["../backend"],
    datas=[("renderer", "renderer"), ("../LICENSE", ".")],
    excludes=["tkinter", "pytest", "PIL", "numpy", "uvloop", "watchfiles"],
)
program = EXE(PYZ(analysis.pure), analysis.scripts, exclude_binaries=True, name=NAME, icon=ICON, console=False)
folder = COLLECT(program, analysis.binaries, analysis.datas, name=NAME)

if sys.platform == "darwin":
    BUNDLE(folder, name=f"{NAME}.app", icon=ICON, bundle_identifier="gr.pseudocode.desktop", version=VERSION,
           info_plist={"CFBundleDevelopmentRegion": "el", "NSHighResolutionCapable": True,
                       "LSApplicationCategoryType": "public.app-category.education"})
