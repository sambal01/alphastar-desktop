"use strict";

const timestamp = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Manila",
  dateStyle: "short",
  timeStyle: "medium",
  hourCycle: "h23",
});

function exportFilename(category, title, format, now = new Date()) {
  const stamp = timestamp.format(now).replace(/[^0-9]+/g, "-");
  return `alphastar-${category}-${title}-${stamp}.${format}`;
}

module.exports = { exportFilename };
