# Spec Delta

## ADDED Requirements

### Requirement: Watch rebuilds reuse validation

A build the watcher starts SHALL use the validation cache, so a save revalidates only the IFCs
whose bytes changed. The watcher SHALL still run the whole build, round-trips included.

#### Scenario: A save changes one model

- **WHEN** a save changes a model that has context models and revisions, and only its own IFC and its revisions' IFCs change
- **THEN** the rebuild validates only those IFCs, and the context models' `valid` lines say `cached`
