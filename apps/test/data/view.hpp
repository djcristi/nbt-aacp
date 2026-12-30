// SPDX-License-Identifier: GPL-3.0-only
// live state for the Test dashboard: battery, coolant, oil, relative boost, gear and TPMS RDC
#ifndef APPS_TEST_DATA_VIEW_HPP
#define APPS_TEST_DATA_VIEW_HPP
#include <stdint.h>

namespace test_dash {

struct Value {
    int number;
    bool valid;
};

struct Wheel {
    Value pressure_kpa;
    Value temp_c;
};

struct View {
    Value volts_dv;
    Value coolant_c;
    Value oil_c;
    Value boost_rel_hpa;
    Value gear;
    Wheel wheels[4];

    View() : volts_dv(), coolant_c(), oil_c(), boost_rel_hpa(), gear(), wheels() {}
};

}
#endif
