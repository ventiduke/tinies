# Visual revamp: the plan

Drawing only. `src/core/` and the gameplay data stay as they are. The look is in `LOOK.md`.

## Stage A: plan (done)
Targets, look guide, "before" pictures and speed, the Slick Beetle built in code as a test.

## Stage B: the home yard, then stop for a verdict
Small pull requests, in this order:
1. **Light and sky:** low sun with shadows, tone mapping, sky gradient, clouds, hills, haze.
2. **Ground and plants:** grass, paths, meadow, pond, instanced trees and tufts, wind.
3. **Structures:** cottage, fence, gate, benches, breeding station, garden beds with a crop for each strain, fire.
4. **The player and the sack:** a new body with walk, run, jump and throw. The sack shows how full it is and wriggles.
5. **Creature movement:** the four finished creatures breathe, blink, turn, hop when petted and move by distance covered.

## Stage C: the rest, without stopping
1. **The wild:** sky and light for day and night, ground, the five terrains, gate, lantern, materials.
2. **The other creatures and enemies,** in the way the beetle test decides.
3. **Effects:** rings, statuses, zones, projectiles, reactions, throws, net, defeat.
4. **Feel, then speed:** hit feedback, shake with an off switch, quality steps for slower computers.

## Known problems to solve on the way
- At the cottage door the camera is inside the house and the player is out of sight. The cottage will fade
  when the camera is in it.
- The steam cloud hides whole fights. It will be see-through in the middle.
- At night the ground is nearly black, and dark creatures sink into it.
- Draw calls are 240 to 476, mostly from separate trees, rocks and rings. Instancing brings them down.
