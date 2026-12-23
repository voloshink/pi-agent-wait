import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_WAIT_LIMITS,
  WAIT_LIMIT_ENV_VARS,
  loadWaitLimits,
} from "../build-test/src/config.js";

test("loadWaitLimits returns defaults for an empty env", () => {
  const { limits, warnings } = loadWaitLimits({});
  assert.deepEqual(limits, DEFAULT_WAIT_LIMITS);
  assert.deepEqual(warnings, []);
});

test("loadWaitLimits applies every env override", () => {
  const { limits, warnings } = loadWaitLimits({
    [WAIT_LIMIT_ENV_VARS.agentRunBudgetSeconds]: "3600",
    [WAIT_LIMIT_ENV_VARS.maxGenericWaitSeconds]: "600",
    [WAIT_LIMIT_ENV_VARS.maxTaskWaitSeconds]: "1800",
    [WAIT_LIMIT_ENV_VARS.maxConsecutiveYields]: "24",
  });
  assert.deepEqual(limits, {
    agentRunBudgetSeconds: 3600,
    maxGenericWaitSeconds: 600,
    maxTaskWaitSeconds: 1800,
    maxConsecutiveYields: 24,
  });
  assert.deepEqual(warnings, []);
});

test("loadWaitLimits falls back to defaults on invalid values", () => {
  const { limits, warnings } = loadWaitLimits({
    [WAIT_LIMIT_ENV_VARS.agentRunBudgetSeconds]: "banana",
    [WAIT_LIMIT_ENV_VARS.maxGenericWaitSeconds]: "-5",
    [WAIT_LIMIT_ENV_VARS.maxConsecutiveYields]: "2.5",
  });
  assert.equal(limits.agentRunBudgetSeconds, DEFAULT_WAIT_LIMITS.agentRunBudgetSeconds);
  assert.equal(limits.maxGenericWaitSeconds, DEFAULT_WAIT_LIMITS.maxGenericWaitSeconds);
  assert.equal(limits.maxConsecutiveYields, DEFAULT_WAIT_LIMITS.maxConsecutiveYields);
  assert.equal(warnings.length, 3);
  for (const warning of warnings) {
    assert.match(warning, /using the default/);
  }
});

test("loadWaitLimits warns when the run budget is below the generic cap", () => {
  const { warnings } = loadWaitLimits({
    [WAIT_LIMIT_ENV_VARS.agentRunBudgetSeconds]: "60",
  });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0] ?? "", /below/);
});

test("loadWaitLimits treats whitespace-only values as unset", () => {
  const { limits, warnings } = loadWaitLimits({
    [WAIT_LIMIT_ENV_VARS.agentRunBudgetSeconds]: "   ",
  });
  assert.deepEqual(limits, DEFAULT_WAIT_LIMITS);
  assert.deepEqual(warnings, []);
});
