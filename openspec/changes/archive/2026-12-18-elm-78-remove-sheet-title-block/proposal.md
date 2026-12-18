# Proposal

## Why

Drawing - Shade drew a title block in a corner of the picture: the model's name, its revision and whether
the view was orthographic, in hand lettering inside a ruled border. It was furniture the drawing did not
need, and the owner asked for it removed. The compass stays as the sheet's one piece of furniture.

## What Changes

- Drawing - Shade no longer draws the title block (the `Sheet` component, its `onSheet` feed from the
  viewer, and its styles are removed).
- The north arrow is as it was: always shown in Drawing - Shade, restyled in ink, with its N.
- The viewer spec's scenario "Shade draws the sheet's furniture" now says the arrow only (the scenario
  keeps its name; OpenSpec does not rename a modified requirement's scenarios).
- Not in this change: any other style's compass, or anything else on the sheet.
