// SPDX-License-Identifier: GPL-3.0-only
// Classic layout models for the Test dashboard: vitals on the left, per-wheel TPMS RDC on the right
#ifndef APPS_TEST_CLASSIC_CLASSIC_HPP
#define APPS_TEST_CLASSIC_CLASSIC_HPP
#include "apps/test/data/data.hpp"
#include "platform/sport-page/classic.hpp"
#include "platform/sport-page/units.hpp"

namespace sport_page {
struct Models : ClassicSet<31, 40, 30> {
    enum { accent = 55000, rule = 63533 };
    enum Row { battery_row, coolant_row, oil_row, boost_row, gear_row, rows };
    enum {
        left_names = 0,
        left_values = 5,
        left_units = 10,
        coolant_hot = 15,
        oil_hot = 16,
        tpms_title = 17,
        wheel_names = 18,
        wheel_pressures = 22,
        wheel_temps = 26
    };

    void left_row(unsigned i, const char* name, const char* val, const char* unit_text) {
        word(left_names + i, name);
        word(left_values + i, val);
        word(left_units + i, unit_text);
        at(31 + i) = rule;
    }

    void format_decimal(char* out, unsigned size, int number, bool valid, unsigned digits) {
        if (!valid) {
            snprintf(out, size, "n/a");
            return;
        }
        const unsigned mag = number < 0 ? unsigned(-number) : unsigned(number);
        const unsigned scale = digits == 1 ? 10u : 100u;
        snprintf(out, size, "%s%u.%0*u", number < 0 ? "-" : "", mag / scale, int(digits), mag % scale);
    }

    void temperature_row(unsigned i, unsigned hot_slot, const char* name, const test_dash::Value& c,
                         int red_c, bool fahrenheit) {
        word(left_names + i, name);
        word(left_units + i, fahrenheit ? "\xB0" "F" : "\xB0" "C");
        at(31 + i) = rule;
        if (!c.valid) {
            word(left_values + i, "n/a");
            word(hot_slot, "");
            return;
        }
        const int shown = fahrenheit ? units::fahrenheit(c.number) : c.number;
        const bool high = c.number >= red_c;
        whole(high ? hot_slot : left_values + i, shown, true);
        word(high ? left_values + i : hot_slot, "");
    }

    void select(const test_dash::View& v, const units::Choice& u) {
        char buf[word_size];
        format_decimal(buf, sizeof buf, v.volts_dv.number, v.volts_dv.valid, 1);
        left_row(battery_row, "Battery", buf, "V");
        temperature_row(coolant_row, coolant_hot, "Coolant", v.coolant_c, 117, u.fahrenheit);
        temperature_row(oil_row, oil_hot, "Oil", v.oil_c, 150, u.fahrenheit);
        const int hpa = v.boost_rel_hpa.number;
        const int bias = hpa < 0 ? -500 : 500;
        const int boost_scaled = u.psi ? (hpa * 145 + bias) / 1000 : (hpa + (hpa < 0 ? -5 : 5)) / 10;
        format_decimal(buf, sizeof buf, boost_scaled, v.boost_rel_hpa.valid, u.psi ? 1 : 2);
        left_row(boost_row, "Boost", buf, u.psi ? "psi" : "bar");
        if (v.gear.valid && v.gear.number > 0 && v.gear.number <= 9) {
            snprintf(buf, sizeof buf, "%d", v.gear.number);
        } else {
            snprintf(buf, sizeof buf, "n/a");
        }
        left_row(gear_row, "Gear", buf, "");
        at(40) = accent;
        word(tpms_title, "TPMS RDC");
        static const char* const labels[4] = {"FL", "FR", "RL", "RR"};
        for (unsigned i = 0; i < 4; ++i) {
            at(36 + i) = rule;
            word(wheel_names + i, labels[i]);
            word(wheel_pressures + i, "n/a");
            word(wheel_temps + i, "n/a");
        }
    }
};
}
#endif
