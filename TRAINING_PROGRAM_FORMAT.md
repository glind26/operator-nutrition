# ON Training Program Format — v1

ON imports structured JSON files using the `on-training-program` format. ChatGPT or another program designer can create these files; ON validates and schedules them locally.

## Required top-level fields

- `format`: exactly `on-training-program`
- `formatVersion`: currently `1`
- `programId`: stable unique string
- `name`: program name
- `description`: plain-language summary
- `durationWeeks`: integer from 1 to 52
- `workouts`: array of scheduled workout objects

## Recommended program metadata

- `programType`: e.g. `RUNNING`, `SWIMMING`, `RUCKING`, `STRENGTH`, `MULTI-DISCIPLINE`
- `objectives`: array of goals
- `methodology`: `name`, `summary`, and `sources` (each source may contain `title`, `url`, and `notes`)
- `assumptions`: array of constraints/assumptions
- `progressionNotes`: array of progression rules
- `assessments`: array of checkpoints with `week`, `title`, and `description`

## Workout fields

Each workout requires:
- `id`: unique within the program
- `week`: 1-based week number
- `dayOffset`: 0–6, relative to the program start date (0 = start day)
- `discipline`: e.g. Run, Swim, Ruck, Strength, Recovery
- `title`
- `objective`

Optional fields:
- `sessionType`, `description`, `durationMinutes`, `distance`, `load`, `targetIntensity`
- `steps`: array of `label` and `details`
- `rationale`, `progression`, `recoveryNotes`

## Scheduling

ON asks for a program start date during import. A workout is scheduled at:

`startDate + ((week - 1) × 7) + dayOffset days`

The start date is day zero; the program does not silently assume a Monday start.

## Safety and trust

A well-designed real program should document its training methodology, source references, baseline assumptions, progression, recovery strategy, and reassessment points. ON's format validation checks file structure and scheduling fields; it does **not** certify that a program is scientifically sound or safe. Review the program rationale before accepting it.

## Completion behavior

Completion status is stored separately from ON's existing nutrition, strength, manual workout, and Garmin records. The initial importer does not create duplicate activity-log entries or modify existing history.
