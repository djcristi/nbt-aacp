// SPDX-License-Identifier: GPL-3.0-only
// the RAM files the Test reader shares with its page; the lock is the one every reader takes
#include "apps/test/home.h"
#include "apps/test/ram_files.h"
#include "platform/sport-reader/sport-reader.h"

const sport::Files sport::files = {RAM3_TEST_LOCK, RAM3_TEST_WANT, RAM3_TEST_DID, RAM3_TEST_DID ".new",
                                   TEST_CHANNELS};

// D70BX7A0 defaults; the page asks for nothing without the channels file that an install writes
const sport::Channel sport::channels[] = {
    {0x12, 0x428D, 2}, {0x12, 0x461B, 2}, {0x12, 0x4517, 2}, {0x12, 0x4841, 2}, {0x12, 0x4CF0, 2}
};
const unsigned sport::channelCount = sizeof channels / sizeof channels[0];
