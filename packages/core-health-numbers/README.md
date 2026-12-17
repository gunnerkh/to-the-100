# @tothe100/core-health-numbers

Pure TypeScript checks for health number entry (F7): blood pressure, HbA1c or fasting glucose, LDL or non-HDL cholesterol. See architecture 5.3.7 and Dr. Fatima's [health numbers ruling](../../docs/compliance/health-numbers-ruling-2026-12-05.md).

- `validateHealthReading(input)`: parses the number pad text, rounds to the unit's decimals, blocks impossible values (with a "Change to {unit}" hint), and returns `confirm.lines` for unusual ones. The value stays in the unit the person used.
- `mapLabValues(values, dates)`: turns the values read from a lab report (extraction marker, unit and value, as plain strings) into readings that passed `validateHealthReading`, or a "can't map" result with a reason (`unknownType`, `unknownUnit`, `unitNotForType`, `missingPair`, `duplicate`, `notValid`). Blood pressure's two markers become one reading. Nothing is converted: the unit is only respelled. The lab card asks the person for the test date (or confirms the printed one) before calling it; without a valid date every value comes back `notValid` (`measuredOn`). A `duplicate` carries the `dropped` value and unit, so the card can show both readings. The test that walks the whole extraction taxonomy is in `core-ai-extraction` (RF-66).
- `consts/healthNumberRules.ts`: the one file for units, conversion factors, decimals, block and confirm bands, and default units per market. Change the ruling there and nowhere else.

The bands are data-quality and safety checks, not clinical ranges. They never label, colour or score a value, and the score never reads the value.
