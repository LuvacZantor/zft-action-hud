/** Prefer full UUIDs: different synthetic Actors can share a base Actor ID. */
export function sameActor(left, right) {
  if (!left || !right) return false;
  if (left.uuid && right.uuid) return left.uuid === right.uuid;
  return Boolean(left.id && right.id && left.id === right.id);
}

/** Actor effects and Item-descendant effects both affect the owning HUD. */
export function effectAffectsActor(effect, actor) {
  if (!effect || !actor) return false;
  return sameActor(effect.actor, actor) || sameActor(effect.target, actor) ||
    sameActor(effect.parent, actor) || sameActor(effect.parent?.actor, actor);
}
