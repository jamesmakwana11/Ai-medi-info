const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Exclude expo-speech's temporary maven repo directories that get deleted
// after install but Metro still tries to watch them
const { blockList } = config.resolver || {};
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver = {
  ...config.resolver,
  blockList: [
    ...(Array.isArray(blockList) ? blockList : blockList ? [blockList] : []),
    new RegExp('.*_tmp_\\d+.*'),
  ],
};

module.exports = config;
