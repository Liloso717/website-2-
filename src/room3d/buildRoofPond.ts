import * as THREE from 'three';
import { ROOF } from './houseSize';
import { createEpoxyTigerRoofFloor } from './marble';

/**
 * The WHOLE rooftop floor is see-through (Mike: "only a few see through I
 * was thinking the whole floor", "remove the black borders", "show more
 * transparency"). One frameless sheet pair over the entire deck — no
 * frame, no edge trim, no sections — in the house floor pattern (teal
 * epoxy tiger, poured in house metres so it runs consistent with every
 * other floor) at clearer strength, over a real cut in the roof slab and
 * Biggs's ceiling (buildArchitecture). Standing anywhere on the roof —
 * bar, sofa, telescope side — you look straight down into Biggs's room,
 * and the staircase tank's widened top segment runs under the deck's west
 * edge, so the fish show through the ceiling glass too. The one tank is
 * still only at the staircase; this is just the floor over it.
 *
 * Single faces top and bottom (never a transparent box, which flickers),
 * top flush at the walk height ROOF.y. Raycast off: a deck-sized tagged
 * sheet would shield taps meant for everything under it.
 */
export function buildRoofPond(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'whole rooftop floor, see-through epoxy tiger, frameless';
  const { x0, x1, z0, z1 } = ROOF.deck;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  const Y = ROOF.y;
  const mat = createEpoxyTigerRoofFloor();

  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(cx, Y, cz);
  top.name = 'rooftop floor, whole see-through epoxy tiger over Biggs room and tank';
  // No shadow receive: furniture shadows would land on the glass AND again
  // on the room floor below (double shadow); grounding reads through it
  top.receiveShadow = false;
  top.renderOrder = 1;
  top.raycast = () => {};
  const under = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  under.rotation.x = Math.PI / 2;
  under.position.set(cx, Y - 0.05, cz);
  under.name = "Biggs's room ceiling, whole see-through epoxy tiger";
  under.renderOrder = 1;
  under.raycast = () => {};
  group.add(top, under);
  return group;
}
