# Pseudo-IDE drop zone

This is the folder "Sync with IDE" actually scans. Delete `example-project/`
and drop in a real codebase (or a subfolder of one) to see AI Planner index it
for real: files, modules (by top-level folder), a rough symbol list per file,
a simple risk score (based on TODO/FIXME density), and real code content for
the IDE View.

Point it at a different directory instead by setting `PSEUDO_IDE_DIR` in
`backend/.env`.

This is a best-effort regex-based scanner, not a real language parser — good
enough for demo purposes, not a substitute for a real IDE.
