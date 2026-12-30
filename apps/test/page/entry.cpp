// SPDX-License-Identifier: GPL-3.0-only
// the Test plugin: the Sport page with the Test dashboard screen and its files
#include "apps/test/page/test_page.hpp"
#include "apps/test/ram_files.h"

const sport_page::Files sport_page::files = SPORT_PAGE_FILES(TEST_HOME, "libTest.so", RAM3_TEST_WANT,
    RAM3_TEST_DID, RAM3_TEST_LOADED, RAM3_TEST_PAGE_LOG, RAM3_TEST_READER_LOG, "test");

extern "C" {
__attribute__((visibility("default"))) sport_page::Descriptor pluginAppInfo =
    {1, 1, "Test", "NBT-Project", sport_page::create<sport_page::TestPage>, sport_page::destroy};
}
