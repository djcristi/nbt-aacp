// SPDX-License-Identifier: GPL-3.0-only
// the Test dashboard screen: validated D70BX7A0 readings with n/a for unconfirmed gear and TPMS RDC
#ifndef APPS_TEST_PAGE_TEST_PAGE_HPP
#define APPS_TEST_PAGE_TEST_PAGE_HPP
#include "apps/test/classic/classic.hpp"
#include "apps/test/data/data.hpp"
#include "apps/test/home.h"
#include "platform/sport-page/sport-page.hpp"
#include "platform/sport-page/styled_screen.hpp"

namespace sport_page {
class TestPage : public StyledScreen<Models> {
public:
    enum { log_ms = 30000 };

    TestPage() : loaded_(false), units_(units::metric_units()), seen_(0), logged_ms_(0) {}

    unsigned readings() const { return 0; }
    void units(const units::Choice& choice) { units_ = choice; }

    void enter() {
        readings_.reset();
        seen_ = 0;
        logged_ms_ = 0;
        loaded_ = sport::readChannels(TEST_CHANNELS, scales_, test_dash::channels);
        absent();
    }

    void useChannels(const sport::ChannelScale* scales) {
        for (unsigned i = 0; i < test_dash::channels; ++i) scales_[i] = scales[i];
        loaded_ = true;
        absent();
    }

    unsigned wantedDids(uint64_t now) const { return loaded_ ? readings_.asks(now) : 0; }

    void didRefused(unsigned i) {
        if (i >= test_dash::channels) return;
        readings_.refuse(i);
        char line[32];
        snprintf(line, sizeof line, "DID %04X refused", scales_[i].did);
        note(line);
    }

    void didReply(unsigned i, unsigned raw, uint64_t ms) {
        if (!loaded_ || i >= test_dash::channels) return;
        const bool good = readings_.reply(i, scales_[i], raw, ms);
        if (!good || !(seen_ & (1u << i))) {
            char line[64];
            snprintf(line, sizeof line, "DID %04X raw=%u%s", scales_[i].did, raw, good ? "" : " rejected");
            note(line);
        }
        seen_ |= 1u << i;
        if (i == test_dash::boost_abs) record(ms);
    }

    void expire(uint64_t now) { readings_.expire(now); }
    void select(const SportData&, unsigned* ids) { render(readings_.view(), ids); }
    void blank(unsigned* ids) { render(test_dash::View(), ids); }
    test_dash::View view() const { return readings_.view(); }

private:
    void absent() {
        bool any = false;
        for (unsigned i = 0; loaded_ && i < test_dash::channels; ++i) {
            if (!scales_[i].present) readings_.refuse(i);
            any = any || scales_[i].present;
        }
        loaded_ = any;
    }

    void record(uint64_t ms) {
        if (logged_ms_ && recent(ms, logged_ms_, log_ms)) return;
        logged_ms_ = ms;
        const test_dash::View v = readings_.view();
        char line[128];
        snprintf(line, sizeof line, "dV=%d(%d) cool=%d(%d) oil=%d(%d) boost_hpa=%d(%d) gear=n/a tpms=n/a",
                 v.volts_dv.number, v.volts_dv.valid, v.coolant_c.number, v.coolant_c.valid,
                 v.oil_c.number, v.oil_c.valid, v.boost_rel_hpa.number, v.boost_rel_hpa.valid);
        note(line);
    }

    void render(const test_dash::View& v, unsigned* ids) {
        Models set;
        set.select(v, units_);
        show(set, ids);
    }

    bool loaded_;
    units::Choice units_;
    unsigned seen_;
    uint64_t logged_ms_;
    sport::ChannelScale scales_[test_dash::channels];
    test_dash::Readings readings_;
};
}
#endif
