// SPDX-License-Identifier: GPL-3.0-only
// host tests for TestPage lifecycle, DID replies, units, overheating, stale expiry, refusals and n/a fallback
#include "apps/test/page/test_page.hpp"
#include <assert.h>
#include <fcntl.h>
#include <string.h>
#include <unistd.h>

const sport_page::Files sport_page::files = SPORT_PAGE_FILES(".", "lib.so", "want", "did", "loaded", "test.log",
                                                              "reader.log", "TEST");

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

static bool logged(const char* text) {
    char buffer[8192] = {};
    const int fd = open(sport_page::files.page_log, O_RDONLY);
    assert(fd >= 0 && read(fd, buffer, sizeof buffer - 1) > 0);
    close(fd);
    return strstr(buffer, text) != 0;
}

static void check_live_and_units(sport_page::TestPage& page, unsigned* ids) {
    page.didReply(test_dash::voltage, 33600, 1000);
    page.didReply(test_dash::coolant, 19000, 1000);
    page.didReply(test_dash::oil, 19500, 1000);
    page.didReply(test_dash::boost_abs, 11469, 1000);
    page.didReply(test_dash::ambient, 32768, 1000);
    page.expire(1500);
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 0), "14.4") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 1), "90") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 2), "95") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 3), "0.75") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 4), "n/a") == 0);
    assert(strcmp(page.text(sport_page::Models::coolant_hot), "") == 0);
    assert(strcmp(page.text(sport_page::Models::oil_hot), "") == 0);
    for (unsigned i = 0; i < 4; ++i) {
        assert(strcmp(page.text(sport_page::Models::wheel_pressures + i), "n/a") == 0);
        assert(strcmp(page.text(sport_page::Models::wheel_temps + i), "n/a") == 0);
    }
    assert(logged("gear=n/a tpms=n/a"));

    units::Choice imp = units::metric_units();
    imp.fahrenheit = true;
    imp.psi = true;
    page.units(imp);
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 1), "194") == 0);
    assert(strcmp(page.text(sport_page::Models::left_units + 1), "\xB0" "F") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 3), "10.9") == 0);
    assert(strcmp(page.text(sport_page::Models::left_units + 3), "psi") == 0);
    page.units(units::metric_units());
}

static void check_expiry_and_faults(sport_page::TestPage& page, unsigned* ids) {
    page.expire(3600);
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 3), "n/a") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 1), "90") == 0);
    page.expire(7100);
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 1), "n/a") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 2), "n/a") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 0), "14.4") == 0);
    page.expire(11100);
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 0), "n/a") == 0);

    page.didReply(test_dash::coolant, 21700, 12000);
    page.didReply(test_dash::oil, 25000, 12000);
    page.expire(12100);
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 1), "") == 0);
    assert(strcmp(page.text(sport_page::Models::coolant_hot), "117") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 2), "") == 0);
    assert(strcmp(page.text(sport_page::Models::oil_hot), "150") == 0);
    page.didReply(test_dash::voltage, 0xFFFFu, 12200);
    page.didReply(test_dash::oil, 10000, 12200);
    assert(logged("DID 428D raw=65535 rejected"));
    assert(logged("DID 4517 raw=10000 rejected"));
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 0), "n/a") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 2), "n/a") == 0);

    page.didRefused(test_dash::oil);
    assert(!(page.wantedDids(25000) & (1u << test_dash::oil)));
    assert(logged("DID 4517 refused"));
    page.select(SportData(), ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 2), "n/a") == 0);
}

int main() {
    unlink(sport_page::files.page_log);
    sport::ChannelScale scales[test_dash::channels] = {
        d70(0x428D, 0.00025, 6.0),
        d70(0x461B, 0.01, -100.0),
        d70(0x4517, 0.01, -100.0),
        d70(0x4841, 0.15259, 0.0),
        d70(0x4CF0, 0.030518, 0.0),
    };
    sport_page::TestPage page;
    unsigned ids[sport_page::Models::count];
    page.enter();
    page.blank(ids);
    assert(strcmp(page.text(sport_page::Models::left_values), "n/a") == 0);
    assert(strcmp(page.text(sport_page::Models::left_values + 4), "n/a") == 0);
    for (unsigned i = 0; i < 4; ++i) {
        assert(strcmp(page.text(sport_page::Models::wheel_pressures + i), "n/a") == 0);
        assert(strcmp(page.text(sport_page::Models::wheel_temps + i), "n/a") == 0);
    }
    assert(page.wantedDids(1000) == 0);
    page.useChannels(scales);
    assert(page.wantedDids(1000) == 0x1Fu);
    check_live_and_units(page, ids);
    check_expiry_and_faults(page, ids);
    page.blank(ids);
    assert(strcmp(page.text(sport_page::Models::left_values + 0), "n/a") == 0);
    assert(strcmp(page.text(sport_page::Models::coolant_hot), "") == 0);
    assert(strcmp(page.text(sport_page::Models::oil_hot), "") == 0);
    unlink(sport_page::files.page_log);
    puts("Test page verified");
    return 0;
}
