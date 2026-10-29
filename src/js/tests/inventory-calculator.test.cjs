"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { Calculator } = require("../inventory-calculator");
function press(calculator, ...keys) {
  for (const key of keys) for (const part of /^[0-9.]+$/.test(key) ? key : [key]) calculator.press(part);
  return calculator;
}
const run = (...keys) => press(new Calculator(), ...keys);

test("calculator keeps decimal prices exact through the four operations", () => {
  for (const [keys, answer] of [
    [["0.1", "+", "0.2", "="], "0.3"],
    [["0.3", "-", "0.2", "="], "0.1"],
    [["19.95", "*", "3", "="], "59.85"],
    [["12.3", "/", "0.1", "="], "123"],
    [["5", "/", "2", "="], "2.5"],
    [["100", "-", "125.25", "="], "-25.25"],
    [["12", "sign", "*", "3", "="], "-36"],
  ]) assert.equal(run(...keys).entry, answer, keys.join(" "));
});
test("division rounds repeating decimals consistently to twelve places", () => {
  assert.equal(run("1", "/", "3", "=").entry, "0.333333333333");
  assert.equal(run("2", "/", "3", "=").entry, "0.666666666667");
  assert.equal(run("1", "sign", "/", "6", "=").entry, "-0.166666666667");
});
test("percent handles additions, discounts, products, division and standalone values", () => {
  for (const [operator, answer] of [["+", "220"], ["-", "180"], ["*", "20"], ["/", "2000"]]) {
    assert.equal(run("200", operator, "10", "%", "=").entry, answer);
  }
  assert.equal(run("10", "%").entry, "0.1");
});
test("equals repeats the last operation and new digits start another calculation", () => {
  const calculator = run("5", "+", "2", "=", "=");
  assert.equal(calculator.entry, "9");
  press(calculator, "3");
  assert.equal(calculator.entry, "3");
  assert.equal(calculator.history, "");
  press(calculator, "=");
  assert.equal(calculator.entry, "3");
});
test("operator replacement and sequential basic-calculator arithmetic are predictable", () => {
  assert.equal(run("5", "+", "*", "2", "=").entry, "10");
  assert.equal(run("2", "+", "3", "*", "4", "=").entry, "20");
  assert.equal(run("5", "+", "=").entry, "10");
});
test("decimals, backspace and sign changes keep valid entries", () => {
  assert.equal(run(".", ".", "5").entry, "0.5");
  assert.equal(run("12.3", "backspace", "backspace").entry, "12");
  assert.equal(run("5", "sign", "sign").entry, "5");
  assert.equal(run("0", "sign", "+", "0", "=").entry, "0");
  assert.equal(run("1", "backspace", "backspace").entry, "0");
});
test("division by zero gives a recoverable error without Infinity or NaN", () => {
  const calculator = run("5", "/", "0", "=");
  assert.equal(calculator.error, "Cannot divide by zero");
  press(calculator, "6", "*", "2", "=");
  assert.equal(calculator.entry, "12");
  assert.equal(calculator.error, "");
});
test("large results and bounded input cannot overrun the display", () => {
  assert.equal(run("1234567890123456").entry, "123456789012");
  assert.equal(run("0.1234567890123456").entry, "0.123456789012");
  const calculator = run("999999999999", "+", "1", "=");
  assert.equal(calculator.error, "Result is too large");
  press(calculator, "clear");
  assert.equal(calculator.entry, "0");
  assert.equal(calculator.error, "");
});
test("unknown input is ignored instead of evaluated", () => {
  const calculator = run("2", "alert(1)", "**", "constructor");
  assert.equal(calculator.entry, "2");
  assert.equal(calculator.error, "");
});
