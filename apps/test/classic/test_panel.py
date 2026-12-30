# SPDX-License-Identifier: GPL-3.0-only
# check the Classic Test dashboard XML/images and render full and split previews
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "platform/sport-page/panel"), str(ROOT / "tools/build")]
from classic_check import check, preview

BUILD = ROOT / "build/test"
EMPTY_WORDS = [
    "Battery", "Coolant", "Oil", "Boost", "Gear",
    "n/a", "n/a", "n/a", "n/a", "n/a",
    "V", "\xb0C", "\xb0C", "bar", "",
    "", "",
    "TPMS RDC",
    "FL", "FR", "RL", "RR",
    "n/a", "n/a", "n/a", "n/a",
    "n/a", "n/a", "n/a", "n/a",
]
LIVE_WORDS = [
    "Battery", "Coolant", "Oil", "Boost", "Gear",
    "14.4", "91", "98", "0.85", "n/a",
    "V", "\xb0C", "\xb0C", "bar", "",
    "", "",
    "TPMS RDC",
    "FL", "FR", "RL", "RR",
    "n/a", "n/a", "n/a", "n/a",
    "n/a", "n/a", "n/a", "n/a",
]
HOT_WORDS = [
    "Battery", "Coolant", "Oil", "Boost", "Gear",
    "12.2", "", "", "1.42", "n/a",
    "V", "\xb0C", "\xb0C", "bar", "",
    "119", "152",
    "TPMS RDC",
    "FL", "FR", "RL", "RR",
    "n/a", "n/a", "n/a", "n/a",
    "n/a", "n/a", "n/a", "n/a",
]
MODELS = [63533] * 9 + [55000]


def main():
    page = check(BUILD / "page/payload", "Test", range(55000, 55001), 30)
    for name, words in (("empty", EMPTY_WORDS), ("live", LIVE_WORDS), ("hot", HOT_WORDS)):
        for split, layout in ((False, "full"), (True, "split")):
            preview(*page, MODELS, words, split).save(BUILD / f"{name}-{layout}.png")
    (ROOT / "docs/images/test.png").write_bytes((BUILD / "live-full.png").read_bytes())
    print("Classic Test dashboard verified")


if __name__ == "__main__":
    main()
