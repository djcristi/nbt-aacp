// SPDX-License-Identifier: GPL-3.0-only
// decoding, plausibility checks and expiry for the Test dashboard channels
#ifndef APPS_TEST_DATA_READINGS_HPP
#define APPS_TEST_DATA_READINGS_HPP
#include "apps/test/data/view.hpp"
#include "platform/sport-channels/sport-channels.hpp"

namespace test_dash {

// channel order matches reader/files.cpp and installer/channels.js
enum Channel { voltage, coolant, oil, boost_abs, ambient, channels };

class Readings {
public:
    enum {
        voltage_ms = 10000,
        temp_ms = 6000,
        boost_ms = 2500,
        ambient_ms = 30000,
        ambient_ask_ms = 10000,
        retry_ms = 8000,
        repeat_ms = 2001
    };

    Readings() { reset(); }

    void reset() {
        for (unsigned i = 0; i < channels; ++i) {
            stamp_[i] = 0;
            value_[i] = 0;
            refused_[i] = false;
            rejected_[i] = false;
            ask_stamp_[i] = 0;
        }
        now_ms_ = 0;
    }

    void refuse(unsigned i) {
        if (i >= channels) return;
        refused_[i] = true;
        stamp_[i] = 0;
    }

    unsigned asks(uint64_t now) const {
        unsigned mask = 0;
        for (unsigned i = 0; i < channels; ++i) {
            if (refused_[i]) continue;
            const uint64_t wait = rejected_[i] ? retry_ms : (i == ambient ? ambient_ask_ms : repeat_ms);
            if (!ask_stamp_[i] || now < ask_stamp_[i] || now - ask_stamp_[i] >= wait) mask |= 1u << i;
        }
        return mask;
    }

    bool reply(unsigned i, const sport::ChannelScale& scale, unsigned raw, uint64_t ms) {
        if (i >= channels || !ms || !scale.present) return false;
        const bool fits = scale.bytes == 4 || !(raw >> (8 * scale.bytes));
        const bool all_ff = raw == (scale.bytes == 1 ? 0xFFu : scale.bytes == 2 ? 0xFFFFu : 0xFFFFFFFFu);
        const double v = sport::scaled(scale, raw);
        const bool oil_zero = i == oil && v < 0.004 && v > -0.004;
        const bool good = fits && !all_ff && !oil_zero && allowed(i, v);
        if (ms > now_ms_) now_ms_ = ms;
        ask_stamp_[i] = ms;
        rejected_[i] = !good;
        stamp_[i] = good ? ms : 0;
        value_[i] = good ? v : 0;
        return good;
    }

    void expire(uint64_t now) { now_ms_ = now; }

    View view() const {
        View v;
        v.volts_dv = scaled(voltage, 10.0, voltage_ms);
        v.coolant_c = scaled(coolant, 1.0, temp_ms);
        v.oil_c = scaled(oil, 1.0, temp_ms);
        if (fresh(boost_abs, boost_ms) && fresh(ambient, ambient_ms)) {
            v.boost_rel_hpa.number = round_int(value_[boost_abs] - value_[ambient]);
            v.boost_rel_hpa.valid = true;
        }
        // actual gear (not selector) and per-wheel TPMS RDC stay invalid until verified sources exist
        return v;
    }

private:
    static bool allowed(unsigned i, double v) {
        switch (i) {
            case voltage: return v > 6.0 && v < 18.0;
            case coolant: return v >= -40.0 && v <= 143.0;
            case oil: return v >= -40.0 && v <= 200.0;
            case boost_abs: return v >= 200.0 && v <= 4500.0;
            case ambient: return v >= 500.0 && v <= 1100.0;
            default: return false;
        }
    }

    static int round_int(double x) {
        if (x > 1e6) return 1000000;
        if (x < -1e6) return -1000000;
        return int(x < 0 ? x - 0.5 : x + 0.5);
    }

    bool fresh(unsigned i, uint64_t limit_ms) const {
        return stamp_[i] && now_ms_ >= stamp_[i] && now_ms_ - stamp_[i] <= limit_ms;
    }

    Value scaled(unsigned i, double factor, uint64_t limit_ms) const {
        const bool ok = fresh(i, limit_ms);
        const Value v = {ok ? round_int(value_[i] * factor) : 0, ok};
        return v;
    }

    uint64_t stamp_[channels], ask_stamp_[channels], now_ms_;
    double value_[channels];
    bool refused_[channels], rejected_[channels];
};

}
#endif
