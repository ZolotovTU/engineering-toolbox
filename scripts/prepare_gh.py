"""Copy gh.exe to a space-free path for the harness shell."""

from __future__ import annotations

import shutil
from pathlib import Path

source = Path(r"C:\Program Files\GitHub CLI\gh.exe")
target = Path(r"C:\Users\ZolotovT\AppData\Local\Temp\opencode\gh.exe")
target.parent.mkdir(parents=True, exist_ok=True)
shutil.copyfile(source, target)
print(target)
