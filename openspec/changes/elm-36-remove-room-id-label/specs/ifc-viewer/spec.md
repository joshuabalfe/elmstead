# Spec Delta

## REMOVED Requirements

### Requirement: Room id in room labels

**Reason**: the id line crowds the room labels, and a room's id is available where it is needed: the
plan draws it with `--ids`, the IFC carries it as the `IfcSpace` `Name`, and the model code defines
it.

**Migration**: read a room's id from the plan (`npm run render -- --ids`), from the IFC, or from the
model's source. The room label itself keeps its name and area, and the snapshot rule that no room
labels are drawn is already stated by "Annotations from the model".
