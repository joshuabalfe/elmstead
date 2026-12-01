## ADDED Requirements

### Requirement: Ready waits for a startup reload

The viewer SHALL set `window.__elmsteadReady` only once the model it is showing is fully drawn.
When a rebuilt-IFC notice arrives before the first model has finished loading, the viewer SHALL
carry out that reload first and SHALL NOT set the flag until it is complete and its frames are
drawn. The startup modes `?walk=1` and `?measure=1` SHALL be applied after that reload, so a
rebuild announced during startup does not end a walk the URL asked for. A notice that arrives after
the flag is set SHALL be a live reload, as "Viewer reloads on
rebuild" describes, and SHALL NOT clear the flag.

#### Scenario: Rebuild announced while the first load is running

- **WHEN** the dev server announces the model's rebuilt IFC while the viewer is still loading it
- **THEN** `__elmsteadReady` is not set until the reload has finished, and when it is set the model's room labels are drawn and the status no longer says it is loading

#### Scenario: Walk mode requested while a rebuild is announced

- **WHEN** the viewer is opened with `?walk=1` and the dev server announces the model's rebuilt IFC while it is loading
- **THEN** the reload finishes first and walk mode is on when `__elmsteadReady` is set

#### Scenario: No rebuild during startup

- **WHEN** the viewer starts and no rebuild is announced
- **THEN** `__elmsteadReady` is set two frames after the model is drawn, as before

#### Scenario: Rebuild after ready

- **WHEN** the dev server announces a rebuilt IFC after `__elmsteadReady` is set
- **THEN** the flag stays set and the model is swapped in as "Viewer reloads on rebuild" describes
