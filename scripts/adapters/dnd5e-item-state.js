import { getSpellPreparationState, SPELL_PREPARATION } from './dnd5e-spells.js';

/** Native spell Items only, never activity-derived cached spell copies. */
function preparationControl(item, actor, editPreparation) {
  const status = getSpellPreparationState(item);
  if (!status || item.isHidden === true || item.flags?.dnd5e?.cachedFor || item.system.linkedActivity) return null;
  const state = status !== 'unprepared';
  const always = status === 'always';
  const source = item._source?.system?.prepared;
  // Native effective data can be overridden by an effect. Never change
  // an Always Prepared source or write through an active override from HUD.
  const overridden = Object.values(SPELL_PREPARATION).includes(source) && source !== item.system.prepared;
  const owned = Boolean(actor?.isOwner && item.isOwner && actor.items?.get(item.id) === item);
  const editable = editPreparation === true && !always && !overridden && owned;
  const label = always ? 'Always Prepared' : state ? 'Prepared' : 'Unprepared';
  const title = always ? 'Always Prepared: configured on the Item'
    : overridden ? `${label}: preparation is overridden; edit the Item or its effect`
    : !owned ? `${label}: Item ownership is required to change preparation`
    : editPreparation !== true ? `${label}: enable Edit Preparation to change preparation`
    : state ? 'Prepared: click to unprepare' : 'Unprepared: click to prepare';
  return { state, always, editable, desired: state ? SPELL_PREPARATION.unprepared : SPELL_PREPARATION.prepared,
    label,
    icon: always ? 'fa-solid fa-certificate' : state ? 'fa-solid fa-sun' : 'fa-regular fa-sun',
    title };
}

/** D&D5e 6.1.x Item equipment, attunement and preparation data. */
export function dnd5eItemControls(item, actor, editPreparation = false) {
  const data = item?.system ?? {};
  const owned = Boolean(actor?.isOwner && item?.isOwner);
  const equip = typeof data.equipped === 'boolean';
  // D&D5e 6.x: attunement = "required" | "optional" | ""; attuned is Boolean.
  const canAttune = ['required', 'optional'].includes(data.attunement) && typeof data.attuned === 'boolean';
  return {
    prepare: preparationControl(item, actor, editPreparation),
    equip: equip ? { state: Boolean(data.equipped), editable: owned,
      title: data.equipped ? 'Unequip item' : 'Equip item' } : null,
    attune: canAttune ? { state: Boolean(data.attuned), editable: owned,
      title: data.attuned ? 'End attunement' : 'Attune to item' } : null
  };
}

/** Update the embedded Item using the native D&D5e field; never keep a duplicate in HUD flags. */
export async function toggleDnd5eItemState(actor, id, kind, desired, editPreparation = false) {
  const item = actor?.items?.get(id);
  if (!actor?.isOwner || !item?.isOwner) throw new Error('Item ownership is required.');
  // Preparation changes are permitted only in explicit edit mode with the full spell list visible.
  // This is an execution guard, not merely a disabled UI button.
  if (kind === 'prepare' && editPreparation !== true)
    throw new Error('Enable Edit Preparation with Show Unprepared before changing spell preparation.');
  const controls = dnd5eItemControls(item, actor, editPreparation);
  const control = kind === 'equip' ? controls.equip : kind === 'attune' ? controls.attune
    : kind === 'prepare' ? controls.prepare : null;
  if (!control?.editable) throw new Error('That Item state cannot be changed.');
  if (kind === 'prepare') {
    // Set the explicitly requested state rather than invert a stale card.
    // Native derived counts, sheet refresh, and updateItem hooks own the rest.
    if (![SPELL_PREPARATION.unprepared, SPELL_PREPARATION.prepared].includes(desired)) throw new Error('Invalid preparation state.');
    if (item.system.prepared !== desired) await item.update({ 'system.prepared': desired });
    const current = actor.items.get(id);
    if (current?.system?.prepared !== desired) throw new Error('Native spell preparation did not reach the requested state.');
    return true;
  }
  if (kind === 'attune' && !control.state) {
    const slots = actor.system?.attributes?.attunement;
    const current = Number(slots?.value), max = Number(slots?.max);
    if (Number.isFinite(max) && max >= 0 && Number.isFinite(current) && current >= max)
      throw new Error('No available attunement slots.');
  }
  await item.update({ [`system.${kind === 'equip' ? 'equipped' : 'attuned'}`]: !control.state });
  return true;
}
