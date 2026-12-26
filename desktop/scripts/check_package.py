"""Ελέγχει ότι το πακέτο που μόλις άνοιξε σερβίρει τη σελίδα και τρέχει ένα πρόγραμμα."""
import json
import time
import urllib.request

ADDRESS = "http://127.0.0.1:27813"
START_TIMEOUT = 60
WINDOW_DELAY  = 12   # να προλάβει να ζωγραφιστεί το παράθυρο πριν από το στιγμιότυπο
CODE = "ΠΡΟΓΡΑΜΜΑ Έλεγχος\nΑΡΧΗ\n  ΓΡΑΨΕ 'Γεια', 0.1 + 0.2\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ"


def page() -> str:
    deadline = time.monotonic() + START_TIMEOUT
    while True:
        try:
            return urllib.request.urlopen(ADDRESS, timeout=5).read().decode()
        except OSError:
            if time.monotonic() > deadline:
                raise
            time.sleep(0.5)


assert '<div id="root">' in page()
request = urllib.request.Request(f"{ADDRESS}/api/execute", json.dumps({"code": CODE}).encode(), {"Content-Type": "application/json"})
result = json.load(urllib.request.urlopen(request, timeout=20))
assert result["output"] == "Γεια 0.3\n", result
time.sleep(WINDOW_DELAY)
print("ok")
