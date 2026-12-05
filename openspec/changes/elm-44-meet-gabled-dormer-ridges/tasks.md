# Tasks

## 1. Geometry and IFC

- [x] 1.1 Add an optional oblique `direction` to the shared prism and use it in the writer; verify the shed dormer, beams and trusses write as before.
- [x] 1.2 Build a gabled dormer roof as two sides running back until their top surfaces meet the host's, with the volume to match; verify unit tests put each side's back edge on the host's top surface and the two ridges together.
- [x] 1.3 Write a gabled dormer roof as one `IfcSlab` `ROOF` with both sides; verify the IFC round-trip volumes and IfcOpenShell validation pass.

## 2. Checks and models

- [x] 2.1 Report a gabled dormer whose ridge would meet the host roof beyond its plane; verify a check test.
- [x] 2.2 Count a gabled dormer's roof behind its opening in the dormer and roof window overlap check; verify a roof window under the roof is reported.
- [x] 2.3 Lower Elmstead's attic dormers so their ridges meet the main roof under its ridge; verify `npm run check` passes and the viewer shows the dormers running into the roof.

## 3. Docs

- [x] 3.1 Update the dormer section in `docs/modelling.md`.
