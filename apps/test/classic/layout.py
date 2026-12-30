# SPDX-License-Identifier: GPL-3.0-only
# Classic layout for the Test dashboard: vitals on the left, per-wheel TPMS RDC on the right
from pathlib import Path

from PIL import Image, ImageDraw

from classic_page import LEFT, MIDDLE, RIGHT, ClassicPage

ROWS = 5
ROW_Y = (54, 114, 174, 234, 294)
LEFT_NAME_X, LEFT_VALUE_X, LEFT_UNIT_X = 48, 360, 372
SPLIT_NAME_X, SPLIT_VALUE_X, SPLIT_UNIT_X = 24, 238, 250
RIGHT_TITLE_X, RIGHT_FL_X, RIGHT_P_X, RIGHT_T_X = 560, 560, 790, 960
WHEEL_Y = (114, 174, 234, 294)
SPLIT_WHEEL_Y = (108, 172, 236, 300)


def accent_line():
    image = Image.new("RGBA", (320, 4))
    draw = ImageDraw.Draw(image)
    draw.line((0, 1, 319, 1), (255, 255, 255, 110))
    return image


class Panel(ClassicPage):
    def __init__(self):
        super().__init__(Path(__file__).resolve().parents[1] / "page/template.xml")

    def generate(self, target):
        self.add(55000, [accent_line()])
        for i, y in enumerate(ROW_Y):
            self.rule(31 + i, (LEFT_NAME_X, y + 27), (SPLIT_NAME_X, y + 27))
        for i, y in enumerate(WHEEL_Y):
            self.rule(36 + i, (RIGHT_FL_X, y + 27), None)
        self.place(40, 55000, RIGHT_TITLE_X, 82)
        for i, y in enumerate(ROW_Y):
            self.word(41 + i, (LEFT_NAME_X, y), (SPLIT_NAME_X, y), LEFT, 190)
            self.word(46 + i, (LEFT_VALUE_X, y), (SPLIT_VALUE_X, y), RIGHT, 110)
            self.unit(51 + i, (LEFT_UNIT_X, y), (SPLIT_UNIT_X, y), 76)
        # orange values for overheating coolant and oil
        self.word(56, (LEFT_VALUE_X, ROW_Y[1]), (SPLIT_VALUE_X, ROW_Y[1]), RIGHT, 110, "orange")
        self.word(57, (LEFT_VALUE_X, ROW_Y[2]), (SPLIT_VALUE_X, ROW_Y[2]), RIGHT, 110, "orange")
        self.word(58, (RIGHT_TITLE_X, 54), (390, 54), LEFT, 220, "grey")
        for i, (y, sy) in enumerate(zip(WHEEL_Y, SPLIT_WHEEL_Y)):
            self.word(59 + i, (RIGHT_FL_X, y), (390, sy), LEFT, 72, "grey")
            self.word(63 + i, (RIGHT_P_X, y), (538, sy), RIGHT, 120)
            self.word(67 + i, (RIGHT_T_X, y), (648, sy), RIGHT, 110)
        return self.save(target)
