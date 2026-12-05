# @tothe100/core-health-numbers

Pure TypeScript checks for health number entry (F7): blood pressure, HbA1c or fasting glucose, LDL or non-HDL cholesterol. See architecture 5.3.7 and Dr. Fatima's [health numbers ruling](../../docs/compliance/health-numbers-ruling-2026-12-05.md).

- `validateHealthReading(input)`: parses the number pad text, rounds to the unit's decimals, blocks impossible values (with a "Change to {unit}" hint), and returns `confirm.lines` for unusual ones. The value stays in the unit the person used.
- `consts/healthNumberRules.ts`: the one file for units, conversion factors, decimals, block and confirm bands, and default units per market. Change the ruling there and nowhere else.

The bands are data-quality and safety checks, not clinical ranges. They never label, colour or score a value, and the score never reads the value.
