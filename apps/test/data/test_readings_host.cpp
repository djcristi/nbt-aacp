// SPDX-License-Identifier: GPL-3.0-only
// host tests for the Test dashboard decoding, plausibility, expiry and Classic model output
#include "apps/test/classic/classic.hpp"
#include "apps/test/data/readings.hpp"
#include <assert.h>
#include <string.h>

using namespace test_dash;

static sport::ChannelScale d70(unsigned did, double mul, double add) {
    sport::ChannelScale s;
    s.ecu = 0x12;
    s.did = did;
    s.bytes = 2;
    s.mul = mul;
    s.div = 1.0;
    s.add = add;
    s.sign = false;
    s.present = true;
    s.listed = true;
    return s;
}

static bool has(const sport_page::Models& m, unsigned i, const char* text) {
    return strcmp(m.texts[i], text) == 0;
}

static void fill_scales(sport::ChannelScale* scales) {
    scales[voltage] = d70(0x428D, 0.00025, 6.0);
    scales[coolant] = d70(0x461B, 0.01, -100.0);
    scales[oil] = d70(0x4517, 0.01, -100.0);
    scales[boost_abs] = d70(0x4841, 0.15259, 0.0);
    scales[ambient] = d70(0x4CF0, 0.030518, 0.0);
}

static void check_empty(const Readings& r) {
    sport_page::Models m;
    m.select(r.view(), units::metric_units());
    for (unsigned i = 0; i < 5; ++i) assert(has(m, sport_page::Models::left_values + i, "n/a"));
    for (unsigned i = 0; i < 4; ++i) {
        assert(has(m, sport_page::Models::wheel_pressures + i, "n/a"));
        assert(has(m, sport_page::Models::wheel_temps + i, "n/a"));
    }
}

static void check_values_and_units(Readings& r, const sport::ChannelScale* scales) {
    assert(r.reply(voltage, scales[voltage], 33600, 1000));
    assert(r.reply(coolant, scales[coolant], 19100, 1000));
    assert(r.reply(oil, scales[oil], 19800, 1000));
    assert(r.reply(boost_abs, scales[boost_abs], 12124, 1000));
    assert(r.reply(ambient, scales[ambient], 32768, 1000));
    r.expire(1500);
    View v = r.view();
    assert(v.volts_dv.valid && v.volts_dv.number == 144);
    assert(v.coolant_c.valid && v.coolant_c.number == 91);
    assert(v.oil_c.valid && v.oil_c.number == 98);
    assert(v.boost_rel_hpa.valid && v.boost_rel_hpa.number == 850);
    assert(!v.gear.valid);
    sport_page::Models m;
    m.select(v, units::metric_units());
    assert(has(m, sport_page::Models::left_values + 0, "14.4"));
    assert(has(m, sport_page::Models::left_values + 1, "91"));
    assert(has(m, sport_page::Models::left_values + 2, "98"));
    assert(has(m, sport_page::Models::left_values + 3, "0.85"));
    assert(has(m, sport_page::Models::left_values + 4, "n/a"));
    units::Choice imp = units::metric_units();
    imp.fahrenheit = true;
    imp.psi = true;
    m.select(v, imp);
    assert(has(m, sport_page::Models::left_values + 1, "196"));
    assert(has(m, sport_page::Models::left_units + 1, "\xB0" "F"));
    assert(has(m, sport_page::Models::left_values + 3, "12.3"));
    assert(has(m, sport_page::Models::left_units + 3, "psi"));
}

static void check_expiry_and_faults(Readings& r, const sport::ChannelScale* scales) {
    r.expire(4000);
    View v = r.view();
    assert(!v.boost_rel_hpa.valid && v.coolant_c.valid && v.volts_dv.valid);
    r.expire(7500);
    v = r.view();
    assert(!v.coolant_c.valid && !v.oil_c.valid && v.volts_dv.valid);
    r.expire(12000);
    assert(!r.view().volts_dv.valid);
    assert(!r.reply(oil, scales[oil], 10000, 13000));
    assert(!r.reply(voltage, scales[voltage], 0xFFFFu, 13000));
    assert(r.reply(coolant, scales[coolant], 21900, 14000));
    assert(r.reply(oil, scales[oil], 25200, 14000));
    r.expire(14100);
    sport_page::Models m;
    m.select(r.view(), units::metric_units());
    assert(has(m, sport_page::Models::left_values + 1, ""));
    assert(has(m, sport_page::Models::coolant_hot, "119"));
    assert(has(m, sport_page::Models::left_values + 2, ""));
    assert(has(m, sport_page::Models::oil_hot, "152"));
}

int main() {
    sport::ChannelScale scales[channels];
    fill_scales(scales);
    Readings r;
    assert(r.asks(1000) == 0x1Fu);
    check_empty(r);
    check_values_and_units(r, scales);
    check_expiry_and_faults(r, scales);
    return 0;
}
