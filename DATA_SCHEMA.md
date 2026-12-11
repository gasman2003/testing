# Local export schema (schemaVersion 2)

The app exports one JSON snapshot with this high-level shape:

```json
{
  "schemaVersion": 2,
  "appVersion": "1.1.1",
  "exportedAt": "ISO-8601 timestamp",
  "lastSnapshotAt": "ISO-8601 timestamp",
  "resident": {
    "residentId": "Res014",
    "alias": "Resident 014",
    "level": "CA-2",
    "programStart": "2024-07-01",
    "graduationDate": "2027-06-30"
  },
  "settings": { "theme": "light", "targets": {} },
  "entries": [],
  "dutyShifts": [],
  "evaluations": [],
  "milestones": [],
  "academics": []
}
```

Every saved row has a pseudonymous `residentId`, locally generated `entryId`, `createdAt`, and `updatedAt`. Rows intentionally have no name, QID, or MRN property. The Program Director merge key is `residentId + entryId`; when duplicates differ, the row with the newest `updatedAt` wins. The UI handles older snapshots by filling missing fields and converting a legacy `cases` list to `entries`; unknown future schema versions are loaded best-effort with a warning.

The sample cohort is generated in memory when selected. It is synthetic, includes several snapshots for one mock resident with intentional overlap, and is never written to the resident's IndexedDB.
